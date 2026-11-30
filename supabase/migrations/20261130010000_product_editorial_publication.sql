ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS editorial JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS publish_status TEXT NOT NULL DEFAULT 'published'
    CHECK (publish_status IN ('draft', 'published', 'scheduled')),
  ADD COLUMN IF NOT EXISTS publish_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.products
SET publish_status = CASE WHEN storefront_visible THEN 'published' ELSE 'draft' END
WHERE editorial = '{}'::jsonb
  AND publish_status = 'published'
  AND storefront_visible = false;

COMMENT ON COLUMN public.products.editorial IS 'Product card, FAQ, and SEO editor settings.';
COMMENT ON COLUMN public.products.publish_status IS 'draft, published, or scheduled product visibility state.';
COMMENT ON COLUMN public.products.publish_at IS 'Publication time for scheduled products; stored in UTC.';

CREATE INDEX IF NOT EXISTS idx_products_publish_state
  ON public.products (publish_status, publish_at);
