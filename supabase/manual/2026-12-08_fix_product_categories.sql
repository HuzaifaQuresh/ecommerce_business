-- One-off data fix (2026-12-08): move products whose category is not in the shop menu into the
-- menu category the website already lists them under (normalizeProductCategory in
-- src/lib/categories.ts). Generated from the live product list; safe to run more than once.
-- Run in the Supabase SQL editor. Replaces supabase/manual/2026-12-07_fix_product_categories.sql.

begin;

-- 12 product(s)
update public.products set category = 'Arduino'
where category <> 'Arduino' and slug in (
  'arduino-mega-2560-r3',
  'arduino-starter-kit-basic',
  'arduino-uno-r3-smd',
  'arduino-uno-r4-wifi-clone',
  'arduino-uno-r4-minima',
  'arduino-uno-r3-dip-atmega328p',
  'arduino-nano-v3',
  'arduino-nano-v3-with-cable-atmega328',
  'arduino-pro-mini-5v-16mhz-atmega328',
  'arduino-leonardo-r3-atmega32u4',
  'mega-2560-pro-mini-embed-ch340g-atmega2560',
  'arduino-due-at91sam3x8e-arm-cortex-m3'
);

-- 2 product(s)
update public.products set category = 'CCTV Cameras'
where category <> 'CCTV Cameras' and slug in (
  'dahua-hac-t1a21-2mp-camera',
  'hikvision-ds-2cd1027g2h-colorvu-2mp'
);

-- 14 product(s)
update public.products set category = 'Components'
where category <> 'Components' and slug in (
  'resistors-and-leds-set',
  '0-96-inch-iic-oled-display-128x64-i2c-ssd1306',
  'pcf8574t-i2c-1602-blue-backlight-lcd-display-module',
  '1-channel-5v-relay-module',
  '4-channel-relay-module-board',
  '30a-1-channel-relay-module',
  'mb102-breadboard-830-points',
  '150pcs-resistor-pack-15-values',
  '65pcs-jump-wire-cable-male-to-male-jumper-wire',
  '2-pin-push-button-switch',
  'uln2003-inverter-ic',
  'universal-air-conditioner-control-pcb-board',
  '6000w-pure-sine-wave-inverter-board-36v',
  'pure-sine-wave-inverter-board-48v-1800w'
);

-- 4 product(s)
update public.products set category = 'DC Power Supplies'
where category <> 'DC Power Supplies' and slug in (
  '12v-2a-power-supply-adapter-refurbished',
  '12v-5a-60w-power-supply-ac-to-dc-adapter',
  '5v-dc-to-12v-dc-usb-power-cable-boost-converter-adapter',
  '5v-1a-dc-power-supply-adapter-charger'
);

-- 5 product(s)
update public.products set category = 'Electrical Parts'
where category <> 'Electrical Parts' and slug in (
  'motor-timer-switch-15a',
  'tomzn-63a-voltage-protector-tovpdi-63-ec',
  'digital-timer-switch-weekly-programmable-al-06',
  'photocell-street-light-switch',
  'double-timer-switch-water-motor'
);

-- 5 product(s)
update public.products set category = 'Gateways'
where category <> 'Gateways' and slug in (
  'tuya-smart-ir-remote-control',
  'sonoff-zbdongle-e-zigbee-usb-dongle-coordinator',
  'zigbee-repeater-signal-amplifier-range-extender-usb',
  'tuya-zigbee-gateway-wireless-hub-multi-mode',
  'smart-zigbee-3-0-usb-dongle-universal-gateway-zigbee2mqtt'
);

-- 1 product(s)
update public.products set category = 'Industrial Automation'
where category <> 'Industrial Automation' and slug in (
  'honeywell-h6062a1000-humidity-control-module-humidipro'
);

-- 3 product(s)
update public.products set category = 'Multimeters'
where category <> 'Multimeters' and slug in (
  'victor-822m-combustible-gas-leak-detector-50-1000ppm',
  'tpm-01e-power-meter-energy-analyzer',
  'schneider-metsepm2125c2di2ro-easylogic-power-parameter-meter'
);

-- 3 product(s)
update public.products set category = 'NVR / DVR Recorders'
where category <> 'NVR / DVR Recorders' and slug in (
  'hikvision-ds-7608nxi-k1-8ch-nvr',
  'hikvision-ds-7608ni-k1-8ch-nvr',
  'dahua-xvr-1b08-i-8-channel-dvr'
);

-- 1 product(s)
update public.products set category = 'Power Module'
where category <> 'Power Module' and slug in (
  'tp4056-type-c-charger-18650-kit'
);

-- 12 product(s)
update public.products set category = 'Raspberry Pi'
where category <> 'Raspberry Pi' and slug in (
  'raspberry-pi-4-8gb-ram-model-b',
  'raspberry-pi-5-4gb',
  'raspberry-pi-5-official-27w-usb-c-power-supply',
  'raspberry-pi-5-aluminum-heatsink-case-dual-fan',
  'official-raspberry-pi-5-active-cooler',
  'official-pi-case-raspberry-pi-5-red-white',
  '5mp-pi-camera-module-pi-5-pi-zero',
  'raspberry-pi-pico-2-rp2350',
  'raspberry-pi-zero-w',
  'raspberry-pi-3-model-b',
  'raspberry-pi-3-case',
  'raspberry-pi-poe-hat'
);

-- 17 product(s)
update public.products set category = 'Sensor Modules'
where category <> 'Sensor Modules' and slug in (
  'sht2000-temperature-humidity-controller-sht20-probe',
  '8-channel-ds18b20-rs485-modbus-temperature-sensor-module',
  'dht11-temperature-humidity-sensor',
  'htc-2-temperature-humidity-meter',
  'seeed-studio-24ghz-mmwave-radar-sensor',
  'sharp-dust-sensor-module-gp2y1010au0f',
  'waterproof-ds18b20-temperature-sensor',
  'soil-moisture-sensor-for-arduino',
  'hw-330-capacitive-soil-moisture-sensor',
  'hx1838-infrared-receiver-module-ir-remote-sensor',
  'hw-508-small-passive-buzzer-module-ky-006',
  'mq135-air-quality-detector-sensor-module',
  'mq9-carbon-monoxide-methane-and-lpg-gas-sensor-module',
  'mq7-co-carbon-monoxide-coal-gas-sensor-module',
  'hc-sr501-pir-motion-sensor',
  'mq2-gas-sensor-detector-module',
  '10pcs-piezoelectric-ceramic-disc-sensor-20mm-copper-wire'
);

-- 2 product(s)
update public.products set category = 'Smart Curtain Systems'
where category <> 'Smart Curtain Systems' and slug in (
  'zemismart-zigbee-roller-blinds-motor',
  'switchbot-curtain-smart-electric-motor'
);

-- 5 product(s)
update public.products set category = 'Smart Lighting'
where category <> 'Smart Lighting' and slug in (
  'rgb-led-strip-with-remote-and-power-supply-12v-5-meter',
  'tuya-smart-rgb-led-bluetooth-dimmable-light-bulb-e27-b22',
  'rgb-led-strip-30-led-per-meter-5-meter-roll-5050-12v',
  'outdoor-rgb-led-floodlight-with-remote-ac-175-265v',
  'neopixel-stick-8x5050-rgb-led-with-ws2812-driver'
);

-- 22 product(s)
update public.products set category = 'Smart Security Cameras'
where category <> 'Smart Security Cameras' and slug in (
  'mi-360-wifi-camera',
  'ezviz-ty1-2mp-ip-cctv-camera',
  'tapo-c200-wifi-camera',
  'tapo-c200c-wifi-camera',
  'ezviz-h6c-2mp-camera',
  'ezviz-h1c-2mp-camera',
  'ezviz-c6n-wifi-camera',
  'xiaomi-xiaovv-panoramic-camera',
  'imou-ranger-2-2mp-camera',
  'dahua-f2c-led-wifi-camera',
  'tapo-c220-4mp-camera',
  'ezviz-h6c-pro-4mp-camera',
  'ezviz-h7c-4mp-camera',
  'imou-ranger-2-4mp-camera',
  'dahua-f4c-pv-4mp-camera',
  'dahua-ipc-hfw1430dt-stw-4mp-camera',
  'ezviz-h6c-pro-5mp-camera',
  'imou-ranger-2-5mp-camera',
  'imou-cruiser-dual-2-6mp-camera',
  'imou-ranger-2-pro-8mp-camera',
  'ezviz-h80x-8mp-camera',
  'imou-cruiser-dual-2-10mp-camera'
);

-- 2 product(s)
update public.products set category = 'Smart Video Doorbells'
where category <> 'Smart Video Doorbells' and slug in (
  'ezviz-db2-video-doorbell-camera',
  'smart-wifi-video-doorbell-camera'
);

-- 56 product(s)
update public.products set category = 'Tuya Smart Sensors'
where category <> 'Tuya Smart Sensors' and slug in (
  'aqara-zigbee-temperature-sensor',
  'tuya-wifi-water-leakage-sensor',
  'tuya-zigbee-pir-motion-sensor-light',
  'tuya-wifi-smoke-detector-temp-humidity',
  'tuya-wifi-gas-leakage-detector',
  'tuya-zigbee-gas-leak-detector',
  'tuya-wifi-temperature-sensor',
  'zigbee-smoke-detector-photoelectric',
  'moes-zigbee-temperature-sensor',
  'zigbee-soil-moisture-sensor',
  'tuya-zigbee-vibration-sensor',
  'carbon-monoxide-alarm-co-detector',
  'zigbee-water-leak-detector-linkage',
  'home-alarm-water-leakage-detector-110db',
  'aqara-mccgq11lm-door-window-sensor',
  'clopal-wifi-door-sensor',
  'eve-door-and-window-ii',
  'aqara-motion-sensor-p1',
  'coolo-zigbee-human-presence-pir-motion-sensor',
  'tuya-zigbee-3-0-mmwave-human-presence-detector',
  'zigbee-3-0-smart-pir-motion-sensor',
  'hp2100aj-wall-mount-pir-motion-sensor-switch',
  'wireless-smoke-detector-alarm',
  'double-safety-stand-alone-photoelectric-smoke-detector',
  'alarm-sensor-gas-leak-detector-with-5v-adaptor',
  'aurtx-wifi-smart-gas-leak-detector',
  'clopal-wifi-gas-leak-detector',
  'xiaomi-wsdcgq01lm-zigbee-temperature-humidity-sensor',
  'zigbee-10g-mmwave-radar-motion-sensor',
  'tuya-zigbee-smart-door-sensor-contact-sensor',
  'coolo-smart-vibration-sensor-zigbee',
  'tuya-zigbee-soil-tester-with-sunlight-meter',
  'tuya-zigbee-smart-soil-sensor-3-in-1',
  '9-in-1-air-quality-monitor',
  'huma-i-smart-hi-300-air-quality-monitor',
  'aqara-indoor-air-quality-monitor-tvoc',
  'tuya-zigbee-solar-rain-sensor-2-in-1',
  'xiaomi-mi-temperature-humidity-sensor',
  'wireless-door-bell',
  'tuya-wifi-ultrasonic-water-tank-level-sensor',
  'zigbee-safety-gas-monitor-lpg-natural-gas',
  'tuya-door-window-sensor-contact-sensor-smart-life',
  'zigbee-presence-detector-mmwave-radar-24ghz-ac-85-265v',
  'aurtx-wifi-smart-smoke-detector-85db-alarm',
  'xiaomi-mijia-bluetooth-temperature-humidity-sensor',
  'zigbee-water-sensor-leakage-alarm',
  'aurtx-zigbee-door-window-sensor',
  'tuya-wifi-door-and-window-sensor',
  'tuya-wifi-pir-motion-sensor',
  'aurtx-zigbee-smoke-detector-85db',
  'sonoff-dw2-wifi-door-window-sensor',
  'smart-smoke-detector-zigbee-fire-protection-alarm',
  'infrared-safety-photocell-beam-sensor-20m',
  'zigbee-3-0-water-leak-detector-flood-alert',
  'tuya-zigbee-water-leak-sensor-ip67',
  'smart-siren-alarm-tuya-zigbee-90db'
);

-- 7 product(s)
update public.products set category = 'Water Level Controllers'
where category <> 'Water Level Controllers' and slug in (
  'water-level-indicator-6-level',
  'wireless-water-alarm',
  'water-level-controller',
  'water-level-indicator-4-level',
  'wireless-water-motor-auto-controller',
  'water-bell-water-level-alarm',
  'wireless-water-tank-alarm'
);

commit;

-- Check: every category below should be a shop-menu category.
select category, count(*) from public.products group by category order by 2 desc;
