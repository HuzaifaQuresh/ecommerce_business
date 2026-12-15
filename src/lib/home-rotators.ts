import { parseJsonSetting } from "@/lib/checkout-totals";

export const HOME_PROMO_BANNERS_KEY = "home_promo_banners";
export const HOME_SOLUTIONS_KEY = "home_solutions";

export function parseHideText(raw: unknown): boolean {
  return raw === true || raw === "true" || raw === 1 || raw === "1";
}

export type PromoSlide = {
  image_url: string;
  title: string;
  link: string;
  button_text: string;
  hide_text: boolean;
};

export type PromoPairConfig = {
  delay_sec: number;
  left: PromoSlide[];
  right: PromoSlide[];
};

export type HomeSolutionItem = {
  badge: string;
  title: string;
  desc: string;
  image_url: string;
  button_text: string;
  link: string;
  hide_text: boolean;
};

export type HomeSolutionsConfig = {
  delay_sec: number;
  items: HomeSolutionItem[];
};

export function clampDelaySec(value: unknown, fallback = 4): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(20, Math.max(2, Math.round(n)));
}

export function emptyPromoSlide(): PromoSlide {
  return {
    image_url: "",
    title: "SmartZone offer",
    link: "/products",
    button_text: "SHOP NOW",
    hide_text: false,
  };
}

export function emptyHomeSolution(): HomeSolutionItem {
  return {
    badge: "Solution",
    title: "New SmartZone solution",
    desc: "Describe the deployment package. Add a photo — this card rotates on the homepage.",
    image_url: "",
    button_text: "GET A QUOTE",
    link: "/iot-solutions",
    hide_text: false,
  };
}

export const DEFAULT_PROMO_PAIR: PromoPairConfig = {
  delay_sec: 4,
  left: [
    {
      title: "Smart Plugs & Circuit Breakers",
      link: "/products?category=Smart%20Plugs",
      button_text: "SHOP NOW",
      hide_text: false,
      image_url: "/banners/lineup-power.webp",
    },
    {
      title: "Smart Switches",
      link: "/products?category=Smart%20Switches",
      button_text: "SHOP NOW",
      hide_text: false,
      image_url: "/banners/lineup-home.webp",
    },
  ],
  right: [
    {
      title: "WiFi Smart Cameras",
      link: "/products?category=Smart%20Security%20Cameras",
      button_text: "SHOP NOW",
      hide_text: false,
      image_url: "/banners/lineup-cctv.webp",
    },
    {
      title: "Smart Sensors",
      link: "/products?category=Smart%20Sensors",
      button_text: "SHOP NOW",
      hide_text: false,
      image_url: "/banners/smart-life-right.webp",
    },
  ],
};

/** Titles of the old industrial promo banners — replaced by the defaults above when untouched. */
const LEGACY_PROMO_TITLES = [
  "SmartZone",
  "Smart Home & Tuya Catalog",
  "Enterprise IoT Hardware",
  "CCTV & AI Surveillance",
  "Industrial PLC & Automation",
];
export const DEFAULT_HOME_SOLUTIONS: HomeSolutionsConfig = {
  delay_sec: 5,
  items: [
    {
      badge: "Smart Home",
      title: "Whole-Home Automation",
      desc: "Switches, plugs, sensors, locks and cameras on one Tuya / Zigbee app — for villas and apartments.",
      image_url: "/banners/lineup-home.webp",
      button_text: "PLAN A HOME",
      link: "/iot-solutions",
      hide_text: false,
    },
    {
      badge: "Security",
      title: "Smart Security Packages",
      desc: "WiFi cameras with door, motion and smoke sensors — alerts straight to your phone.",
      image_url: "/banners/lineup-cctv.webp",
      button_text: "SECURITY PACKAGES",
      link: "/iot-solutions",
      hide_text: false,
    },
    {
      badge: "Door Locks",
      title: "Smart Lock Installation",
      desc: "Fingerprint and app door locks supplied and fitted for homes and offices.",
      image_url: "/banners/lineup-locks.webp",
      button_text: "BOOK INSTALLATION",
      link: "/iot-solutions",
      hide_text: false,
    },
    {
      badge: "Access",
      title: "Sliding & Swing Gate Automation",
      desc: "Gate motors, photocells and remotes — for villas, factories and society gates.",
      image_url: "/banners/lineup-gates.webp",
      button_text: "GATE SYSTEMS",
      link: "/iot-solutions",
      hide_text: false,
    },
  ],
};

/** Titles of the old solution cards — replaced by the defaults above when untouched. */
const LEGACY_SOLUTION_TITLES = [
  "Whole-Home Automation",
  "AI Surveillance Packages",
  "Sliding & Swing Gate Automation",
  "PLC, SCADA & Telemetry",
  "Electric Fence & Perimeter",
];
function parseUnknown(value: unknown): unknown {
  if (value == null || value === "") return null;
  const once = parseJsonSetting<unknown>(value, null);
  if (once == null) return null;
  return typeof once === "string" ? parseJsonSetting<unknown>(once, null) : once;
}

function normalizePromoSlide(raw: Partial<PromoSlide> | null | undefined): PromoSlide | null {
  if (!raw || typeof raw !== "object") return null;
  const image_url = String(raw.image_url ?? "").trim();
  const title = String(raw.title ?? "").trim();
  if (!image_url && !title) return null;
  return {
    image_url,
    title: title || "SmartZone",
    link: String(raw.link ?? "").trim() || "/products",
    button_text: String(raw.button_text ?? "").trim() || "SHOP NOW",
    hide_text: parseHideText(raw.hide_text),
  };
}

function normalizeSolution(
  raw: Partial<HomeSolutionItem> | null | undefined,
): HomeSolutionItem | null {
  if (!raw || typeof raw !== "object") return null;
  const title = String(raw.title ?? "").trim();
  const image_url = String(raw.image_url ?? "").trim();
  if (!title && !image_url) return null;
  return {
    badge: String(raw.badge ?? "").trim() || "Solution",
    title: title || "SmartZone Solution",
    desc: String(raw.desc ?? "").trim(),
    image_url,
    button_text: String(raw.button_text ?? "").trim() || "LEARN MORE",
    link: String(raw.link ?? "").trim() || "/iot-solutions",
    hide_text: parseHideText(raw.hide_text),
  };
}

export function defaultPromoPair(): PromoPairConfig {
  return {
    delay_sec: DEFAULT_PROMO_PAIR.delay_sec,
    left: DEFAULT_PROMO_PAIR.left.map((s) => ({ ...s })),
    right: DEFAULT_PROMO_PAIR.right.map((s) => ({ ...s })),
  };
}

export function defaultHomeSolutions(): HomeSolutionsConfig {
  return {
    delay_sec: DEFAULT_HOME_SOLUTIONS.delay_sec,
    items: DEFAULT_HOME_SOLUTIONS.items.map((s) => ({ ...s })),
  };
}

export function resolvePromoPair(settings?: Record<string, unknown> | null): PromoPairConfig {
  const raw = parseUnknown(settings?.home_promo_banners);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaultPromoPair();
  const obj = raw as Partial<PromoPairConfig>;
  const left = Array.isArray(obj.left)
    ? (obj.left.map((s) => normalizePromoSlide(s)).filter(Boolean) as PromoSlide[])
    : [];
  const right = Array.isArray(obj.right)
    ? (obj.right.map((s) => normalizePromoSlide(s)).filter(Boolean) as PromoSlide[])
    : [];
  if (!left.length && !right.length) return defaultPromoPair();
  if ([...left, ...right].every((slide) => LEGACY_PROMO_TITLES.includes(slide.title))) {
    return defaultPromoPair();
  }
  return {
    delay_sec: clampDelaySec(obj.delay_sec, 4),
    left,
    right,
  };
}

export function resolveHomeSolutions(
  settings?: Record<string, unknown> | null,
): HomeSolutionsConfig {
  const raw = parseUnknown(settings?.home_solutions);
  if (!raw || typeof raw !== "object") return defaultHomeSolutions();
  if (Array.isArray(raw)) {
    const items = raw
      .map((s) => normalizeSolution(s as Partial<HomeSolutionItem>))
      .filter(Boolean) as HomeSolutionItem[];
    return { delay_sec: 5, items: items.length ? items : defaultHomeSolutions().items };
  }
  const obj = raw as Partial<HomeSolutionsConfig>;
  const items = Array.isArray(obj.items)
    ? (obj.items.map((s) => normalizeSolution(s)).filter(Boolean) as HomeSolutionItem[])
    : [];
  if (!items.length) return defaultHomeSolutions();
  // Old industrial cards (incl. PLC / SCADA) still unedited → show the smart-home set.
  if (
    items.some((item) => item.title === "PLC, SCADA & Telemetry") &&
    items.every((item) => LEGACY_SOLUTION_TITLES.includes(item.title))
  ) {
    return defaultHomeSolutions();
  }
  return { delay_sec: clampDelaySec(obj.delay_sec, 5), items };
}
