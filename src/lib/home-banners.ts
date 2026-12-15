import { parseJsonSetting } from "@/lib/checkout-totals";
import { parseHideText } from "@/lib/home-rotators";
import { sanitizeImageUrl } from "@/lib/sanitize-settings";

export const HOME_HERO_SLIDES_KEY = "home_hero_slides";

export type HomeHeroSlide = {
  badge: string;
  title: string;
  heading: string;
  desc: string;
  image_url: string;
  button_text: string;
  link: string;
  hide_text: boolean;
};

export const DEFAULT_HERO_SLIDES: HomeHeroSlide[] = [
  {
    badge: "Smart Life / Tuya",
    title: "SMARTZONE",
    heading: "Smart Home Made Simple",
    desc: "Sensors, switches, door locks and cameras that work together in one app — delivered all over Pakistan with setup help.",
    image_url: "/banners/smart-life-lineup.webp",
    button_text: "SHOP NOW",
    link: "/products",
    hide_text: false,
  },
  {
    badge: "Smart Door Locks",
    title: "KEYLESS ENTRY",
    heading: "Fingerprint, PIN & App Door Locks",
    desc: "Open your door with fingerprint, code, card or phone. Installation help available.",
    image_url: "/banners/lineup-locks.webp",
    button_text: "SHOP DOOR LOCKS",
    link: "/products?category=Smart%20Door%20Locks",
    hide_text: false,
  },
  {
    badge: "Smart Sensors",
    title: "SAFETY & SECURITY",
    heading: "Door, Motion, Smoke & Gas Sensors",
    desc: "Get an alert on your phone the moment a door opens, smoke rises or gas leaks.",
    image_url: "/banners/lineup-safety.webp",
    button_text: "SHOP SENSORS",
    link: "/products?category=Smart%20Sensors",
    hide_text: false,
  },
  {
    badge: "Zigbee / WiFi",
    title: "GATEWAYS & SWITCHES",
    heading: "One Gateway. Every Device Connected.",
    desc: "Zigbee and WiFi gateways, smart switches and plugs — control your whole home from one app.",
    image_url: "/banners/lineup-zigbee.webp",
    button_text: "SHOP GATEWAYS",
    link: "/products?category=Gateways",
    hide_text: false,
  },
];

/**
 * Headings of the old industrial banners (before the shop moved to smart home only, 2026-12).
 * If the saved slides are still exactly these, the new smart-home slides are shown instead.
 */
const LEGACY_HERO_HEADINGS = [
  "We Are Best IT Services Provider For Your Business",
  "Advanced PLCs, Instrumentation & Smart Systems",
  "Inverter Drives, Relays & Engineering Hardware",
];

function isLegacyHeroSet(slides: HomeHeroSlide[]): boolean {
  return slides.length > 0 && slides.every((slide) => LEGACY_HERO_HEADINGS.includes(slide.heading));
}
export function emptyHeroSlide(): HomeHeroSlide {
  return {
    badge: "Featured",
    title: "SMARTZONE",
    heading: "New homepage banner",
    desc: "Add a photo and copy. This slide appears on smartzone.pk after you save.",
    image_url: "",
    button_text: "SHOP NOW",
    link: "/products",
    hide_text: false,
  };
}

export function defaultHeroSlides(): HomeHeroSlide[] {
  return DEFAULT_HERO_SLIDES.map((slide) => ({ ...slide }));
}

function unwrapSettingString(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try {
        const parsed = JSON.parse(trimmed);
        return typeof parsed === "string" ? parsed : trimmed.slice(1, -1);
      } catch {
        return trimmed.replace(/^"+|"+$/g, "");
      }
    }
    return trimmed;
  }
  return String(value).replace(/^"+|"+$/g, "");
}

function normalizeSlide(raw: Partial<HomeHeroSlide> | null | undefined): HomeHeroSlide | null {
  if (!raw || typeof raw !== "object") return null;
  const heading = String(raw.heading ?? "").trim();
  const title = String(raw.title ?? "").trim();
  const image_url = sanitizeImageUrl(String(raw.image_url ?? "").trim());
  if (!heading && !title && !image_url) return null;
  return {
    badge: String(raw.badge ?? "").trim() || "SmartZone",
    title: title || "SMARTZONE",
    heading: heading || title || "SmartZone",
    desc: String(raw.desc ?? "").trim(),
    image_url,
    button_text: String(raw.button_text ?? "").trim() || "SHOP NOW",
    link: String(raw.link ?? "").trim() || "/products",
    hide_text: parseHideText(raw.hide_text),
  };
}

/** `null` = never saved. `[]` = admin deleted every slide. */
export function parseHeroSlides(value: unknown): HomeHeroSlide[] | null {
  if (value == null || value === "") return null;
  const once = parseJsonSetting<unknown>(value, null);
  if (once == null) return null;
  const twice = typeof once === "string" ? parseJsonSetting<unknown>(once, null) : once;
  if (!Array.isArray(twice)) return null;
  return twice
    .map((item) => normalizeSlide(item as Partial<HomeHeroSlide>))
    .filter(Boolean) as HomeHeroSlide[];
}

export function resolveHeroSlides(settings?: Record<string, unknown> | null): HomeHeroSlide[] {
  const saved = parseHeroSlides(settings?.home_hero_slides);
  if (saved) return isLegacyHeroSet(saved) ? defaultHeroSlides() : saved;
  const legacyImage = sanitizeImageUrl(unwrapSettingString(settings?.hero_banner));
  if (legacyImage) {
    const seeded = defaultHeroSlides();
    seeded[0] = { ...seeded[0], image_url: legacyImage };
    return seeded;
  }
  return defaultHeroSlides();
}
