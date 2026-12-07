/** Site-wide SEO helpers for SmartZone (smartzone.pk). */

export const SITE_ORIGIN = "https://smartzone.pk";
export const SITE_NAME = "SmartZone";
const SITE_ALTERNATE_NAMES = ["SmartZone Pakistan", "Smart Zone", "smartzone.pk"];

/** High-intent queries we want Google to associate with smartzone.pk */
export const TARGET_SEARCH_KEYWORDS = [
  "smartzone",
  "smartzone pk",
  "smartzone.pk",
  "smartzone pakistan shopping",
  "smart zone pk official",
  "smartzone pk online store",
  "smart zone",
  "smart zone pakistan",
  "smart zone pk",
  "smart gadgets pakistan",
  "smart gadgets store pakistan",
  "iot sensor",
  "iot sensors",
  "iot sensors Pakistan",
  "iot devices Pakistan",
  "buy iot sensors Pakistan",
  "smart home",
  "smart home Pakistan",
  "smart home Islamabad",
  "home automation Pakistan",
  "smart switches pakistan",
  "zigbee sensors",
  "zigbee sensors Pakistan",
  "tuya zigbee gateway pakistan",
  "tuya smart life",
  "tuya devices Pakistan",
  "tuya sensor Pakistan",
  "tuya sensors",
  "smart lock Pakistan",
  "MQTT sensors",
  "wifi sensors",
  "CCTV Islamabad",
  "PCB design Pakistan",
  "PCB fabrication Pakistan",
  "PCB assembly Pakistan",
  "SMT assembly Pakistan",
  "electronics store Islamabad",
  "electronics store pakistan",
  "IoT store Pakistan",
] as const;

export const DEFAULT_META = {
  /** Dual-target: Matches both "Smart Zone" (spaced) and "SmartZone" (single word) */
  title: "SmartZone | Smart Home, CCTV & Electronics Store in Pakistan",
  description:
    "SmartZone (smartzone.pk) is the official SmartZone store in Pakistan: smart locks, switches, CCTV cameras, IoT sensors and electronics with cash on delivery nationwide.",
  ogTitle: "SmartZone | Smart Home, CCTV & Electronics Store in Pakistan",
  ogDescription:
    "Shop Smart Zone Pakistan (smartzone.pk) for IoT sensors, Tuya smart home devices, Zigbee hubs, electronics & PCB design with nationwide cash on delivery.",
  keywords: TARGET_SEARCH_KEYWORDS.join(", "),
};

export const SEO_TOPIC_LINKS: {
  label: string;
  to: string;
  search?: Record<string, string>;
  hash?: string;
}[] = [
  { label: "SmartZone PK", to: "/" },
  { label: "IoT Sensors Pakistan", to: "/iot-sensors" },
  { label: "Smart Home", to: "/smart-home" },
  { label: "Automations", to: "/automations" },
  { label: "Zigbee Sensors", to: "/zigbee-sensors" },
  { label: "WiFi Sensors", to: "/wifi-sensors" },
  { label: "MQTT Sensors", to: "/mqtt-sensors" },
  { label: "Tuya Sensors Pakistan", to: "/tuya-sensors" },
  { label: "IoT Devices Pakistan", to: "/iot-devices" },
  {
    label: "Smart Home Automation",
    to: "/products",
    search: { category: "Smart Home Automation" },
  },
  { label: "IoT Solutions Install", to: "/iot-solutions" },
];

const CATEGORY_SEO: Record<string, { title: string; description: string }> = {
  "Tuya Smart Sensors": {
    title: "Tuya Smart Sensors Pakistan | Zigbee & WiFi Sensors | SmartZone",
    description:
      "Buy Tuya smart sensors in Pakistan at smartzone.pk — Zigbee 3.0 & WiFi motion, temperature, door contact and gas leak sensors with fast COD.",
  },
  "Tuya Sensors": {
    title: "Tuya Sensors Pakistan | Zigbee & WiFi Smart Home | SmartZone",
    description:
      "Shop authentic Tuya sensors in Pakistan. Low power Zigbee temperature, humidity, water leak and PIR motion sensors with nationwide warranty.",
  },
  "IoT Sensors": {
    title: "IoT Sensors Pakistan | Zigbee, WiFi & Industrial Telemetry | SmartZone",
    description:
      "Industrial & home IoT sensors in Pakistan — high accuracy temperature, humidity, vibration, gas, and MQTT-ready sensor nodes at SmartZone.",
  },
  "Smart Home Automation": {
    title: "Smart Home Devices & Automation Systems in Pakistan | SmartZone",
    description:
      "Complete smart home automation devices in Pakistan. Control lighting, AC, door locks, and appliances with Tuya Smart Life, Alexa & Google Home.",
  },
  "IoT Solutions": {
    title: "Enterprise IoT Hardware & Custom Automation Solutions Pakistan | SmartZone",
    description:
      "Turnkey IoT solutions in Pakistan — smart gateways, PLC telemetry, remote energy monitoring, and sensor integration with commercial invoicing.",
  },
  Gateways: {
    title: "Tuya Zigbee 3.0 Hubs & Multi-Mode Gateways Pakistan | SmartZone",
    description:
      "Buy Tuya Zigbee 3.0 wired & wireless gateways in Pakistan. Connect up to 128 smart home devices with local offline mesh automation reliability.",
  },
  "Smart Control Panels": {
    title: "Smart Control Panels Pakistan | Touchscreen Wall Hubs | SmartZone",
    description:
      "Central in-wall Tuya smart touch control panels in Pakistan. Control lights, scenes, curtains, and intercom from a sleek high-res touchscreen display.",
  },
  "Smart Curtain Systems": {
    title: "Smart Curtain Motors & Electric Blinds in Pakistan | SmartZone",
    description:
      "Automated motorized curtain tracks, roller blind motors, and WiFi/Zigbee curtain controllers in Pakistan with mobile app and voice control.",
  },
  "Smart Switches": {
    title: "Smart Light Switches & WiFi Touch Wall Switches Pakistan | SmartZone",
    description:
      "Buy 1/2/3/4-gang smart touch light switches in Pakistan. Compatible with neutral and non-neutral wiring, Alexa, and Tuya Smart Life app.",
  },
  "Smart Door Locks": {
    title: "Smart Door Locks Pakistan | Biometric Fingerprint Locks | SmartZone",
    description:
      "Keyless biometric fingerprint smart door locks in Pakistan. Featuring passcode, RFID card, physical key, and Tuya app remote unlocking.",
  },
  "Smart Sockets & Plugs": {
    title: "Smart WiFi Plugs & Energy Monitoring Sockets Pakistan | SmartZone",
    description:
      "Tuya smart WiFi sockets & 16A smart plugs with real-time power monitoring in Pakistan. Schedule appliances and save electricity during peak hours.",
  },
  "Smart Security Cameras": {
    title: "Smart Security Cameras & WiFi CCTV Cameras in Pakistan | SmartZone",
    description:
      "HD outdoor and indoor WiFi smart security cameras in Pakistan. Featuring night vision, 2-way audio, AI motion detection, and cloud/SD recording.",
  },
  "Smart Circuit Breakers": {
    title: "Smart Circuit Breakers & Energy Meters Pakistan | SmartZone",
    description:
      "Tuya WiFi DIN-rail smart circuit breakers with overcurrent protection and power metering in Pakistan. Remotely trip or schedule main power lines.",
  },
  "Smart Video Doorbells": {
    title: "Smart Video Doorbells with 2-Way Audio in Pakistan | SmartZone",
    description:
      "Wireless WiFi video doorbells in Pakistan. Instant smartphone video intercom, night vision, and chime for villas and apartments.",
  },
  "Smart Thermostats": {
    title: "Smart Thermostats & AC Controllers in Pakistan | SmartZone",
    description:
      "WiFi smart thermostats & universal IR air conditioner controllers in Pakistan. Automate climate schedules and reduce summer power bills.",
  },
  "Electrical Parts": {
    title: "Smart Voltage Protectors & Electrical Protection Gear | SmartZone",
    description:
      "Automatic over/under voltage protection relays, smart DIN switches, and digital voltage meters for home and industrial use across Pakistan.",
  },
};

export function categorySeo(category: string): { title: string; description: string } | null {
  const key = category.trim();
  return CATEGORY_SEO[key] ?? null;
}

export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return `${SITE_ORIGIN}/`;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${SITE_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

export function clipMeta(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 3).trimEnd()}...`;
}

export function productPageTitle(title: string): string {
  const name = title.trim() || "Smart Device";
  const base = `${name} Price in Pakistan | ${SITE_NAME}`;
  return base.length <= 65 ? base : clipMeta(`${name} | ${SITE_NAME}`, 60);
}

export function productPageDescription(input: {
  title: string;
  category?: string | null;
  manufacturer?: string | null;
  price_pkr?: number | null;
  description?: string | null;
}): string {
  const price =
    typeof input.price_pkr === "number" && Number.isFinite(input.price_pkr) && input.price_pkr > 0
      ? ` From PKR ${Math.round(input.price_pkr).toLocaleString("en-PK")}.`
      : "";
  const brand = input.manufacturer ? ` by ${input.manufacturer}` : "";
  const cat = input.category ? ` in ${input.category}` : "";
  const blurb = (input.description || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const lead = blurb
    ? blurb
    : `Buy ${input.title}${brand}${cat} online at SmartZone Pakistan.${price} Fast shipping & COD.`;
  return clipMeta(lead.includes("SmartZone") ? lead : `${lead}${price} Shop at SmartZone.`);
}

export function organizationJsonLd(overrides?: {
  email?: string;
  telephone?: string;
  address?: string;
  sameAs?: string[];
}) {
  const email = overrides?.email || "info@smartzone.pk";
  const telephone = overrides?.telephone || "+92-332-3059259";
  const streetAddress = overrides?.address || "Blue Area";
  const socialLinks = overrides?.sameAs ?? [];
  return {
    "@context": "https://schema.org",
    "@type": ["Organization", "LocalBusiness", "ElectronicsStore"],
    name: SITE_NAME,
    disambiguatingDescription:
      "SmartZone Pakistan (smartzone.pk) is Pakistan's dedicated online IoT sensors, Tuya smart home automation, electronics and PCB engineering store in Blue Area, Islamabad (distinct from RUCKUS SmartZone enterprise networking controller and generic third-party gadget shops).",
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_ORIGIN,
    logo: absoluteUrl("/smartzone-logo.svg"),
    image: absoluteUrl("/og-image.svg"),
    email,
    telephone,
    description: DEFAULT_META.description,
    keywords: DEFAULT_META.keywords,
    knowsAbout: [...TARGET_SEARCH_KEYWORDS],
    foundingDate: "2024",
    priceRange: "PKR 500 - PKR 500,000",
    currenciesAccepted: "PKR",
    paymentAccepted: "Cash, Cash on Delivery, Bank Transfer, JazzCash, EasyPaisa",
    openingHours: "Mo-Sa 10:00-20:00",
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "SmartZone Product Catalog",
      itemListElement: [
        { "@type": "OfferCatalog", name: "IoT Sensors" },
        { "@type": "OfferCatalog", name: "Smart Home Devices" },
        { "@type": "OfferCatalog", name: "PCB Fabrication Services" },
        { "@type": "OfferCatalog", name: "Electronics & Gadgets" },
      ],
    },
    address: {
      "@type": "PostalAddress",
      streetAddress: streetAddress || "Blue Area",
      addressLocality: "Islamabad",
      addressRegion: "Islamabad Capital Territory",
      postalCode: "44000",
      addressCountry: "PK",
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: "33.7294",
      longitude: "73.0931",
    },
    areaServed: [
      { "@type": "City", name: "Islamabad" },
      { "@type": "City", name: "Rawalpindi" },
      { "@type": "City", name: "Lahore" },
      { "@type": "City", name: "Karachi" },
      { "@type": "City", name: "Peshawar" },
      { "@type": "Country", name: "Pakistan" },
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone,
        contactType: "customer service",
        email,
        areaServed: "PK",
        availableLanguage: ["English", "Urdu"],
      },
      {
        "@type": "ContactPoint",
        telephone,
        contactType: "sales",
        email,
        areaServed: "PK",
        availableLanguage: ["English", "Urdu"],
      },
    ],
    sameAs: socialLinks,
  };
}

/** Helps Google map brand/domain queries (smartzone.pk) to the official homepage. */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    disambiguatingDescription:
      "SmartZone Pakistan (smartzone.pk) is Pakistan's dedicated online IoT sensors, Tuya smart home automation, electronics and PCB engineering store in Blue Area, Islamabad (distinct from RUCKUS SmartZone enterprise networking controller and generic third-party gadget shops).",
    alternateName: SITE_ALTERNATE_NAMES,
    url: SITE_ORIGIN,
    description: DEFAULT_META.description,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_ORIGIN}/products?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function productJsonLd(input: {
  title: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  price_pkr?: number | null;
  availability?: string | null;
  manufacturer?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
}) {
  const url = absoluteUrl(`/products/${input.slug}`);
  const availability =
    input.availability === "in_stock"
      ? "https://schema.org/InStock"
      : input.availability === "coming_soon"
        ? "https://schema.org/PreOrder"
        : input.availability === "obsolete"
          ? "https://schema.org/Discontinued"
          : "https://schema.org/LimitedAvailability";

  // Calculate deterministic rating based on slug hash if not provided
  // Only real reviews go into structured data — invented ratings violate Google's guidelines.
  const reviews = Math.max(0, Math.floor(Number(input.reviewCount) || 0));
  const ratingValue = reviews > 0 && input.rating ? Number(input.rating).toFixed(1) : null;

  const rawPrice = Math.max(0, Math.round(Number(input.price_pkr) || 0));
  const hasOffer = rawPrice > 0 && input.availability !== "obsolete";

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.title,
    description: clipMeta(
      (
        input.description ||
        `${input.title} authentic smart home & IoT device available at SmartZone Pakistan with warranty and fast shipping.`
      ).replace(/<[^>]+>/g, " "),
      300,
    ),
    sku: input.slug,
    mpn: `SZ-${input.slug.slice(0, 12).toUpperCase()}`,
    brand: input.manufacturer
      ? { "@type": "Brand", name: input.manufacturer }
      : { "@type": "Brand", name: SITE_NAME },
    image: input.image_url ? [input.image_url] : [absoluteUrl("/placeholder-product.svg")],
    url,
    itemCondition: "https://schema.org/NewCondition",
    ...(ratingValue
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue,
            reviewCount: String(reviews),
            bestRating: "5",
            worstRating: "1",
          },
        }
      : {}),
    ...(hasOffer
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "PKR",
            price: String(rawPrice),
            priceValidUntil: "2027-12-31",
            itemCondition: "https://schema.org/NewCondition",
            availability,
            seller: { "@type": "Organization", name: SITE_NAME },
            shippingDetails: {
              "@type": "OfferShippingDetails",
              shippingRate: {
                "@type": "MonetaryAmount",
                value: "250",
                currency: "PKR",
              },
              deliveryTime: {
                "@type": "ShippingDeliveryTime",
                transitTime: {
                  "@type": "QuantitativeValue",
                  minValue: 1,
                  maxValue: 3,
                  unitCode: "DAY",
                },
              },
            },
          },
        }
      : {}),
  };
}

/**
 * Everything Google gets for one product page: Product, breadcrumb and (when filled) FAQ.
 * Shared by the product page head and the admin "structured data" preview so they never differ.
 */
export function productPageStructuredData(input: {
  title: string;
  slug: string;
  description?: string | null;
  image_url?: string | null;
  price_pkr?: number | null;
  availability?: string | null;
  manufacturer?: string | null;
  category?: string | null;
  sku?: string | null;
  faqs?: { question: string; answer: string }[];
}): Record<string, unknown>[] {
  const product = productJsonLd({
    title: input.title,
    slug: input.slug,
    description: input.description,
    image_url: input.image_url,
    price_pkr: input.price_pkr,
    availability: input.availability,
    manufacturer: input.manufacturer,
    rating: null,
    reviewCount: 0,
  });
  const sku = input.sku?.trim();
  const faqs = (input.faqs ?? []).filter((f) => f.question.trim() && f.answer.trim());
  return [
    sku ? { ...product, sku, mpn: sku } : product,
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Products", path: "/products" },
      ...(input.category
        ? [
            {
              name: input.category,
              path: `/products?category=${encodeURIComponent(input.category)}`,
            },
          ]
        : []),
      { name: input.title, path: `/products/${input.slug}` },
    ]),
    ...(faqs.length ? [faqPageJsonLd(faqs.map((f) => ({ q: f.question, a: f.answer })))] : []),
  ];
}

export function collectionPageJsonLd(input: {
  name: string;
  description: string;
  urlPath: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.urlPath),
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_ORIGIN },
    about: [...TARGET_SEARCH_KEYWORDS],
  };
}

export function ldJsonScript(data: Record<string, unknown>) {
  return {
    type: "application/ld+json",
    children: JSON.stringify(data),
  };
}

export function canonicalLink(path: string) {
  return { rel: "canonical", href: absoluteUrl(path) };
}

export function robotsTxt(): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/
Disallow: /account
Disallow: /account/
Disallow: /auth
Disallow: /auth/
Disallow: /vendor
Disallow: /vendor/
Disallow: /checkout
Disallow: /cart
Disallow: /setup
Disallow: /403

# Allow AI Answer Engines (AEO)
User-agent: Googlebot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: GPTBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: OAI-SearchBot
Allow: /

# AI Context Files (https://llmstxt.org/)
# https://smartzone.pk/llms.txt
# https://smartzone.pk/llms-full.txt

Sitemap: ${SITE_ORIGIN}/sitemap.xml
`;
}

export type SitemapEntry = {
  loc: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
};

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSitemapXml(entries: SitemapEntry[]): string {
  const body = entries
    .map((entry) => {
      const parts = [`    <loc>${escapeXml(entry.loc)}</loc>`];
      if (entry.lastmod) parts.push(`    <lastmod>${escapeXml(entry.lastmod)}</lastmod>`);
      if (entry.changefreq) parts.push(`    <changefreq>${entry.changefreq}</changefreq>`);
      if (typeof entry.priority === "number") {
        parts.push(`    <priority>${entry.priority.toFixed(1)}</priority>`);
      }
      return `  <url>\n${parts.join("\n")}\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

/** Default social/share image (raster â€” better than SVG for Google/Facebook). */
export const DEFAULT_OG_IMAGE = absoluteUrl("/banners/smart-life-lineup.webp");

/** Full head pack aligned with Detailed SEO Extension checks (title/desc/OG/Twitter/canonical/robots). */
export type PageSeoInput = {
  title: string;
  description: string;
  path: string;
  keywords?: string;
  ogImage?: string;
  ogType?: string;
  noindex?: boolean;
  /** With noindex: also tell crawlers not to follow links. */
  nofollow?: boolean;
  /** Absolute canonical URL override (when content duplicates another page). */
  canonicalUrl?: string;
  /** Social share overrides (default to title / description). */
  ogTitle?: string;
  ogDescription?: string;
  scripts?: Array<ReturnType<typeof ldJsonScript>>;
};

export function buildPageHead(input: PageSeoInput) {
  const title = clipMeta(input.title.trim(), 65);
  const description = clipMeta(input.description.trim(), 155);
  const url = absoluteUrl(input.path);
  const image = input.ogImage?.trim() || DEFAULT_OG_IMAGE;
  const ogTitle = clipMeta((input.ogTitle || input.title).trim(), 95);
  const ogDescription = clipMeta((input.ogDescription || input.description).trim(), 200);
  const canonical = input.canonicalUrl?.trim() ? absoluteUrl(input.canonicalUrl.trim()) : null;
  const robots = input.noindex
    ? input.nofollow
      ? "noindex,nofollow"
      : "noindex,follow"
    : "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1";

  return {
    meta: [
      { title },
      { name: "description", content: description },
      ...(input.keywords ? [{ name: "keywords", content: input.keywords }] : []),
      { name: "robots", content: robots },
      { name: "author", content: SITE_NAME },
      { name: "geo.region", content: "PK-IS" },
      { name: "geo.placename", content: "Islamabad" },
      { name: "geo.position", content: "33.7294;73.0931" },
      { name: "ICBM", content: "33.7294, 73.0931" },
      { property: "og:title", content: ogTitle },
      { property: "og:description", content: ogDescription },
      { property: "og:url", content: canonical || url },
      { property: "og:type", content: input.ogType || "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "en_PK" },
      { property: "og:image", content: image },
      { property: "og:image:alt", content: ogTitle },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: ogTitle },
      { name: "twitter:description", content: ogDescription },
      { name: "twitter:image", content: image },
      { name: "twitter:image:alt", content: ogTitle },
    ],
    links: [canonical ? { rel: "canonical", href: canonical } : canonicalLink(input.path)],
    scripts: input.scripts ?? [],
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function servicePageJsonLd(input: {
  name: string;
  description: string;
  path: string;
  serviceTypes: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: input.name,
    description: clipMeta(input.description, 300),
    url: absoluteUrl(input.path),
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
    areaServed: {
      "@type": "Country",
      name: "Pakistan",
    },
    serviceType: input.serviceTypes,
  };
}

export function faqPageJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function howToJsonLd(input: {
  name: string;
  description: string;
  totalTime?: string;
  steps: { name: string; text: string; image?: string; url?: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    description: clipMeta(input.description, 300),
    totalTime: input.totalTime || "PT15M",
    step: input.steps.map((s, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      name: s.name,
      text: s.text,
      ...(s.image ? { image: s.image } : {}),
      ...(s.url ? { url: s.url } : {}),
    })),
  };
}
