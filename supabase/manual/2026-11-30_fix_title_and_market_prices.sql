-- One-off data fix (run once in Supabase → SQL Editor). Safe to re-run.
-- Replaces 2026-11-30_fix_title_and_market_prices.sql (includes everything in it).
-- 1) Restore the tysh-cm06 title that was saved as "hi".
-- 2) Hardware items: align with the Pakistani market (checked 30 Nov 2026).
-- 3) Tuya/TYSH items: retail = factory price × 280 × 1.45 (duty, freight) × 1.5 (margin).
--    Prices you set higher by hand are kept (GREATEST), only underpriced rows go up.
-- 4) Remove the internal "Factory FOB converted at 280 PKR/USD." line from descriptions.

begin;

update public.products
set title = 'Tuya TYSH-CM06 Window Camera - WiFi', updated_at = now()
where slug = 'tysh-cm06' and title = 'hi';

update public.products set price_pkr = 24000, updated_at = now() where slug = 'uni-t-multimeter';    -- was 12,500 (market Rs 23,500–26,400)
update public.products set price_pkr = 28000, updated_at = now() where slug = 'raspberry-pi-5-8gb';  -- was 52,000 (market Rs 23,500–28,500)
update public.products set price_pkr = 90000, updated_at = now() where slug = 'creality-ender-3-v3'; -- was 289,000 (US $199 + import)
update public.products set price_pkr = 1250,  updated_at = now() where slug = 'esp32-wroom-devkit';  -- was 1,450 (market Rs 1,030–1,400)
update public.products set price_pkr = 1000,  updated_at = now() where slug = 'relay-8ch-opto';      -- was 1,450

update public.products p
set price_pkr = greatest(p.price_pkr, v.retail), updated_at = now()
from (values
  ('tysh-ah03', 7999),
  ('tysh-ah05', 13099),
  ('tysh-ah07', 9799),
  ('tysh-ah08', 10399),
  ('tysh-ah10', 8299),
  ('tysh-aw54', 4199),
  ('tysh-aw78', 2399),
  ('tysh-c23', 4199),
  ('tysh-c316', 24399),
  ('tysh-cb02', 5299),
  ('tysh-cb03', 8899),
  ('tysh-cb08', 13999),
  ('tysh-cb10', 7399),
  ('tysh-cb11', 7399),
  ('tysh-cb20', 24699),
  ('tysh-ccs1', 43899),
  ('tysh-ccs1e', 59999),
  ('tysh-ccs5', 139499),
  ('tysh-ck03', 121199),
  ('tysh-ck13', 112699),
  ('tysh-cm02', 9199),
  ('tysh-cm04', 12199),
  ('tysh-cm06', 10999),
  ('tysh-cm07', 13399),
  ('tysh-cm08', 11299),
  ('tysh-cm09', 10399),
  ('tysh-cm10', 18599),
  ('tysh-cm11', 14699),
  ('tysh-lwb16', 15299),
  ('tysh-lwb20', 21399),
  ('tysh-lwb26p', 17699),
  ('tysh-lwb29', 18899),
  ('tysh-lwb31', 12799),
  ('tysh-lwd2', 29299),
  ('tysh-lwd4', 31699)
) as v(slug, retail)
where p.slug = v.slug and p.price_pkr < v.retail;

update public.products
set description = trim(replace(description, ' Factory FOB converted at 280 PKR/USD.', '')), updated_at = now()
where description like '%Factory FOB converted at 280 PKR/USD.%';

select slug, title, price_pkr from public.products order by slug;

commit;
