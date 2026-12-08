import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_CATEGORY_LABELS,
  CATEGORY_FIXES,
  STORE_NAV,
  getCategoryFilterValues,
  normalizeProductCategory,
  productMatchesCategory,
} from "../src/lib/categories";

const menuValues = new Set(STORE_NAV.flatMap((g) => g.children));

test("every fixed category is a shop menu category", () => {
  for (const [from, to] of Object.entries(CATEGORY_FIXES)) {
    assert.ok(menuValues.has(to), `${from} → ${to} is not in the menu`);
  }
});

test("smart sensors go to Sensors, hobby modules to Sensor Modules", () => {
  assert.equal(
    normalizeProductCategory("Motion Sensor", "Tuya Smart WiFi PIR Motion Sensor"),
    "Tuya Smart Sensors",
  );
  assert.equal(
    normalizeProductCategory("Motion Sensor", "HC-SR501 PIR Motion Sensor Module HW-416-B"),
    "Sensor Modules",
  );
  assert.equal(
    normalizeProductCategory(
      "Temperature & Humidity Sensor",
      "DHT11 Temperature Humidity Sensor Module for Arduino with LED",
    ),
    "Sensor Modules",
  );
  assert.equal(
    normalizeProductCategory(
      "Temperature & Humidity Sensor",
      "Aqara Zigbee Temperature and Humidity Sensor 1 Pack",
    ),
    "Tuya Smart Sensors",
  );
});

test("cameras, recorders, boards and timers land in their menu groups", () => {
  assert.equal(
    normalizeProductCategory("NVR", "Hikvision DS-7608NI-K1 8CH NVR"),
    "NVR / DVR Recorders",
  );
  assert.equal(normalizeProductCategory("CCTV", "Dahua 8-Channel DVR"), "NVR / DVR Recorders");
  assert.equal(normalizeProductCategory("CCTV Cameras", "Hikvision 2MP"), "CCTV Cameras");
  assert.equal(normalizeProductCategory("Development Boards", "Arduino Uno R3"), "Arduino");
  assert.equal(normalizeProductCategory("Timers", "Motor Timer Switch 15A"), "Electrical Parts");
  assert.equal(normalizeProductCategory("Smart Door Locks", "Any lock"), "Smart Door Locks");
});

test("menu groups include the new categories and Timers no longer lists breakers", () => {
  assert.ok(productMatchesCategory("NVR / DVR Recorders", "Cameras & Doorbells"));
  assert.ok(productMatchesCategory("Arduino", "Electronics"));
  assert.ok(productMatchesCategory("Electrical Parts", "Industrial & Tools"));
  assert.ok(!getCategoryFilterValues("Electrical Parts").includes("Smart Circuit Breakers"));
});

test("imported category names land in menu categories", () => {
  const cases: [string, string, string][] = [
    ["WiFi Camera 4MP", "EZVIZ H6c Pro 4MP WiFi Camera", "Smart Security Cameras"],
    ["IP Camera", "Hikvision 2MP ColorVu Bullet IP Camera", "CCTV Cameras"],
    ["Arduino Boards", "Arduino Uno R4 Minima", "Arduino"],
    ["Raspberry Pi Accessories", "Raspberry Pi 5 Active Cooler", "Raspberry Pi"],
    ["Motion / PIR Sensors", "Aqara Motion Sensor P1", "Tuya Smart Sensors"],
    ["Gas Sensors - Arduino Modules", "MQ135 Air Quality Detector Sensor Module", "Sensor Modules"],
    [
      "Water / Leak Sensors",
      "Home Alarm Water Leakage Detector 110dB with Probe Cable",
      "Tuya Smart Sensors",
    ],
    ["Water Level / Tank Alarms", "Water Level Indicator 6 Level Panel", "Water Level Controllers"],
    ["Prototyping", "MB102 Breadboard 830 Points", "Components"],
    ["Tool Kits", "28pcs Precision Screwdrivers", "Tool Kits"],
    ["RGB Lights", "RGB LED Strip 5 Meter", "Smart Lighting"],
    ["Zigbee Hubs / Dongles", "SONOFF ZBDongle-E", "Gateways"],
    // Never-seen names fall back to keywords in the category name.
    ["Smart Bulbs", "Tuya E27 Bulb", "Smart Lighting"],
    ["PoE Bullet Cameras", "Dahua 4MP", "CCTV Cameras"],
    ["Soldering Stations", "60W iron", "Tool Kits"],
  ];
  for (const [cat, title, want] of cases) {
    const got = normalizeProductCategory(cat, title);
    assert.equal(got, want, `${cat} / ${title}`);
    assert.ok(menuValues.has(got), `${got} not in menu`);
  }
});

test("every shop-menu category can be picked in the admin product editor", () => {
  for (const c of menuValues) assert.ok(ALL_CATEGORY_LABELS.includes(c), c);
});
