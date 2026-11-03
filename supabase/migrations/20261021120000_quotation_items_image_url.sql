-- Optional image on each quotation line (catalog photo or staff upload).

ALTER TABLE public.quotation_items
  ADD COLUMN IF NOT EXISTS image_url TEXT;
