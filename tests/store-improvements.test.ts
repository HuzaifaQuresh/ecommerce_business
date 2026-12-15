import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOrderAlert, lowStockLines } from "../src/lib/order-alert";
import { buildMerchantFeedXml, isFeedEligible } from "../src/lib/merchant-feed";
import { needsZigbeeGateway, pickZigbeeGateways } from "../src/lib/zigbee-gateway";
import { resolveHeroSlides, DEFAULT_HERO_SLIDES } from "../src/lib/home-banners";
import { resolvePromoPair, resolveHomeSolutions } from "../src/lib/home-rotators";
import { brandsWithProducts } from "../src/lib/home-showcase";

test("order alert lists customer, items, WhatsApp link and low stock", () => {
  const { subject, body } = buildOrderAlert(
    {
      id: "abcd1234-0000",
      customer_name: "Ali Khan",
      phone: "0300 1234567",
      email: "ali@example.com",
      address: "House 1, Street 2",
      city: "Lahore",
      total_pkr: 12500,
      payment_method: "cod",
    },
    [
      { title: "Door Sensor", slug: "d", quantity: 2, price_pkr: 2000, stock_left: 8 },
      { title: "Gateway", slug: "g", quantity: 1, price_pkr: 8500, stock_left: 1 },
      { title: "Smoke Sensor", slug: "s", quantity: 1, price_pkr: 3000, stock_left: 0 },
      { title: "On demand lock", slug: "l", quantity: 1, price_pkr: 1000, stock_left: null },
    ],
  );
  assert.match(subject, /New order #ABCD1234 — Rs 12,500 · low stock/);
  assert.match(body, /Cash on delivery/);
  assert.match(body, /Ali Khan/);
  assert.match(body, /wa\.me\/923001234567/);
  assert.match(body, /2 × Door Sensor — Rs 4,000/);
  assert.match(body, /Gateway: only 1 left/);
  assert.match(body, /Smoke Sensor: SOLD OUT/);
  assert.doesNotMatch(body, /Door Sensor: only/);
  assert.equal(
    lowStockLines([{ title: "x", slug: "x", quantity: 1, price_pkr: 1, stock_left: null }]).length,
    0,
  );
});

test("merchant feed only lists buyable products, escaped, with absolute links", () => {
  const products = [
    {
      id: "1",
      slug: "door-sensor",
      title: "Door & Window Sensor",
      price_pkr: 2199,
      image_url: "/product-images/a.webp",
      manufacturer: "Tuya",
      category: "Door Sensors",
      availability: "in_stock",
      stock: 5,
    },
    {
      id: "2",
      slug: "sold-out",
      title: "Sold out",
      price_pkr: 100,
      image_url: "/x.webp",
      availability: "in_stock",
      stock: 0,
    },
    {
      id: "3",
      slug: "no-price",
      title: "Quote only",
      price_pkr: 0,
      image_url: "/x.webp",
      availability: "in_stock",
      stock: 3,
    },
    {
      id: "4",
      slug: "on-demand",
      title: "On demand",
      price_pkr: 500,
      image_url: "/x.webp",
      availability: "on_demand",
      stock: 0,
    },
    {
      id: "5",
      slug: "no-photo",
      title: "No photo",
      price_pkr: 500,
      image_url: "",
      availability: "in_stock",
      stock: 3,
    },
  ];
  const xml = buildMerchantFeedXml(products, "https://smartzone.pk", (c) => c.toUpperCase());
  assert.equal((xml.match(/<item>/g) ?? []).length, 1);
  assert.match(xml, /<g:title>Door &amp; Window Sensor<\/g:title>/);
  assert.match(
    xml,
    /<g:image_link>https:\/\/smartzone\.pk\/product-images\/a\.webp<\/g:image_link>/,
  );
  assert.match(xml, /<g:price>2199 PKR<\/g:price>/);
  assert.match(xml, /<g:product_type>DOOR SENSORS<\/g:product_type>/);
  assert.ok(!isFeedEligible(products[1]));
});

test("Zigbee devices suggest gateways; gateways and WiFi devices do not", () => {
  assert.ok(
    needsZigbeeGateway({ title: "Tuya Zigbee Smart Door Sensor", category: "Door Sensors" }),
  );
  assert.ok(!needsZigbeeGateway({ title: "Tuya WiFi Door Sensor", category: "Door Sensors" }));
  assert.ok(!needsZigbeeGateway({ title: "Tuya Zigbee Gateway Hub", category: "Gateways" }));
  assert.ok(!needsZigbeeGateway({ title: "Zigbee Repeater USB", category: "Smart Plugs" }));
  const picked = pickZigbeeGateways([
    { id: "a", title: "Tuya Gateway - WiFi" },
    { id: "b", title: "SONOFF ZBDongle-E Zigbee USB Dongle Coordinator" },
    { id: "c", title: "Tuya Zigbee Gateway Wireless Hub Multi Mode" },
  ]);
  assert.deepEqual(
    picked.map((p) => p.id),
    ["c", "b"],
  );
});

test("old industrial home banners are replaced; edited ones are kept", () => {
  const legacy = [
    {
      heading: "We Are Best IT Services Provider For Your Business",
      title: "SMARTZONE",
      image_url: "/banners/smart-life-lineup.webp",
    },
    {
      heading: "Advanced PLCs, Instrumentation & Smart Systems",
      title: "X",
      image_url: "/banners/lineup-zigbee.webp",
    },
  ];
  assert.equal(
    resolveHeroSlides({ home_hero_slides: legacy })[0].heading,
    DEFAULT_HERO_SLIDES[0].heading,
  );
  const edited = [{ heading: "Eid Sale 20% off", title: "SALE", image_url: "/banners/x.webp" }];
  assert.equal(resolveHeroSlides({ home_hero_slides: edited })[0].heading, "Eid Sale 20% off");

  const promo = resolvePromoPair({
    home_promo_banners: {
      left: [{ title: "Enterprise IoT Hardware", image_url: "/a.webp" }],
      right: [{ title: "Industrial PLC & Automation", image_url: "/b.webp" }],
    },
  });
  assert.ok(![...promo.left, ...promo.right].some((s) => /PLC|Enterprise/.test(s.title)));

  const sols = resolveHomeSolutions({
    home_solutions: {
      items: [
        { title: "PLC, SCADA & Telemetry", image_url: "/p.webp" },
        { title: "Whole-Home Automation", image_url: "/h.webp" },
      ],
    },
  });
  assert.ok(!sols.items.some((s) => /PLC/.test(s.title)));
});

test("brand strip keeps only brands that have products on the shop", () => {
  const brands = [
    { name: "Tuya Smart", manufacturer: "TYSH / Tuya Smart" },
    { name: "Siemens", manufacturer: "Siemens" },
    { name: "Aqara", manufacturer: "Aqara" },
  ];
  const kept = brandsWithProducts(brands, ["TYSH / Tuya Smart", "aqara", "Generic"]);
  assert.deepEqual(
    kept.map((b) => b.name),
    ["Tuya Smart", "Aqara"],
  );
  assert.equal(brandsWithProducts(brands, []).length, 3);
});
