-- One-off data fix (2026-12-07): move products whose category is not in the shop menu
-- into the menu category they belong to. Safe to run more than once.
-- The website already lists them correctly (normalizeProductCategory in src/lib/categories.ts);
-- this makes the admin product list show the same names.

begin;

-- Hobby sensor modules (Arduino) first, so the smart-sensor rule below does not catch them.
update public.products set category = 'Sensor Modules'
where category in ('Motion Sensor', 'Temperature & Humidity Sensor', 'Gas Sensor')
  and title ~* '\m(arduino|module|hc-sr[0-9]+|dht[0-9]+|mq-?[0-9]+)\M';

update public.products set category = 'Tuya Smart Sensors'
where category in ('Motion Sensor', 'Door / Window Sensor', 'Smoke Sensor', 'Water Leak Sensor',
                   'Gas / CO Sensors', 'Temperature & Humidity Sensor', 'Tuya Sensors');

update public.products set category = 'Sensor Modules'        where category = 'Gas Sensor';
update public.products set category = 'Smart Security Cameras' where category = 'WiFi Camera 2MP';
update public.products set category = 'NVR / DVR Recorders'    where category in ('CCTV', 'NVR', 'DVR');
update public.products set category = 'Arduino'                where category in ('Development Boards', 'Kits');
update public.products set category = 'Power Module'           where category = 'DIY';
update public.products set category = 'Gateways'              where category = 'Remotes';
update public.products set category = 'Electrical Parts'      where category in ('Timers', 'Voltage Protectors');

commit;

-- Check: should list only menu categories.
select category, count(*) from public.products group by category order by 2 desc;
