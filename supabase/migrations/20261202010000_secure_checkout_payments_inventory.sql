-- Phase 1 (SEC-02 / SEC-03 / SEC-04): secure checkout, payments and inventory.
--
-- * Orders are created ONLY by the server (service role) through create_order_secure(),
--   which reserves stock, consumes the voucher and writes order + items in ONE transaction.
-- * Customers can no longer INSERT orders / order_items directly (prices came from the browser).
-- * Stock can never go negative; concurrent checkouts lock inventory rows (no overselling).
-- * Public grants on stock / voucher RPCs are revoked.
-- * Payment tracking columns for Stripe (amount is always derived from orders.total_pkr).
--
-- Idempotent: safe to run more than once. Run in Supabase -> SQL Editor (owner approval required).

-- ---------------------------------------------------------------------------
-- 1. Columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'unpaid',
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'PKR',
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

DO $$ BEGIN
  ALTER TABLE public.orders
    ADD CONSTRAINT orders_payment_status_check
    CHECK (payment_status IN ('unpaid', 'awaiting_payment', 'paid', 'failed', 'refunded'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS orders_stripe_payment_intent_uidx
  ON public.orders (stripe_payment_intent_id)
  WHERE stripe_payment_intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS orders_user_idempotency_uidx
  ON public.orders (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS reserved_qty INT NOT NULL DEFAULT 0;

DO $$ BEGIN
  ALTER TABLE public.order_items
    ADD CONSTRAINT order_items_reserved_qty_check
    CHECK (reserved_qty >= 0 AND reserved_qty <= quantity);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Existing orders that already took stock: remember how much, so cancelling restores it exactly.
UPDATE public.order_items oi
SET reserved_qty = oi.quantity
FROM public.orders o
WHERE oi.order_id = o.id
  AND o.stock_adjusted = true
  AND o.status <> 'cancelled'
  AND oi.product_slug IS NOT NULL
  AND oi.reserved_qty = 0;

-- Stock can never go negative.
UPDATE public.product_inventory SET stock = 0 WHERE stock < 0;
DO $$ BEGIN
  ALTER TABLE public.product_inventory
    ADD CONSTRAINT product_inventory_stock_nonnegative CHECK (stock >= 0);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Atomic order creation (service role only)
-- ---------------------------------------------------------------------------
-- p_order: { customer_name, email, phone, address, city, province, postal_code, landmark,
--            subtotal_pkr, discount_pkr, shipping_pkr, tax_pkr, payment_fee_pkr, total_pkr,
--            delivery_method, payment_method, expected_delivery_at }
-- p_items: [{ product_id, slug, title, price_pkr, quantity, image_url,
--             track_stock (bool), seed_stock (int, catalogue stock if no inventory row yet) }]
-- Prices are computed by the server from the catalogue; this function re-checks the arithmetic.
CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_user_id UUID,
  p_idempotency_key TEXT,
  p_order JSONB,
  p_items JSONB,
  p_voucher_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.orders%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_rec JSONB;
  v_slug TEXT;
  v_qty INT;
  v_price NUMERIC(12,2);
  v_stock INT;
  v_reserved INT;
  v_any_reserved BOOLEAN := false;
  v_subtotal NUMERIC(12,2) := 0;
  v_voucher public.vouchers%ROWTYPE;
  v_payment_method TEXT := COALESCE(p_order->>'payment_method', 'cod');
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE = 'P0001';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'EMPTY_CART' USING ERRCODE = 'P0001';
  END IF;
  IF jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'TOO_MANY_ITEMS' USING ERRCODE = 'P0001';
  END IF;

  -- Idempotency: the same checkout submitted twice returns the first order.
  IF p_idempotency_key IS NOT NULL AND length(p_idempotency_key) > 0 THEN
    SELECT * INTO v_existing FROM public.orders
    WHERE user_id = p_user_id AND idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('order_id', v_existing.id, 'existing', true);
    END IF;
  END IF;

  -- Subtotal check (server computed it; re-verify here).
  FOR v_rec IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_rec->>'quantity')::INT;
    v_price := (v_rec->>'price_pkr')::NUMERIC;
    IF v_qty IS NULL OR v_qty < 1 OR v_qty > 999 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY' USING ERRCODE = 'P0001';
    END IF;
    IF v_price IS NULL OR v_price <= 0 THEN
      RAISE EXCEPTION 'INVALID_PRICE' USING ERRCODE = 'P0001';
    END IF;
    v_subtotal := v_subtotal + v_price * v_qty;
  END LOOP;

  IF v_subtotal <> (p_order->>'subtotal_pkr')::NUMERIC THEN
    RAISE EXCEPTION 'TOTAL_MISMATCH' USING ERRCODE = 'P0001';
  END IF;
  IF (p_order->>'total_pkr')::NUMERIC <>
       GREATEST(0, v_subtotal - COALESCE((p_order->>'discount_pkr')::NUMERIC, 0))
       + COALESCE((p_order->>'shipping_pkr')::NUMERIC, 0)
       + COALESCE((p_order->>'tax_pkr')::NUMERIC, 0)
       + COALESCE((p_order->>'payment_fee_pkr')::NUMERIC, 0) THEN
    RAISE EXCEPTION 'TOTAL_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  -- Voucher: lock the row so concurrent orders cannot exceed max_uses.
  IF p_voucher_code IS NOT NULL AND length(trim(p_voucher_code)) > 0 THEN
    SELECT * INTO v_voucher FROM public.vouchers
    WHERE code = upper(trim(p_voucher_code)) AND is_active = true
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'VOUCHER_INVALID' USING ERRCODE = 'P0001';
    END IF;
    IF v_voucher.expires_at IS NOT NULL AND v_voucher.expires_at < now() THEN
      RAISE EXCEPTION 'VOUCHER_EXPIRED' USING ERRCODE = 'P0001';
    END IF;
    IF v_voucher.max_uses IS NOT NULL AND v_voucher.used_count >= v_voucher.max_uses THEN
      RAISE EXCEPTION 'VOUCHER_USED_UP' USING ERRCODE = 'P0001';
    END IF;
    IF v_subtotal < v_voucher.min_order_pkr THEN
      RAISE EXCEPTION 'VOUCHER_MIN_ORDER' USING ERRCODE = 'P0001';
    END IF;
    UPDATE public.vouchers SET used_count = used_count + 1 WHERE id = v_voucher.id;
  ELSIF COALESCE((p_order->>'discount_pkr')::NUMERIC, 0) <> 0 THEN
    RAISE EXCEPTION 'DISCOUNT_WITHOUT_VOUCHER' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.orders (
    user_id, customer_name, email, phone, address, city, province, postal_code, landmark,
    subtotal_pkr, discount_pkr, shipping_pkr, tax_pkr, payment_fee_pkr, total_pkr,
    delivery_method, voucher_code, payment_method, expected_delivery_at,
    status, payment_status, currency, idempotency_key, stock_adjusted
  ) VALUES (
    p_user_id,
    p_order->>'customer_name', p_order->>'email', p_order->>'phone',
    p_order->>'address', p_order->>'city', p_order->>'province',
    p_order->>'postal_code', p_order->>'landmark',
    v_subtotal,
    COALESCE((p_order->>'discount_pkr')::NUMERIC, 0),
    COALESCE((p_order->>'shipping_pkr')::NUMERIC, 0),
    COALESCE((p_order->>'tax_pkr')::NUMERIC, 0),
    COALESCE((p_order->>'payment_fee_pkr')::NUMERIC, 0),
    (p_order->>'total_pkr')::NUMERIC,
    COALESCE(p_order->>'delivery_method', 'standard'),
    CASE WHEN v_voucher.id IS NOT NULL THEN v_voucher.code ELSE NULL END,
    v_payment_method,
    NULLIF(p_order->>'expected_delivery_at', '')::TIMESTAMPTZ,
    'pending',
    CASE WHEN v_payment_method = 'card' THEN 'awaiting_payment' ELSE 'unpaid' END,
    'PKR',
    NULLIF(p_idempotency_key, ''),
    false
  )
  RETURNING * INTO v_order;

  -- Reserve stock in a fixed (slug) order to avoid deadlocks between concurrent checkouts.
  FOR v_rec IN
    SELECT value FROM jsonb_array_elements(p_items) ORDER BY value->>'slug'
  LOOP
    v_slug := NULLIF(trim(COALESCE(v_rec->>'slug', '')), '');
    v_qty := (v_rec->>'quantity')::INT;
    v_reserved := 0;

    IF v_slug IS NOT NULL AND COALESCE((v_rec->>'track_stock')::BOOLEAN, false) THEN
      INSERT INTO public.product_inventory (slug, stock, updated_at)
      VALUES (v_slug, GREATEST(0, COALESCE((v_rec->>'seed_stock')::INT, 0)), now())
      ON CONFLICT (slug) DO NOTHING;

      SELECT stock INTO v_stock FROM public.product_inventory WHERE slug = v_slug FOR UPDATE;

      IF v_stock >= v_qty THEN
        UPDATE public.product_inventory
        SET stock = stock - v_qty, updated_at = now()
        WHERE slug = v_slug;
        v_reserved := v_qty;
        v_any_reserved := true;
      ELSIF v_stock > 0 THEN
        -- Some units left but fewer than requested: never oversell.
        RAISE EXCEPTION 'INSUFFICIENT_STOCK:%:%', v_slug, v_stock USING ERRCODE = 'P0001';
      END IF;
      -- v_stock = 0: sold out -> ordered on demand (supplier lead time), nothing reserved.
    END IF;

    INSERT INTO public.order_items (
      order_id, product_id, title, price_pkr, quantity, fulfillment_status,
      expected_delivery_at, image_url, product_slug, reserved_qty
    ) VALUES (
      v_order.id,
      NULLIF(v_rec->>'product_id', ''),
      v_rec->>'title',
      (v_rec->>'price_pkr')::NUMERIC,
      v_qty,
      'pending',
      v_order.expected_delivery_at,
      NULLIF(v_rec->>'image_url', ''),
      v_slug,
      v_reserved
    );
  END LOOP;

  IF v_any_reserved THEN
    UPDATE public.orders SET stock_adjusted = true WHERE id = v_order.id;
  END IF;

  RETURN jsonb_build_object('order_id', v_order.id, 'existing', false);
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_secure(UUID, TEXT, JSONB, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_secure(UUID, TEXT, JSONB, JSONB, TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- 3. Release reserved stock (cancel / delete) — staff or server only, idempotent
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_order_stock(p_order_id UUID)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_released INT := 0;
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'NOT_AUTHORISED' USING ERRCODE = '42501';
  END IF;

  PERFORM 1 FROM public.orders WHERE id = p_order_id FOR UPDATE;

  FOR v_item IN
    SELECT id, product_slug, reserved_qty FROM public.order_items
    WHERE order_id = p_order_id AND reserved_qty > 0 AND product_slug IS NOT NULL
    ORDER BY product_slug
    FOR UPDATE
  LOOP
    INSERT INTO public.product_inventory (slug, stock, updated_at)
    VALUES (v_item.product_slug, v_item.reserved_qty, now())
    ON CONFLICT (slug) DO UPDATE
      SET stock = public.product_inventory.stock + EXCLUDED.stock, updated_at = now();
    UPDATE public.order_items SET reserved_qty = 0 WHERE id = v_item.id;
    v_released := v_released + v_item.reserved_qty;
  END LOOP;

  UPDATE public.orders SET stock_adjusted = false WHERE id = p_order_id;
  RETURN v_released;
END;
$$;

REVOKE ALL ON FUNCTION public.release_order_stock(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_order_stock(UUID) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Lock down legacy stock / voucher RPCs (were callable by anyone)
-- ---------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.decrement_inventory(JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.restore_inventory(JSONB) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ensure_inventory_row(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.increment_voucher_use(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrement_inventory(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.restore_inventory(JSONB) TO service_role;
GRANT EXECUTE ON FUNCTION public.ensure_inventory_row(TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.increment_voucher_use(TEXT) TO service_role;

-- Admin "set stock" keeps working, but only for staff.
CREATE OR REPLACE FUNCTION public.upsert_inventory(p_slug TEXT, p_stock INTEGER)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(auth.role(), '') <> 'service_role'
     AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'NOT_AUTHORISED' USING ERRCODE = '42501';
  END IF;
  IF p_slug IS NULL OR trim(p_slug) = '' THEN
    RAISE EXCEPTION 'slug required';
  END IF;
  INSERT INTO public.product_inventory (slug, stock, updated_at)
  VALUES (trim(p_slug), GREATEST(0, COALESCE(p_stock, 0)), now())
  ON CONFLICT (slug) DO UPDATE
    SET stock = GREATEST(0, COALESCE(p_stock, 0)), updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.upsert_inventory(TEXT, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_inventory(TEXT, INTEGER) TO authenticated, service_role;

-- Direct table writes remain limited by the existing "Staff can manage product inventory" policy
-- (20260911120000_product_inventory_stock.sql); reads stay public for stock badges.

-- ---------------------------------------------------------------------------
-- 5. Orders: customers read their own; only the server creates them
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "customers insert own orders" ON public.orders;
DROP POLICY IF EXISTS "anyone can place order" ON public.orders;
DROP POLICY IF EXISTS "customers insert own order items" ON public.order_items;
DROP POLICY IF EXISTS "anyone insert order items" ON public.order_items;
DROP POLICY IF EXISTS "insert order items for own order" ON public.order_items;
-- Existing SELECT (own / staff) and staff UPDATE / DELETE policies are unchanged.
