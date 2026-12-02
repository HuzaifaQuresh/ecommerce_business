-- SEC-05: permission matrix hardening.
-- Voucher codes and use data are not public. Admin/Super Admin retain management access.

DROP POLICY IF EXISTS "anyone views active vouchers" ON public.vouchers;
DROP POLICY IF EXISTS "admins manage vouchers" ON public.vouchers;
DROP POLICY IF EXISTS "staff manage vouchers" ON public.vouchers;

CREATE POLICY "staff manage vouchers" ON public.vouchers
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

REVOKE ALL ON TABLE public.vouchers FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vouchers TO authenticated;

-- Vendors may read only their own shop and only products assigned to that shop.
DROP POLICY IF EXISTS "vendors view own shop" ON public.vendors;
CREATE POLICY "vendors view own shop" ON public.vendors
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  );

DROP POLICY IF EXISTS "vendors manage own products" ON public.products;
CREATE POLICY "vendors manage own products" ON public.products
  FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'vendor'::public.app_role)
    AND vendor_id IN (SELECT id FROM public.vendors WHERE user_id = auth.uid())
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'vendor'::public.app_role)
    AND vendor_id IN (SELECT id FROM public.vendors WHERE user_id = auth.uid())
  );

-- Vendor order visibility is limited to order items from their own products.
DROP POLICY IF EXISTS "vendors select scoped order items" ON public.order_items;
CREATE POLICY "vendors select scoped order items" ON public.order_items
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'vendor'::public.app_role)
    AND EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.vendors v ON v.id = p.vendor_id
      WHERE p.id::text = order_items.product_id
        AND v.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "vendors select scoped orders" ON public.orders;
CREATE POLICY "vendors select scoped orders" ON public.orders
  FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'vendor'::public.app_role)
    AND EXISTS (
      SELECT 1
      FROM public.order_items oi
      JOIN public.products p ON p.id::text = oi.product_id
      JOIN public.vendors v ON v.id = p.vendor_id
      WHERE oi.order_id = orders.id
        AND v.user_id = auth.uid()
    )
  );
