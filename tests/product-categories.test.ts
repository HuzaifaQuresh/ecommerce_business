import { test } from "node:test";
import assert from "node:assert/strict";
import {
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
