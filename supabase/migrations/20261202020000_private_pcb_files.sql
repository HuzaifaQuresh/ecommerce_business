-- Phase 1 (SEC-06): private PCB customer files + staff/vendor-only product image writes.
--
-- * pcb-files becomes PRIVATE. Customer Gerber/BOM/CPL files are only reachable through
--   short-lived signed URLs created server-side for staff (src/api/pcb-files.ts).
--   The upload API writes with the service role, so no storage.objects policies are needed
--   for this bucket (no policy = no access for anon / customers).
-- * product-images stays publicly READABLE (storefront photos), but only admins and vendors
--   may upload / change / delete objects (any signed-in customer could before).
--
-- Existing files: see docs/SECURITY_AUDIT.md (SA-09) — run scripts/migrate-pcb-files.mjs after
-- this migration to move old PCB uploads out of the public product-images bucket.
-- Idempotent. Run in Supabase -> SQL Editor (owner approval required).

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('pcb-files', 'pcb-files', false, 52428800)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit;

-- Remove any read policy that might expose pcb-files (names used by earlier experiments).
DROP POLICY IF EXISTS "Public read pcb files" ON storage.objects;
DROP POLICY IF EXISTS "pcb-files public read" ON storage.objects;

-- product-images: writes limited to staff and vendors.
DROP POLICY IF EXISTS "Auth upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Auth update product images" ON storage.objects;
DROP POLICY IF EXISTS "Auth delete product images" ON storage.objects;
DROP POLICY IF EXISTS "Staff and vendors upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Staff and vendors update product images" ON storage.objects;
DROP POLICY IF EXISTS "Staff and vendors delete product images" ON storage.objects;

CREATE POLICY "Staff and vendors upload product images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-images'
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
         OR public.has_role(auth.uid(), 'vendor'::public.app_role))
  );

CREATE POLICY "Staff and vendors update product images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
         OR public.has_role(auth.uid(), 'vendor'::public.app_role))
  )
  WITH CHECK (
    bucket_id = 'product-images'
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
         OR public.has_role(auth.uid(), 'vendor'::public.app_role))
  );

CREATE POLICY "Staff and vendors delete product images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-images'
    AND (public.has_role(auth.uid(), 'admin'::public.app_role)
         OR public.has_role(auth.uid(), 'vendor'::public.app_role))
  );
