/**
 * High-quality storefront photos for TYSH SKUs whose storage packshots are small PDF crops.
 * Sources: Unsplash (free to use). Prefer per-SKU override, then title heuristics, then category.
 */

export const TYSH_PHOTO_BY_SKU: Record<string, string> = {
  "0111A":
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800&auto=format&fit=crop&q=80",
  "0117A":
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800&auto=format&fit=crop&q=80",
  C301: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80",
  AW03: "https://images.unsplash.com/photo-1600585154340-0e895417fc0c?w=800&auto=format&fit=crop&q=80",
  AK01: "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
};

const BY_CATEGORY: Record<string, string> = {
  "Smart Door Locks":
    "https://images.unsplash.com/photo-1558002038-1055907df827?w=800&auto=format&fit=crop&q=80",
  "Smart Control Panels":
    "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80",
  "Smart Switches":
    "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800&auto=format&fit=crop&q=80",
  "Smart Sockets & Plugs":
    "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80",
  "Smart Curtain Systems":
    "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&auto=format&fit=crop&q=80",
  "Smart Thermostats":
    "https://images.unsplash.com/photo-1558002038-1055907df827?w=800&auto=format&fit=crop&q=80",
  "Smart Circuit Breakers":
    "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80",
  Gateways:
    "https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&auto=format&fit=crop&q=80",
  "Tuya Smart Sensors":
    "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
  "Smart Security Cameras":
    "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
  "Smart Video Doorbells":
    "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80",
  "Mounting Hardware":
    "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800&auto=format&fit=crop&q=80",
  Battery:
    "https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=800&auto=format&fit=crop&q=80",
  "Smart Home Automation":
    "https://images.unsplash.com/photo-1558002038-1055907df827?w=800&auto=format&fit=crop&q=80",
};

const TITLE_RULES: Array<{ test: RegExp; url: string }> = [
  {
    test: /doorbell|video door|intercom/i,
    url: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /garage/i,
    url: "https://images.unsplash.com/photo-1600585154340-0e895417fc0c?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /alarm|siren|kit/i,
    url: "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /switch|dimmer|gang|button|module|scene/i,
    url: "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /camera|nvr|recorder|doorbell/i,
    url: "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /lock|deadbolt|padlock/i,
    url: "https://images.unsplash.com/photo-1558002038-1055907df827?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /socket|plug|power strip/i,
    url: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /curtain|motor|track/i,
    url: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&auto=format&fit=crop&q=80",
  },
  {
    test: /sensor|pir|leak|smoke|contact/i,
    url: "https://images.unsplash.com/photo-1557597774-9d273bdfea9d?w=800&auto=format&fit=crop&q=80",
  },
];

export function tyshOnlineStockPhotoUrl(input: {
  sku?: string | null;
  title?: string | null;
  category?: string | null;
}): string | null {
  const sku = input.sku?.trim().toUpperCase();
  if (sku && TYSH_PHOTO_BY_SKU[sku]) return TYSH_PHOTO_BY_SKU[sku]!;

  const title = input.title ?? "";
  for (const rule of TITLE_RULES) {
    if (rule.test.test(title)) return rule.url;
  }

  const cat = input.category?.trim();
  if (cat && BY_CATEGORY[cat]) return BY_CATEGORY[cat]!;

  return BY_CATEGORY["Smart Home Automation"] ?? null;
}
