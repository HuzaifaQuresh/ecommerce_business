-- Storefront listing flags + competitor reference metadata
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS storefront_visible BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS market_refs JSONB NOT NULL DEFAULT '{}'::jsonb;

COMMENT ON COLUMN public.products.storefront_visible IS 'When false, product is hidden from shop even if image is valid (draft).';
COMMENT ON COLUMN public.products.market_refs IS 'Optional competitor URLs/prices: { competitor_url, competitor_price_pkr, competitor_name, last_checked_at }';

CREATE INDEX IF NOT EXISTS idx_products_storefront_visible ON public.products (storefront_visible)
  WHERE storefront_visible = true;
