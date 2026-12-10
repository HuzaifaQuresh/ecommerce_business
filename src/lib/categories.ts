/**
 * SmartZone product taxonomy — top-level departments and subcategories.
 * Products may use either a top-level or leaf category string in `products.category`.
 */

export type CategoryNode = {
  name: string;
  children?: string[];
};

/**
 * Category nav items that open a dedicated landing page instead of a product dropdown.
 * Key = CATEGORY_CATALOG name; label is what shoppers see in the bar.
 */
export const CATEGORY_LANDING_LINKS: Record<string, { label: string; to: "/pcb" }> = {
  "PCB Assembly Line": { label: "PCB", to: "/pcb" },
};

export const CATEGORY_CATALOG: CategoryNode[] = [
  {
    name: "Development Boards",
    children: [
      "Artificial Intelligence Boards",
      "Raspberry Pi",
      "Rock 5B+",
      "ESP32 / MCU Boards",
      "Arduino Compatible",
    ],
  },
  {
    name: "Engineering Services",
    children: [
      "Industrial Automation",
      "Programmable Logic Controller (PLC)",
      "Human Machine Interface (HMI)",
      "PLC Expansion Module",
      "HVAC System",
      "Electrical Parts",
      "PCB Design",
      "PCB Fabrication",
      "PCB Assembly",
      "DC Power Supplies",
      "Multimeters",
      "Tool Kits",
      "3D Printer",
    ],
  },
  {
    name: "Accessories",
    children: [
      "Components",
      "Sensors",
      "Antenna",
      "Battery",
      "Camera",
      "Capacitors",
      "Connectors",
      "Converters",
      "Diodes",
      "Flow Control Valve",
      "Heat Sink",
      "Inductors",
      "Integrated Circuit",
      "LCDs",
      "Light Emitting Diode (LED)",
      "Magnets",
      "Accelerometer / Gyroscope Sensors",
      "Biometric Sensors",
      "Current Sensors",
      "Environmental Sensors",
      "Temperature Sensors",
      "Level Sensors",
      "Flow Sensors",
      "Pressure Sensors",
      "Other Sensors",
      "Tuya Sensors",
      "Cables & Wires",
      "Enclosures & Cases",
      "Power Adapters",
      "Connectors & Terminals",
      "Mounting Hardware",
    ],
  },
  {
    name: "Camera Solutions",
    children: [
      "Smart Security Cameras",
      "Smart Video Doorbells",
      "CCTV Cameras",
      "NVR / DVR Recorders",
      "AI Surveillance",
      "AI Cameras",
      "License Plate Recognition",
      "Face Recognition",
      "Intrusion Detection",
      "Loitering Detection",
      "Fire & Smoke Detection",
      "AI Video Analytics",
    ],
  },
  {
    name: "IoT Solutions",
    children: [
      "Smart Home Automation",
      "Smart Lighting",
      "Water Level Controllers",
      "Smart Door Locks",
      "Smart Control Panels",
      "Smart Switches",
      "Smart Sockets & Plugs",
      "Smart Plugs",
      "Door Sensors",
      "Human Presence Sensors",
      "PIR Motion Sensors",
      "Temperature & Humidity Sensors",
      "Smoke Detectors",
      "Gas Detectors",
      "Water Leak Sensors",
      "Vibration Sensors",
      "IR Remote (AC Control)",
      "Smart Curtain Systems",
      "Smart Thermostats",
      "Smart Circuit Breakers",
      "Gateways",
      "Tuya Smart Sensors",
      "IoT Security Solutions",
      "Smart Parking",
      "IoT Sensors",
      "ANPR Gate Control",
      "Industrial Telemetry",
      "Cloud Monitoring Gateways",
    ],
  },
  {
    name: "Robotics",
    children: ["Motors", "Parts & Accessories", "Quadcopter Kits", "Robotic Kits"],
  },
  {
    name: "PCB Assembly Line",
    children: [
      "PLC Assembly Line",
      "HMI Assembly Line",
      "PLC Expansion Module",
      "HVAC System",
      "Electrical Parts",
    ],
  },
  {
    name: "Smart Boards",
    children: [
      "Arduino",
      "Raspberry Pi Boards",
      "Communication Modules",
      "FPGA",
      "Single Board Computer",
      "Power Module",
      "Prototype Board",
      "Switching Module",
      "Sensor Modules",
      "Trainer Boards",
    ],
  },
];

export type StoreNavGroup = {
  name: string;
  blurb: string;
  children: string[];
};

/**
 * Broad categories products are filed under (what `normalizeProductCategory` returns). Until
 * 2026-12-09 this was the shop menu; the menu is now the shorter `STORE_NAV` below.
 */
export const CATALOG_GROUPS: StoreNavGroup[] = [
  {
    name: "Smart Home",
    blurb: "Tuya / Smart Life devices",
    children: [
      "Smart Door Locks",
      "Smart Switches",
      "Smart Sockets & Plugs",
      "Smart Thermostats",
      "Smart Curtain Systems",
      "Smart Control Panels",
      "Smart Circuit Breakers",
      "Tuya Smart Sensors",
      "Gateways",
      "Smart Lighting",
      "Smart Home Automation",
      "Water Level Controllers",
      "Mounting Hardware",
    ],
  },
  {
    name: "Cameras & Doorbells",
    blurb: "WiFi cameras & video doorbells",
    children: [
      "Smart Security Cameras",
      "Smart Video Doorbells",
      "CCTV Cameras",
      "NVR / DVR Recorders",
    ],
  },
  {
    name: "Electronics",
    blurb: "Boards, modules & parts",
    children: [
      "Arduino",
      "Raspberry Pi",
      "ESP32 / MCU Boards",
      "Sensor Modules",
      "Power Module",
      "Motors",
      "Components",
      "Connectors",
    ],
  },
  {
    name: "Industrial & Tools",
    blurb: "Automation, power & test gear",
    children: [
      "Programmable Logic Controller (PLC)",
      "Industrial Automation",
      "Electrical Parts",
      "DC Power Supplies",
      "Multimeters",
      "Tool Kits",
      "3D Printer",
    ],
  },
];

/**
 * Shopper menu (header, mobile menu, shop sidebar, home tiles) — the owner's 16 shop categories
 * (2026-12-09). Only products in these categories are shown on the site; everything else stays in
 * admin but is hidden. Child values are the category each product is listed under
 * (see `shopCategoryOf`).
 */
export const STORE_NAV: StoreNavGroup[] = [
  {
    name: "Smart Home",
    blurb: "Tuya / Smart Life devices",
    children: [
      "Gateways",
      "Smart Switches",
      "Smart Door Locks",
      "Smart Plugs",
      "Smart Circuit Breakers",
      "Water Level Controllers",
    ],
  },
  {
    name: "Smart Sensors",
    blurb: "Door, motion, smoke, gas & more",
    children: [
      "Door Sensors",
      "Human Presence Sensors",
      "PIR Motion Sensors",
      "Temperature & Humidity Sensors",
      "Smoke Detectors",
      "Gas Detectors",
      "Water Leak Sensors",
      "Vibration Sensors",
      "IR Remote (AC Control)",
    ],
  },
  {
    name: "Smart Cameras",
    blurb: "WiFi security cameras",
    children: ["Smart Security Cameras"],
  },
];

/** Page links shown next to the shop groups. */
export const STORE_NAV_LINKS = [
  { label: "PCB Services", to: "/pcb" as const, blurb: "Design, fabrication & assembly" },
  { label: "IoT Solutions", to: "/iot-solutions" as const, blurb: "Installed projects & packages" },
];

/** Short menu labels for long category values. */
export const STORE_NAV_LABELS: Record<string, string> = {
  Gateways: "Gateways (Zigbee / WiFi)",
  "Smart Plugs": "Smart Plugs",
  "Door Sensors": "Door Sensors",
  "Human Presence Sensors": "mmWave Presence Sensors",
  "PIR Motion Sensors": "PIR Motion Sensors",
  "Temperature & Humidity Sensors": "Temperature & Humidity",
  "Smoke Detectors": "Smoke Sensors",
  "Gas Detectors": "Gas Sensors",
  "Water Leak Sensors": "Water Leak Sensors",
  "Vibration Sensors": "Vibration Sensors",
  "IR Remote (AC Control)": "IR Remote (AC On/Off)",
  "Smart Door Locks": "Smart Door Locks",
  "Smart Switches": "Smart Switches",
  "Smart Sockets & Plugs": "Sockets & Plugs",
  "Smart Thermostats": "Thermostats",
  "Smart Curtain Systems": "Curtain Motors",
  "Smart Control Panels": "Control Panels",
  "Smart Circuit Breakers": "Smart Circuit Breakers",
  "Tuya Smart Sensors": "Sensors & Alarms",
  "Smart Home Automation": "Water Valves",
  "Mounting Hardware": "Lock Stands",
  "Smart Security Cameras": "WiFi / Smart Cameras",
  "Smart Video Doorbells": "Video Doorbells",
  "ESP32 / MCU Boards": "ESP32 / MCU",
  "Programmable Logic Controller (PLC)": "PLC Controllers",
  "3D Printer": "3D Printers",
  "CCTV Cameras": "CCTV Cameras",
  "NVR / DVR Recorders": "NVR / DVR Recorders",
  Arduino: "Arduino Boards & Kits",
  "Sensor Modules": "Sensor Modules",
  "Power Module": "Power & Battery Modules",
  Motors: "Motors",
  "Electrical Parts": "Timers & Electrical",
  "Smart Lighting": "Smart Lighting",
  "Water Level Controllers": "Water Tank Level",
  Components: "Components & Prototyping",
  "Industrial Automation": "Industrial Controls",
  "DC Power Supplies": "Power Supplies & Adapters",
  Multimeters: "Meters & Testers",
  "Tool Kits": "Tools & Soldering",
};

/** Representative product photo per menu category (mega-menu tiles). */
const T = "/product-images/tysh-v2/TYSH-";
const M = "/product-images/menu/";
const P =
  "https://sperknmkbyrbmebipnfq.supabase.co/storage/v1/object/public/product-images/products/";
export const STORE_NAV_IMAGES: Record<string, string> = {
  "Smart Plugs": `${T}BR05.webp`,
  "Door Sensors": `${T}AW34.webp`,
  "Human Presence Sensors": `${T}AZ72.webp`,
  "PIR Motion Sensors": `${T}AW32.webp`,
  "Smoke Detectors": `${T}AW54.webp`,
  "Water Leak Sensors": `${T}AW31.webp`,
  "IR Remote (AC Control)": `${T}AW61.webp`,
  "Temperature & Humidity Sensors": `${M}menu-temp.webp`,
  "Gas Detectors": `${M}menu-gas.webp`,
  "Vibration Sensors": `${M}menu-vibration.webp`,
  "Smart Door Locks": `${T}LWD2.webp`,
  "Smart Switches": `${T}1424.webp`,
  "Smart Sockets & Plugs": `${T}US12.webp`,
  "Smart Thermostats": `${T}ST15.webp`,
  "Smart Curtain Systems": `${T}MW11.webp`,
  "Smart Control Panels": `${T}CCS5.webp`,
  "Smart Circuit Breakers": `${T}CB05.webp`,
  "Tuya Smart Sensors": `${T}AW34.webp`,
  Gateways: `${T}AH03.webp`,
  "Smart Home Automation": `${T}WT11.webp`,
  "Smart Security Cameras": `${T}CM04.webp`,
  "Smart Video Doorbells": `${T}C556.webp`,
  "Raspberry Pi": `${P}1789199602550-sll4as-images-19.webp`,
  "ESP32 / MCU Boards": `${P}1789201295661-0869pc-images-25.webp`,
  Connectors: `${P}1789201158233-maficw-images-23.webp`,
  "Programmable Logic Controller (PLC)": `${P}1789201423277-4ou098-images-29.webp`,
  "DC Power Supplies": `${P}1789201945400-bnr1yy-images-40.webp`,
  Multimeters: `${P}1789201735428-po9wmz-images-36.webp`,
  "3D Printer": `${P}1789201516267-7hbugb-images-32.webp`,
  // Small copies kept on our own site (public/product-images/menu/), added 2026-12-08.
  "CCTV Cameras": `${M}menu-cctv.webp`,
  "NVR / DVR Recorders": `${M}menu-nvr.webp`,
  Arduino: `${M}menu-arduino.webp`,
  "Sensor Modules": `${M}menu-sensor.webp`,
  "Power Module": `${M}menu-power.webp`,
  "Electrical Parts": `${M}menu-timer.webp`,
  "Smart Lighting": `${M}menu-lighting.webp`,
  "Water Level Controllers": `${M}menu-water.webp`,
  Components: `${M}menu-components.webp`,
  "Industrial Automation": `${M}menu-industrial.webp`,
  "Tool Kits": `${M}menu-tools.webp`,
};

export function storeNavLabel(value: string): string {
  return STORE_NAV_LABELS[value] ?? value;
}

const navParentByValue = new Map<string, string>();
for (const group of STORE_NAV) {
  navParentByValue.set(group.name, group.name);
  for (const child of group.children) navParentByValue.set(child, group.name);
}

/** Menu group a category belongs to (for highlighting), if any. */
export function getStoreNavGroup(value: string | undefined): string | undefined {
  return value ? navParentByValue.get(value) : undefined;
}

/** Shopper-facing labels that map onto a real `products.category` value. */
export const CATEGORY_ALIASES: Record<string, string> = {
  "Timer Switches": "Smart Switches",
  "Curtain/Gate Motors": "Smart Curtain Systems",
  "Smart Control Panel": "Smart Control Panels",
  "Wireless CCTV": "Smart Security Cameras",
  "Security Cameras": "Smart Security Cameras",
  "Voltage Protectors": "Electrical Parts",
  "Smart Wall Switches": "Smart Switches",
  "Lights & Sensors": "Tuya Sensors",
};

/** Legacy DB category values → parent department for filtering */
export const LEGACY_CATEGORY_PARENT: Record<string, string> = {
  "3D Printer": "Accessories",
  Filaments: "Accessories",
  "3D Printing Services": "Accessories",
  "Tuya Sensors": "IoT Solutions",
  "Tuya Smart Sensors": "IoT Solutions",
  "Smart Door Locks": "IoT Solutions",
  "Smart Door Lock": "IoT Solutions",
  "Smart Control Panels": "IoT Solutions",
  "Smart Control Panel": "IoT Solutions",
  "Smart Switches": "IoT Solutions",
  "Smart Switch": "IoT Solutions",
  "Timer Switches": "IoT Solutions",
  "Curtain/Gate Motors": "IoT Solutions",
  "Smart Sockets & Plugs": "IoT Solutions",
  "Smart Socket": "IoT Solutions",
  "Smart Plugs": "IoT Solutions",
  "Smart Curtain Systems": "IoT Solutions",
  "Smart Curtain System": "IoT Solutions",
  "Smart Thermostats": "IoT Solutions",
  "Smart Thermostat": "IoT Solutions",
  "Smart Circuit Breakers": "IoT Solutions",
  "Circuit Breaker": "IoT Solutions",
  "Smart Security Cameras": "Camera Solutions",
  "Security Cameras": "Camera Solutions",
  "Wireless CCTV": "Camera Solutions",
  "Smart Cameras": "Camera Solutions",
  "Smart Video Doorbells": "Camera Solutions",
  "Smart Video Doorbell": "Camera Solutions",
  Gateways: "IoT Solutions",
  Components: "Accessories",
  Sensors: "Accessories",
  "Industrial Automation": "Engineering Services",
  "Programmable Logic Controller (PLC)": "Engineering Services",
  "Human Machine Interface (HMI)": "Engineering Services",
  "PLC Expansion Module": "Engineering Services",
  "HVAC System": "Engineering Services",
  "Electrical Parts": "Engineering Services",
  Antenna: "Accessories",
  Battery: "Accessories",
  Camera: "Accessories",
  Capacitors: "Accessories",
  Connectors: "Accessories",
  Converters: "Accessories",
  Diodes: "Accessories",
  "Flow Control Valve": "Accessories",
  "Heat Sink": "Accessories",
  Inductors: "Accessories",
  "Integrated Circuit": "Accessories",
  LCDs: "Accessories",
  "Light Emitting Diode (LED)": "Accessories",
  Magnets: "Accessories",
  "Accelerometer / Gyroscope Sensors": "Accessories",
  "Biometric Sensors": "Accessories",
  "Current Sensors": "Accessories",
  "Environmental Sensors": "Accessories",
  "Temperature Sensors": "Accessories",
  "Level Sensors": "Accessories",
  "Flow Sensors": "Accessories",
  "Pressure Sensors": "Accessories",
  "Other Sensors": "Accessories",
};

/** Top-level names (header chips, home grid) */
export const TOP_LEVEL_CATEGORIES = CATEGORY_CATALOG.map((c) => c.name);

/** Flat list: every top-level + subcategory (admin selects, search) */
export const ALL_CATEGORY_LABELS: string[] = CATEGORY_CATALOG.flatMap((c) =>
  c.children?.length ? [c.name, ...c.children] : [c.name],
);

const parentByLabel = new Map<string, string>();

for (const node of CATEGORY_CATALOG) {
  parentByLabel.set(node.name, node.name);
  for (const child of node.children ?? []) {
    parentByLabel.set(child, node.name);
  }
}

for (const [legacy, parent] of Object.entries(LEGACY_CATEGORY_PARENT)) {
  parentByLabel.set(legacy, parent);
}

for (const [alias, resolved] of Object.entries(CATEGORY_ALIASES)) {
  parentByLabel.set(alias, parentByLabel.get(resolved) ?? resolved);
}

export function getParentCategory(label: string): string {
  return parentByLabel.get(label) ?? label;
}

export function isTopLevelCategory(label: string): boolean {
  return TOP_LEVEL_CATEGORIES.includes(label);
}

export function resolveCategoryFilter(filter: string): string {
  return CATEGORY_ALIASES[filter] ?? filter;
}

/** Older/shopper filter names that should also show these stocked categories. */
const SENSOR_SHOP_CATEGORIES = [
  "Door Sensors",
  "Human Presence Sensors",
  "PIR Motion Sensors",
  "Temperature & Humidity Sensors",
  "Smoke Detectors",
  "Gas Detectors",
  "Water Leak Sensors",
  "Vibration Sensors",
];
const EXTRA_FILTER_MATCHES: Record<string, string[]> = {
  "Tuya Sensors": SENSOR_SHOP_CATEGORIES,
  "Tuya Smart Sensors": SENSOR_SHOP_CATEGORIES,
  "Smart Sockets & Plugs": ["Smart Plugs"],
  "Cameras & Doorbells": ["Smart Security Cameras"],
};

/** All DB `category` values that match a shop filter (parent or leaf). */
export function getCategoryFilterValues(filter: string): string[] {
  const resolved = resolveCategoryFilter(filter);
  const navGroup = STORE_NAV.find((g) => g.name === resolved);
  if (navGroup) return [navGroup.name, ...navGroup.children];
  const node = CATEGORY_CATALOG.find((c) => c.name === resolved);
  if (node) {
    const values = new Set<string>([resolved, filter, ...(node.children ?? [])]);
    for (const [legacy, parent] of Object.entries(LEGACY_CATEGORY_PARENT)) {
      if (parent === resolved || parent === filter) values.add(legacy);
    }
    return [...values];
  }
  const values = new Set<string>([resolved, ...(EXTRA_FILTER_MATCHES[resolved] ?? [])]);
  if (resolved !== filter) values.add(filter);
  return [...values];
}

export function productMatchesCategory(productCat: string, filter: string): boolean {
  if (!productCat) return false;
  if (productCat === filter) return true;
  const filterValues = getCategoryFilterValues(filter);
  return filterValues.includes(productCat);
}

/**
 * Category names used by admin/imported products that are not in the shop menu → the menu category
 * they belong to. Sensor names map to "Tuya Smart Sensors" and are then split by the product name
 * (smart sensors vs. Arduino / hobby modules) in `normalizeProductCategory`.
 */
export const CATEGORY_FIXES: Record<string, string> = {
  // Sensors & alarms
  "Motion Sensor": "Tuya Smart Sensors",
  "Motion / PIR Sensors": "Tuya Smart Sensors",
  "Door / Window Sensor": "Tuya Smart Sensors",
  "Door / Window Sensors": "Tuya Smart Sensors",
  "Smoke Sensor": "Tuya Smart Sensors",
  "Smoke Sensors": "Tuya Smart Sensors",
  "Water Leak Sensor": "Tuya Smart Sensors",
  "Water / Leak Sensors": "Tuya Smart Sensors",
  "Flood / Rain Sensors": "Tuya Smart Sensors",
  "Gas / CO Sensors": "Tuya Smart Sensors",
  "Temperature & Humidity Sensor": "Tuya Smart Sensors",
  "Temperature and Humidity Sensors": "Tuya Smart Sensors",
  "Presence / mmWave Sensors": "Tuya Smart Sensors",
  "Vibration Sensors": "Tuya Smart Sensors",
  "Soil Sensors": "Tuya Smart Sensors",
  "Air Quality Sensors": "Tuya Smart Sensors",
  "Safety Sensors": "Tuya Smart Sensors",
  "Alarms / Sirens": "Tuya Smart Sensors",
  "Doorbells / Alarms": "Tuya Smart Sensors",
  "Tuya Sensors": "Tuya Smart Sensors",
  Sensors: "Sensor Modules",
  "Gas Sensor": "Sensor Modules",
  "Gas Sensors - Arduino Modules": "Sensor Modules",
  "Components - Sensors": "Sensor Modules",
  "Gas Sensors - Standalone": "Multimeters",
  // Cameras
  "WiFi Camera 2MP": "Smart Security Cameras",
  "WiFi Camera 4MP": "Smart Security Cameras",
  "WiFi Camera 5MP": "Smart Security Cameras",
  "WiFi Camera 6MP": "Smart Security Cameras",
  "WiFi Camera 8MP": "Smart Security Cameras",
  "WiFi Camera 10MP": "Smart Security Cameras",
  "Doorbell Camera": "Smart Video Doorbells",
  "CCTV Camera": "CCTV Cameras",
  "IP Camera": "CCTV Cameras",
  CCTV: "NVR / DVR Recorders",
  NVR: "NVR / DVR Recorders",
  DVR: "NVR / DVR Recorders",
  // Smart home
  "Zigbee Hubs / Dongles": "Gateways",
  Remotes: "Gateways",
  "Curtain Motors": "Smart Curtain Systems",
  "RGB Lights": "Smart Lighting",
  "Water Level / Tank Alarms": "Water Level Controllers",
  // Boards & parts
  "Development Boards": "Arduino",
  "Arduino Boards": "Arduino",
  Kits: "Arduino",
  "Raspberry Pi Boards": "Raspberry Pi",
  "Raspberry Pi Accessories": "Raspberry Pi",
  DIY: "Power Module",
  Prototyping: "Components",
  Relays: "Components",
  Displays: "Components",
  "Components - ICs": "Components",
  "Components - PCBs": "Components",
  "Components - Inverter Boards": "Components",
  // Industrial & tools
  "Industrial Controls": "Industrial Automation",
  "Power Adapters": "DC Power Supplies",
  "Energy Meters": "Multimeters",
  "Tool Kits": "Tool Kits",
  Timers: "Electrical Parts",
  "Voltage Protectors": "Electrical Parts",
  "Light Sensors / Switches": "Electrical Parts",
};

/** Hobby / Arduino sensor parts (bare modules and transmitters). */
const SENSOR_MODULE_RE =
  /\b(arduino|module|hc-sr\d+|dht\d+|mq-?\d+|ds18b20|sht\d*|rs485|modbus|capacitive|piezo\w*|seeed)\b/i;
/** Sensors that work with an app or hub. */
const SMART_SENSOR_RE = /\b(tuya|zigbee|aqara|wi-?fi|smart|sonoff|matter|eve|ewelink)\b/i;
/** Ready-to-use alarms and monitors (no app needed). */
const STANDALONE_ALARM_RE = /\b(alarm|detector|monitor|siren)\b/i;

/**
 * Last resort for category names nobody mapped yet (new imports): match words in the category
 * name. Order matters — the first match wins.
 */
const CATEGORY_KEYWORDS: [RegExp, string][] = [
  [/doorbell/i, "Smart Video Doorbells"],
  [/\b(nvr|dvr|recorder)\b/i, "NVR / DVR Recorders"],
  [/\b(cctv|ip camera|bullet|dome)\b/i, "CCTV Cameras"],
  [/camera|cam\b/i, "Smart Security Cameras"],
  [/\block/i, "Smart Door Locks"],
  [/curtain|blind|shutter|roller/i, "Smart Curtain Systems"],
  [/thermostat/i, "Smart Thermostats"],
  [/breaker|mcb|rcbo/i, "Smart Circuit Breakers"],
  [/socket|plug|outlet/i, "Smart Sockets & Plugs"],
  [/gateway|hub|dongle|bridge|repeater/i, "Gateways"],
  [/light|bulb|lamp|led strip|rgb/i, "Smart Lighting"],
  [/sensor|detector|alarm|siren/i, "Tuya Smart Sensors"],
  [/raspberry/i, "Raspberry Pi"],
  [/arduino/i, "Arduino"],
  [/esp32|esp8266|mcu|microcontroller/i, "ESP32 / MCU Boards"],
  [/motor/i, "Motors"],
  [/battery|charger|power module/i, "Power Module"],
  [/adapter|power supply|psu|smps/i, "DC Power Supplies"],
  [/meter|tester|multimeter/i, "Multimeters"],
  [/tool|solder|screwdriver/i, "Tool Kits"],
  [/timer|protector|contactor/i, "Electrical Parts"],
  [/\bplc\b|hmi/i, "Programmable Logic Controller (PLC)"],
  [/connector|terminal|header/i, "Connectors"],
  [
    /component|resistor|capacitor|relay|display|lcd|oled|\bic\b|pcb|breadboard|prototyp/i,
    "Components",
  ],
  [/printer|filament/i, "3D Printer"],
  [/switch/i, "Smart Switches"],
];

const MENU_CATEGORIES = new Set([
  ...CATALOG_GROUPS.flatMap((g) => g.children),
  ...STORE_NAV.flatMap((g) => g.children),
]);

/** The menu category a product should be listed under. */
export function normalizeProductCategory(category: string, title = ""): string {
  const raw = (category || "").trim();
  if (MENU_CATEGORIES.has(raw)) return raw;
  let fixed = CATEGORY_FIXES[raw];
  if (!fixed) {
    fixed = CATEGORY_KEYWORDS.find(([re]) => re.test(raw))?.[1] ?? raw;
  }
  // Sensors: hobby modules vs. smart-home sensors, decided by the product name.
  if (fixed === "Tuya Smart Sensors" || fixed === "Sensor Modules") {
    if (SMART_SENSOR_RE.test(title)) return "Tuya Smart Sensors";
    if (SENSOR_MODULE_RE.test(title)) return "Sensor Modules";
    if (STANDALONE_ALARM_RE.test(title)) return "Tuya Smart Sensors";
    if (/\bprobe\b/i.test(title)) return "Sensor Modules";
  }
  return fixed;
}

const SHOP_CATEGORIES = new Set(STORE_NAV.flatMap((g) => g.children));

/** Infrared remote / blaster used to switch ACs and TVs. */
const IR_REMOTE_RE = /\b(ir|infrared)\b.*\b(remote|blaster|control(ler)?)\b|\buniversal remote\b/i;

/**
 * Smart sensors split by product name. Order matters — the first match wins; `null` = not one of
 * the shop categories (alarm kits, sirens, soil / rain / air-quality monitors, …).
 */
const SENSOR_SHOP_RULES: [RegExp, string | null][] = [
  [
    /\b(soil|rain|sprinkler|sos)\b|air quality|pm ?2\.?5|photocell|\bbeam\b|door ?bell|siren alarm|smart siren|alarm kit|power meter|gsm/i,
    null,
  ],
  [/\bgas\b|carbon monoxide|\bco (alarm|detector)\b|\blpg\b/i, "Gas Detectors"],
  [/\bleak|\bflood|water sensor/i, "Water Leak Sensors"],
  [/water level|tank level|ultrasonic water/i, "Water Level Controllers"],
  [/\bsmoke\b/i, "Smoke Detectors"],
  [/vibration|\bshock\b/i, "Vibration Sensors"],
  [/mm ?wave|presence|radar/i, "Human Presence Sensors"],
  [/\bpir\b|\bmotion\b/i, "PIR Motion Sensors"],
  [/\bdoor\b|\bwindow\b|contact sensor/i, "Door Sensors"],
  [/temperature|humidity|thermometer|hygrometer/i, "Temperature & Humidity Sensors"],
  [/repeater/i, "Gateways"],
];

/**
 * The shop category a product is listed under, or `null` when it is not in the owner's shop
 * categories (then it is hidden from the site but stays in admin).
 */
export function shopCategoryOf(category: string, title = ""): string | null {
  const base = normalizeProductCategory(category, title);
  switch (base) {
    case "Gateways":
      return IR_REMOTE_RE.test(title) ? "IR Remote (AC Control)" : "Gateways";
    case "Tuya Smart Sensors":
      if (IR_REMOTE_RE.test(title)) return "IR Remote (AC Control)";
      return SENSOR_SHOP_RULES.find(([re]) => re.test(title))?.[1] ?? null;
    case "Smart Sockets & Plugs":
      return /\bplugs?\b|power strip/i.test(title) ? "Smart Plugs" : null;
    default:
      return SHOP_CATEGORIES.has(base) ? base : null;
  }
}
