-- One-off data fix (run once in Supabase → SQL Editor). Safe to re-run.
-- 1) Restore the product title that was accidentally saved as "hi".
-- 2) Align clear-cut prices with the Pakistani market (checked 30 Nov 2026).

begin;

update public.products
set title = 'Tuya TYSH-CM06 Window Camera - WiFi', updated_at = now()
where slug = 'tysh-cm06';

-- Below market → raise
update public.products set price_pkr = 24000, updated_at = now() where slug = 'uni-t-multimeter';      -- was 12,500 (market Rs 23,500–26,400)

-- Above market → lower
update public.products set price_pkr = 28000, updated_at = now() where slug = 'raspberry-pi-5-8gb';    -- was 52,000 (market Rs 23,500–28,500)
update public.products set price_pkr = 90000, updated_at = now() where slug = 'creality-ender-3-v3';   -- was 289,000 (US $199 + import)
update public.products set price_pkr = 1250,  updated_at = now() where slug = 'esp32-wroom-devkit';    -- was 1,450 (market Rs 1,030–1,400)
update public.products set price_pkr = 1000,  updated_at = now() where slug = 'relay-8ch-opto';        -- was 1,450 (basic boards Rs 700–850; this one is opto-isolated)

-- Check the result:
select slug, title, price_pkr
from public.products
where slug in ('tysh-cm06','uni-t-multimeter','raspberry-pi-5-8gb','creality-ender-3-v3','esp32-wroom-devkit','relay-8ch-opto')
order by slug;

commit;
