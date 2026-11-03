-- Optional print watermark toggle per quotation.

ALTER TABLE public.quotations
  ADD COLUMN IF NOT EXISTS show_watermark BOOLEAN NOT NULL DEFAULT true;
