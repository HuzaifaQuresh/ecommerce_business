-- Customer email (info@smartzone.pk) send access — Super Admin grants per staff member.
-- Reply attribution is stored on inbox KV replies (sent_by_*), not in Postgres.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS can_send_customer_email boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.profiles.can_send_customer_email IS
  'When true, an admin may send customer email from info@smartzone.pk. Super Admin always can.';

DROP FUNCTION IF EXISTS public.staff_list_users();

CREATE FUNCTION public.staff_list_users()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  full_name TEXT,
  phone TEXT,
  role public.app_role,
  created_at TIMESTAMPTZ,
  is_disabled BOOLEAN,
  can_send_customer_email BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_platform_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Forbidden: admin access required';
  END IF;

  RETURN QUERY
  SELECT
    u.id,
    u.email::text,
    p.full_name,
    p.phone,
    COALESCE(ur.role, 'user'::public.app_role),
    u.created_at,
    (u.banned_until IS NOT NULL AND u.banned_until > now()),
    COALESCE(p.can_send_customer_email, false)
      OR COALESCE(ur.role, 'user'::public.app_role) = 'super_admin'::public.app_role
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  LEFT JOIN LATERAL (
    SELECT r.role
    FROM public.user_roles r
    WHERE r.user_id = u.id
    ORDER BY CASE r.role
      WHEN 'super_admin' THEN 4
      WHEN 'admin' THEN 3
      WHEN 'vendor' THEN 2
      ELSE 1
    END DESC
    LIMIT 1
  ) ur ON true
  ORDER BY u.created_at ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_can_send_customer_email()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid UUID := auth.uid();
  _allowed BOOLEAN;
BEGIN
  IF _uid IS NULL THEN
    RETURN false;
  END IF;

  IF public.has_role(_uid, 'super_admin'::public.app_role) THEN
    RETURN true;
  END IF;

  IF NOT public.has_role(_uid, 'admin'::public.app_role) THEN
    RETURN false;
  END IF;

  SELECT COALESCE(p.can_send_customer_email, false)
    INTO _allowed
  FROM public.profiles p
  WHERE p.id = _uid;

  RETURN COALESCE(_allowed, false);
END;
$$;

CREATE OR REPLACE FUNCTION public.staff_set_email_access(
  _target_user_id UUID,
  _enabled BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  _actor_id UUID := auth.uid();
  _target_role public.app_role;
  _email TEXT;
  _old BOOLEAN;
BEGIN
  IF _actor_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: sign in required';
  END IF;

  IF NOT public.has_role(_actor_id, 'super_admin'::public.app_role) THEN
    RAISE EXCEPTION 'Forbidden: Super Admin access required';
  END IF;

  IF _target_user_id IS NULL THEN
    RAISE EXCEPTION 'Missing account';
  END IF;

  SELECT u.email::text INTO _email
  FROM auth.users u
  WHERE u.id = _target_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Account not found';
  END IF;

  SELECT r.role INTO _target_role
  FROM public.user_roles r
  WHERE r.user_id = _target_user_id
  ORDER BY CASE r.role
    WHEN 'super_admin' THEN 4
    WHEN 'admin' THEN 3
    WHEN 'vendor' THEN 2
    ELSE 1
  END DESC
  LIMIT 1;

  _target_role := COALESCE(_target_role, 'user'::public.app_role);

  IF _target_role = 'super_admin'::public.app_role THEN
    RETURN jsonb_build_object(
      'ok', true,
      'user_id', _target_user_id,
      'can_send_customer_email', true,
      'note', 'Super Admin always has customer email access'
    );
  END IF;

  IF _target_role IS DISTINCT FROM 'admin'::public.app_role THEN
    RAISE EXCEPTION 'Customer email access can only be granted to Admin accounts';
  END IF;

  INSERT INTO public.profiles (id, can_send_customer_email, updated_at)
  VALUES (_target_user_id, COALESCE(_enabled, false), now())
  ON CONFLICT (id) DO UPDATE
    SET can_send_customer_email = EXCLUDED.can_send_customer_email,
        updated_at = now()
  RETURNING can_send_customer_email INTO _old;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, target_user_id, action,
    old_role, new_role, entity_type, entity_id, summary, metadata
  ) VALUES (
    _actor_id,
    'super_admin',
    _target_user_id,
    CASE WHEN COALESCE(_enabled, false) THEN 'GRANT_EMAIL_ACCESS' ELSE 'REVOKE_EMAIL_ACCESS' END,
    NULL,
    NULL,
    'user',
    _target_user_id::text,
    CASE
      WHEN COALESCE(_enabled, false) THEN format('Granted customer email access to %s', COALESCE(_email, _target_user_id::text))
      ELSE format('Revoked customer email access from %s', COALESCE(_email, _target_user_id::text))
    END,
    jsonb_build_object(
      'email', _email,
      'can_send_customer_email', COALESCE(_enabled, false)
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', _target_user_id,
    'can_send_customer_email', COALESCE(_enabled, false)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.staff_list_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_list_users() TO authenticated;

REVOKE ALL ON FUNCTION public.staff_can_send_customer_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_can_send_customer_email() TO authenticated;

REVOKE ALL ON FUNCTION public.staff_set_email_access(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_set_email_access(UUID, BOOLEAN) TO authenticated;

NOTIFY pgrst, 'reload schema';
