import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_CATEGORY_LABELS,
  CATALOG_GROUPS,
  CATEGORY_FIXES,
  STORE_NAV,
  getCategoryFilterValues,
  normalizeProductCategory,
  productMatchesCategory,
  shopCategoryOf,
} from "../src/lib/categories";

/** Broad categories products are filed under (normalizeProductCategory output). */
const menuValues = new Set(CATALOG_GROUPS.flatMap((g) => g.children));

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

test("shop menu groups and old links", () => {
  assert.ok(productMatchesCategory("Door Sensors", "Smart Sensors"));
  assert.ok(productMatchesCategory("Smart Plugs", "Smart Home"));
  assert.ok(productMatchesCategory("Smart Security Cameras", "Smart Cameras"));
  // Old links keep working
  assert.ok(productMatchesCategory("Smoke Detectors", "Tuya Smart Sensors"));
  assert.ok(productMatchesCategory("Smart Plugs", "Smart Sockets & Plugs"));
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
  for (const c of STORE_NAV.flatMap((g) => g.children)) {
    assert.ok(ALL_CATEGORY_LABELS.includes(c), c);
  }
});

test("shop menu is the owner's 16 categories", () => {
  assert.equal(STORE_NAV.flatMap((g) => g.children).length, 16);
});

test("products sort into the 16 shop categories by name", () => {
  const cases: [string, string, string | null][] = [
    ["Gateways", "Tuya TYSH-AH03 Tuya Gateway - WiFi", "Gateways"],
    ["Gateways", "Tuya TYSH-AW61 Tuya IR Remote Control - WiFi", "IR Remote (AC Control)"],
    ["Tuya Smart Sensors", "Tuya TYSH-AZ02 Tuya Zigbee repeater - WiFi", "Gateways"],
    ["Smart Switches", "Tuya 3 Gang Touch Switch", "Smart Switches"],
    ["Smart Door Locks", "Tuya Fingerprint Lock", "Smart Door Locks"],
    ["Smart Security Cameras", "EZVIZ C6N", "Smart Security Cameras"],
    ["Tuya Smart Sensors", "Tuya TYSH-AW34 Tuya Door Sensor - WiFi", "Door Sensors"],
    [
      "Tuya Smart Sensors",
      "Tuya Zigbee 3.0 mmWave Radar Human Presence Detector",
      "Human Presence Sensors",
    ],
    [
      "Tuya Smart Sensors",
      "Zigbee 10G mmWave Radar Motion Sensor with Temperature Humidity",
      "Human Presence Sensors",
    ],
    [
      "Tuya Smart Sensors",
      "Aqara Zigbee Temperature and Humidity Sensor 1 Pack",
      "Temperature & Humidity Sensors",
    ],
    ["Tuya Smart Sensors", "Tuya TYSH-AW32 Tuya PIR Sensor - WiFi", "PIR Motion Sensors"],
    [
      "Tuya Smart Sensors",
      "Tuya WiFi Smart Smoke Detector with Temperature and Humidity Sensor",
      "Smoke Detectors",
    ],
    [
      "Tuya Smart Sensors",
      "Zigbee Smart Smoke Detector Photoelectric - App Alert Only No Siren",
      "Smoke Detectors",
    ],
    ["Tuya Smart Sensors", "Tuya Smart WiFi Gas Leakage Detector Sensor", "Gas Detectors"],
    [
      "Tuya Smart Sensors",
      "Tuya TYSH-AW30 Tuya Ultrasonic water level detector - WiFi",
      "Water Level Controllers",
    ],
    ["Water Level Controllers", "Water Level Indicator 6 Level Panel", "Water Level Controllers"],
    [
      "Smart Circuit Breakers",
      "Tuya TYSH-CB05 Smart Circuit Breaker 2P63A",
      "Smart Circuit Breakers",
    ],
    ["Tuya Smart Sensors", "Tuya TYSH-AW40 Tuya Vibration Sensor - WiFi", "Vibration Sensors"],
    [
      "Tuya Smart Sensors",
      "Tuya Smart WiFi Water Leakage Sensor - Water Level Alarm",
      "Water Leak Sensors",
    ],
    ["Smart Sockets & Plugs", "Tuya TYSH-UK01 UK Plug - WiFi", "Smart Plugs"],
    ["Smart Sockets & Plugs", "Tuya TYSH-PS01 Power Strip - WiFi", "Smart Plugs"],
    // Not in the shop categories → hidden
    ["Smart Sockets & Plugs", "Tuya TYSH-UK02 UK Wall Socket - WiFi", null],
    ["Tuya Smart Sensors", "Tuya TYSH-AK01 Tuya Alarm Kit - WiFi", null],
    ["Tuya Smart Sensors", "Smart Siren Alarm Tuya Zigbee 90dB with Light", null],
    ["Tuya Smart Sensors", "Tuya Zigbee Smart Soil Sensor 3-in-1 Plant Monitor", null],
    ["Tuya Smart Sensors", "Wireless Door Bell and Alarm", null],
    ["Smart Thermostats", "Tuya Thermostat", null],
    ["Smart Video Doorbells", "Tuya Video Doorbell", null],
    ["Arduino", "Arduino Uno R3", null],
    ["CCTV Cameras", "Hikvision 2MP", null],
    // Admin picked a shop category directly
    ["Door Sensors", "Any name", "Door Sensors"],
    ["Smart Plugs", "Any name", "Smart Plugs"],
  ];
  for (const [cat, title, want] of cases) {
    assert.equal(shopCategoryOf(cat, title), want, `${cat} / ${title}`);
  }
});
