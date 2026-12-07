export type ProductSeoVisibility = "index_follow" | "noindex_follow" | "noindex_nofollow";

export type ProductFaqItem = {
  question: string;
  answer: string;
};

export type ProductEditorial = {
  card: {
    kicker: string;
    summary: string;
    heading: string;
    quoteButtonText: string;
    /** Small label on the product card, e.g. "New", "Best seller". */
    badge: string;
    /** SKU / model number shown in the spec table and structured data. */
    sku: string;
  };
  content: {
    showTableOfContents: boolean;
    showQuoteForm: boolean;
    faqHeading: string;
    faqIntro: string;
    faqs: ProductFaqItem[];
  };
  seo: {
    title: string;
    description: string;
    focusKeyword: string;
    visibility: ProductSeoVisibility;
    canonicalUrl: string;
    shareTitle: string;
    shareDescription: string;
    shareImageUrl: string;
  };
  media: {
    /** Large image beside / above the title on the product page (featured image is for cards). */
    heroImageUrl: string;
  };
  commerce: {
    /** Imported-to-order items: checkout refuses cash on delivery when this product is in the cart. */
    advancePaymentOnly: boolean;
    /** Lower numbers come first in shop lists (0 = default). */
    sortOrder: number;
    /** More shop categories besides the main `category` column. */
    extraCategories: string[];
  };
};

export const DEFAULT_PRODUCT_EDITORIAL: ProductEditorial = {
  card: {
    kicker: "",
    summary: "",
    heading: "",
    quoteButtonText: "Get a quote",
    badge: "",
    sku: "",
  },
  content: {
    showTableOfContents: false,
    showQuoteForm: false,
    faqHeading: "Frequently asked questions",
    faqIntro: "",
    faqs: [],
  },
  seo: {
    title: "",
    description: "",
    focusKeyword: "",
    visibility: "index_follow",
    canonicalUrl: "",
    shareTitle: "",
    shareDescription: "",
    shareImageUrl: "",
  },
  media: { heroImageUrl: "" },
  commerce: { advancePaymentOnly: false, sortOrder: 0, extraCategories: [] },
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function normalizeProductEditorial(value: unknown): ProductEditorial {
  const raw = record(value);
  const card = record(raw.card);
  const content = record(raw.content);
  const seo = record(raw.seo);
  const media = record(raw.media);
  const commerce = record(raw.commerce);
  const sortOrder = Math.round(Number(commerce.sortOrder));
  const visibility =
    seo.visibility === "noindex_follow" || seo.visibility === "noindex_nofollow"
      ? seo.visibility
      : "index_follow";

  return {
    card: {
      kicker: text(card.kicker),
      summary: text(card.summary),
      heading: text(card.heading),
      quoteButtonText: text(card.quoteButtonText) || "Get a quote",
      badge: text(card.badge),
      sku: text(card.sku),
    },
    content: {
      showTableOfContents: content.showTableOfContents === true,
      showQuoteForm: content.showQuoteForm === true,
      faqHeading: text(content.faqHeading) || "Frequently asked questions",
      faqIntro: text(content.faqIntro),
      faqs: Array.isArray(content.faqs)
        ? content.faqs
            .map((item) => record(item))
            .map((item) => ({ question: text(item.question), answer: text(item.answer) }))
            .filter((item) => item.question.trim() || item.answer.trim())
        : [],
    },
    seo: {
      title: text(seo.title),
      description: text(seo.description),
      focusKeyword: text(seo.focusKeyword),
      visibility,
      canonicalUrl: text(seo.canonicalUrl),
      shareTitle: text(seo.shareTitle),
      shareDescription: text(seo.shareDescription),
      shareImageUrl: text(seo.shareImageUrl),
    },
    media: { heroImageUrl: text(media.heroImageUrl) },
    commerce: {
      advancePaymentOnly: commerce.advancePaymentOnly === true,
      sortOrder: Number.isFinite(sortOrder) ? Math.max(-9999, Math.min(9999, sortOrder)) : 0,
      extraCategories: Array.isArray(commerce.extraCategories)
        ? [
            ...new Set(
              commerce.extraCategories.map((c) => text(c).trim().slice(0, 80)).filter(Boolean),
            ),
          ].slice(0, 12)
        : [],
    },
  };
}

/* ------------------------------------------------------------------ */
/* Publication state                                                   */
/* ------------------------------------------------------------------ */

export type ProductPublishStatus = "draft" | "published" | "scheduled";

export function normalizePublishStatus(value: unknown): ProductPublishStatus {
  return value === "draft" || value === "scheduled" ? value : "published";
}

/** Storefront rule: drafts are hidden; scheduled items appear once publish_at has passed. */
export function isProductPublished(
  row: {
    publish_status?: string | null;
    publish_at?: string | null;
    storefront_visible?: boolean | null;
  },
  now = Date.now(),
): boolean {
  if (row.storefront_visible === false) return false;
  const status = normalizePublishStatus(row.publish_status);
  if (status === "draft") return false;
  if (row.publish_at) {
    const at = Date.parse(row.publish_at);
    if (Number.isFinite(at) && at > now) return false;
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Product content (Markdown-lite)                                     */
/* ------------------------------------------------------------------ */

export type ContentBlock =
  | { type: "h2" | "h3"; text: string; id: string }
  | { type: "p"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "img"; alt: string; src: string }
  | { type: "quote"; text: string }
  | { type: "code"; text: string }
  | { type: "hr" }
  | { type: "table"; head: string[]; rows: string[][] };

export function slugifyText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

/** Older imported descriptions contain HTML; convert the useful parts to Markdown-lite. */
export function htmlToMarkdownLite(value: string): string {
  if (!/<[a-z][\s\S]*>/i.test(value)) return value;
  const attr = (tag: string, name: string) =>
    tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1] ?? "";
  return decodeEntities(
    value
      .replace(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi, "\n\n## $1\n\n")
      .replace(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/gi, "\n\n### $1\n\n")
      .replace(/<img[^>]*>/gi, (tag) => `\n\n![${attr(tag, "alt")}](${attr(tag, "src")})\n\n`)
      .replace(/<a[^>]*>([\s\S]*?)<\/a>/gi, (tag, inner: string) => {
        const href = attr(tag, "href");
        return href ? `[${inner}](${href})` : inner;
      })
      .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
      .replace(/<li[^>]*>/gi, "\n- ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|ul|ol|li|section)>/gi, "\n\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseProductContent(raw: string): ContentBlock[] {
  const source = htmlToMarkdownLite(raw || "").replace(/\r\n?/g, "\n");
  const blocks: ContentBlock[] = [];
  const usedIds = new Map<string, number>();
  let para: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  let quote: string[] = [];
  let table: string[][] = [];
  let code: string[] | null = null;

  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ").trim() });
    para = [];
  };
  const flushList = () => {
    if (list && list.items.length) blocks.push(list);
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) blocks.push({ type: "quote", text: quote.join(" ").trim() });
    quote = [];
  };
  const flushTable = () => {
    if (table.length) {
      const [head, ...rows] = table;
      const width = Math.max(head.length, ...rows.map((r) => r.length));
      const pad = (r: string[]) => [...r, ...new Array(width - r.length).fill("")].slice(0, width);
      blocks.push({ type: "table", head: pad(head), rows: rows.map(pad) });
    }
    table = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
    flushTable();
  };

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    // Fenced code block: everything up to the closing fence is shown as-is.
    if (code) {
      if (/^```/.test(line)) {
        blocks.push({ type: "code", text: code.join("\n") });
        code = null;
      } else {
        code.push(rawLine.replace(/\s+$/, ""));
      }
      continue;
    }
    if (/^```/.test(line)) {
      flushAll();
      code = [];
      continue;
    }
    if (!line) {
      flushAll();
      continue;
    }
    // Table row: | a | b |  (the |---|---| separator row is skipped)
    if (line.startsWith("|") && line.endsWith("|") && line.length > 2) {
      flushPara();
      flushList();
      flushQuote();
      const cells = line
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) table.push(cells);
      continue;
    }
    flushTable();
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      flushAll();
      blocks.push({ type: "hr" });
      continue;
    }
    const quoted = line.match(/^>\s?(.*)$/);
    if (quoted) {
      flushPara();
      flushList();
      if (quoted[1].trim()) quote.push(quoted[1].trim());
      continue;
    }
    flushQuote();
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushAll();
      const text = heading[2].replace(/#+$/, "").trim();
      const base = slugifyText(text) || "section";
      const n = usedIds.get(base) ?? 0;
      usedIds.set(base, n + 1);
      blocks.push({
        type: heading[1].length <= 2 ? "h2" : "h3",
        text,
        id: n ? `${base}-${n}` : base,
      });
      continue;
    }
    const image = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (image) {
      flushAll();
      blocks.push({ type: "img", alt: image[1].trim(), src: image[2] });
      continue;
    }
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    const item = bullet?.[1] ?? numbered?.[1];
    if (item) {
      flushPara();
      const type: "ul" | "ol" = bullet ? "ul" : "ol";
      if (!list || list.type !== type) {
        flushList();
        list = { type, items: [] };
      }
      list.items.push(item);
      continue;
    }
    flushList();
    para.push(line);
  }
  if (code) blocks.push({ type: "code", text: (code as string[]).join("\n") });
  flushAll();
  return blocks;
}

/** Strip Markdown-lite / HTML to plain words. */
export function contentToPlainText(raw: string): string {
  return htmlToMarkdownLite(raw || "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    // Inline marks vanish ("**sensor**." → "sensor."); block marks become spaces.
    .replace(/(\*\*|~~|`|(?<![\w*])\*(?=\S)|(?<=\S)\*(?![\w*]))/g, "")
    .replace(/^\s*(-{3,}|\|?\s*:?-{2,}.*)$/gm, " ")
    .replace(/[#*_>`~|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isInternalHref(href: string): boolean {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  try {
    return /(^|\.)smartzone\.pk$/i.test(new URL(href).hostname);
  } catch {
    return false;
  }
}

/** Only allow http(s), mailto, tel and site-relative links in rendered content. */
export function isSafeHref(href: string): boolean {
  return /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(href.trim());
}

/* ------------------------------------------------------------------ */
/* SEO analysis                                                        */
/* ------------------------------------------------------------------ */

export type SeoCheckStatus = "good" | "warn" | "bad";
export type SeoCheck = {
  id: string;
  label: string;
  detail?: string;
  status: SeoCheckStatus;
  /** Points earned / available for this check (score is out of 100). */
  earned?: number;
  max?: number;
};

/** Fixed point budget (sums to 100) so every fix moves the score predictably. */
export const SEO_CHECK_POINTS: Record<string, number> = {
  title: 10,
  meta: 10,
  keyword: 10,
  "kw-title": 8,
  "kw-meta": 6,
  "kw-intro": 6,
  "kw-url": 5,
  "kw-headings": 5,
  length: 15,
  headings: 7,
  images: 6,
  links: 6,
  lead: 3,
  image: 3,
};

/** Checks where a warning still earns half the points (close, but not ideal). */
const PARTIAL_CREDIT = new Set(["title", "meta", "length"]);

export type ProductSeoInput = {
  /** Effective SEO title (custom or generated). */
  title: string;
  /** Effective meta description (custom or generated). */
  description: string;
  keyword: string;
  slug: string;
  /** Product description / body content (Markdown-lite or HTML). */
  content: string;
  /** Lead paragraph / card summary. */
  lead: string;
  featuredImage: string;
  /** True when the SEO title field is empty and the title is generated. */
  titleIsAuto?: boolean;
  /** The product name itself (the auto SEO title is built from it). */
  productTitle?: string;
  /** True when the meta description field is empty and it is generated. */
  descriptionIsAuto?: boolean;
};

function includesKeyword(haystack: string, keyword: string): boolean {
  if (!keyword) return false;
  const h = haystack.toLocaleLowerCase();
  if (h.includes(keyword)) return true;
  // Accept every keyword word being present ("zigbee motion sensor" in "Zigbee PIR Motion Sensor").
  const words = keyword.split(/\s+/).filter((w) => w.length > 1);
  return words.length > 1 && words.every((w) => h.includes(w));
}

const s = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function analyzeProductSeo(input: ProductSeoInput) {
  const keyword = input.keyword.trim().toLocaleLowerCase();
  const title = input.title.trim();
  const description = input.description.trim();
  const blocks = parseProductContent(input.content);
  const plain = contentToPlainText(input.content);
  const wordCount = plain ? plain.split(/\s+/).length : 0;
  const headings = blocks.filter(
    (b): b is Extract<ContentBlock, { type: "h2" | "h3" }> => b.type === "h2" || b.type === "h3",
  );
  const intro = blocks.find((b): b is Extract<ContentBlock, { type: "p" }> => b.type === "p");
  const source = htmlToMarkdownLite(input.content || "");
  const images = [...source.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)];
  const links = [...source.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)].map((m) => m[1]);
  const internalLinks = links.filter(isInternalHref);
  const checks: SeoCheck[] = [];

  const titleLen = title.length;
  const productName = (input.productTitle ?? "").replace(/\s+/g, " ").trim();
  if (!titleLen) {
    checks.push({
      id: "title",
      status: "bad",
      label: "SEO title is missing",
      detail: input.titleIsAuto
        ? "Type the product title — the search title is made from it."
        : "Add a title for search results.",
    });
  } else if (input.titleIsAuto && input.productTitle !== undefined && productName.length < 15) {
    // The auto title pads short names with "Price in Pakistan | SmartZone", so judge the name itself.
    checks.push({
      id: "title",
      status: "warn",
      label: "Product title is too short",
      detail: `${s(productName.length, "character")} — use the full name buyers search for (brand, type, model).`,
    });
  } else if (titleLen < 30) {
    checks.push({
      id: "title",
      status: "warn",
      label: "SEO title is short",
      detail: `${titleLen} characters — aim for 30–60.`,
    });
  } else if (titleLen > 60) {
    checks.push({
      id: "title",
      status: "warn",
      label: "SEO title is long",
      detail: `${titleLen} characters — Google cuts off after ~60.`,
    });
  } else {
    checks.push({
      id: "title",
      status: "good",
      label: "SEO title length is good",
      detail: `${titleLen} characters`,
    });
  }

  const descLen = description.length;
  if (!descLen) {
    checks.push({
      id: "meta",
      status: "bad",
      label: "Meta description is missing",
      detail: "Write a 120–160 character summary.",
    });
  } else if (descLen < 120) {
    checks.push({
      id: "meta",
      status: "warn",
      label: "Meta description is short",
      detail: `${descLen} characters — aim for 120–160.`,
    });
  } else if (descLen > 160) {
    checks.push({
      id: "meta",
      status: "warn",
      label: "Meta description is long",
      detail: `${descLen} characters — aim for 120–160.`,
    });
  } else {
    checks.push({
      id: "meta",
      status: "good",
      label: "Meta description length is good",
      detail: `${descLen} characters`,
    });
  }
  if (descLen && input.descriptionIsAuto && !input.lead.trim() && !plain) {
    // Built from the title alone ("Buy X online in Pakistan…") — not a real summary yet.
    const meta = checks.find((c) => c.id === "meta");
    if (meta) {
      meta.status = "warn";
      meta.label = "Meta description is generic";
      meta.detail =
        "Made from the title only. Add a lead paragraph or description, or write your own.";
    }
  }

  if (!keyword) {
    checks.push({
      id: "keyword",
      status: "bad",
      label: "No focus keyword set",
      detail: "Add the phrase you want to rank for — keyword checks are worth 40 points.",
    });
  } else {
    checks.push({
      id: "keyword",
      status: "good",
      label: "Focus keyword is set",
      detail: `“${input.keyword.trim()}”`,
    });
    const slug = input.slug.toLowerCase();
    const kwSlug = slugifyText(keyword);
    const slugHit =
      slug.includes(kwSlug) ||
      kwSlug
        .split("-")
        .filter((w) => w.length > 1)
        .every((w) => slug.includes(w));
    const pairs: [string, string, boolean][] = [
      ["kw-title", "SEO title", includesKeyword(title, keyword)],
      ["kw-meta", "meta description", includesKeyword(description, keyword)],
      [
        "kw-intro",
        "introduction",
        includesKeyword(input.lead, keyword) || includesKeyword(intro?.text ?? "", keyword),
      ],
      ["kw-url", "URL", slugHit],
      ["kw-headings", "subheadings", headings.some((h) => includesKeyword(h.text, keyword))],
    ];
    for (const [id, where, ok] of pairs) {
      checks.push(
        ok
          ? { id, status: "good", label: `Keyword is in the ${where}` }
          : { id, status: "warn", label: `Keyword missing from the ${where}` },
      );
    }
  }

  if (wordCount < 150) {
    checks.push({
      id: "length",
      status: "bad",
      label: "Very little content",
      detail: s(wordCount, "word"),
    });
  } else if (wordCount < 300) {
    checks.push({
      id: "length",
      status: "warn",
      label: "Content could be longer",
      detail: `${s(wordCount, "word")} — 300+ ranks better.`,
    });
  } else {
    checks.push({
      id: "length",
      status: "good",
      label: "Content length is good",
      detail: s(wordCount, "word"),
    });
  }

  checks.push(
    headings.length
      ? {
          id: "headings",
          status: "good",
          label: "Content uses subheadings",
          detail: s(headings.length, "subheading"),
        }
      : {
          id: "headings",
          status: "warn",
          label: "No subheadings",
          detail: "Break the text into sections with Heading 2 / 3.",
        },
  );

  const missingAlt = images.filter((m) => !m[1].trim()).length;
  if (!images.length) {
    checks.push({
      id: "images",
      status: "warn",
      label: "No images in the content",
      detail: "Relevant images improve engagement.",
    });
  } else if (missingAlt) {
    checks.push({
      id: "images",
      status: "warn",
      label: "Some images are missing alt text",
      detail: `${missingAlt} of ${s(images.length, "image")}`,
    });
  } else {
    checks.push({
      id: "images",
      status: "good",
      label: "All images have alt text",
      detail: s(images.length, "image"),
    });
  }

  checks.push(
    internalLinks.length
      ? {
          id: "links",
          status: "good",
          label: "Has internal links",
          detail: s(internalLinks.length, "link"),
        }
      : {
          id: "links",
          status: "warn",
          label: "No internal links",
          detail: "Link to related pages on your site.",
        },
  );

  checks.push(
    input.lead.trim() || intro
      ? { id: "lead", status: "good", label: "Lead paragraph is set" }
      : {
          id: "lead",
          status: "warn",
          label: "No lead paragraph",
          detail: "Add a short summary that opens the page.",
        },
  );

  checks.push(
    input.featuredImage.trim()
      ? { id: "image", status: "good", label: "Featured image is set" }
      : {
          id: "image",
          status: "warn",
          label: "No featured image",
          detail: "Used for cards and social sharing.",
        },
  );

  if (input.titleIsAuto) {
    const t = checks.find((c) => c.id === "title");
    if (t) t.detail = `${t.detail ?? ""} (auto-generated — field is empty)`.trim();
  }
  if (input.descriptionIsAuto) {
    const d = checks.find((c) => c.id === "meta");
    if (d) d.detail = `${d.detail ?? ""} (auto-generated — field is empty)`.trim();
  }

  // Fixed 100-point budget. Missing keyword => all keyword points are lost.
  let score = 0;
  for (const check of checks) {
    const max = SEO_CHECK_POINTS[check.id] ?? 0;
    const factor =
      check.status === "good"
        ? 1
        : check.status === "warn" && PARTIAL_CREDIT.has(check.id)
          ? 0.5
          : 0;
    check.max = max;
    check.earned = Math.round(max * factor * 10) / 10;
    score += check.earned;
  }
  return { score: Math.min(100, Math.round(score)), wordCount, checks, headings };
}

/* ------------------------------------------------------------------ */
/* Suggestions & effective values                                      */
/* ------------------------------------------------------------------ */

export function clipAtWord(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.–-]+$/, "")}…`;
}

function titleCase(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** 30–60 character SEO title that leads with the focus keyword when the name lacks it. */
export function suggestSeoTitle(input: {
  title: string;
  keyword?: string;
  siteName?: string;
}): string {
  const site = input.siteName || "SmartZone";
  const name = input.title.replace(/\s+/g, " ").trim();
  // No product name → no fake "Smart Device" title; the analysis reports it as missing.
  if (!name) return "";
  const kw = (input.keyword || "").trim();
  const lead = kw && !includesKeyword(name, kw.toLowerCase()) ? `${titleCase(kw)} – ${name}` : name;
  const candidates = [
    `${lead} Price in Pakistan | ${site}`,
    `${lead} in Pakistan | ${site}`,
    `${lead} | ${site}`,
    lead,
  ];
  const fit = candidates.find((c) => c.length <= 60 && c.length >= 30);
  if (fit) return fit;
  if (lead.length < 30) return lead;
  // Too long: shorten at a whole word (no "…" — Google adds its own) and keep the shop name.
  const suffix = ` | ${site}`;
  const short = clipWords(lead, 60 - suffix.length);
  return short.length >= 30 ? `${short}${suffix}` : clipWords(lead, 60);
}

/** Cut at a word boundary without an ellipsis, dropping dangling joiners ("with", "and", "–"). */
function clipWords(value: string, max: number): string {
  const clean = value.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  let out = space > max * 0.5 ? cut.slice(0, space) : clean.slice(0, max);
  for (;;) {
    const next = out
      .replace(/[\s,;:.|&/–-]+$/, "")
      .replace(/\s+(with|and|for|or|in|of|the|to|by|plus)$/i, "");
    if (next === out) return out;
    out = next;
  }
}

/** 120–160 character meta description, keyword included, cut at a word boundary. */
export function suggestMetaDescription(input: {
  title: string;
  keyword?: string;
  summary?: string;
  content?: string;
  price_pkr?: number | null;
}): string {
  const kw = (input.keyword || "").trim();
  const firstSentences = (text: string) => {
    const plain = contentToPlainText(text);
    const sentences = plain.match(/[^.!?]+[.!?]+/g) ?? (plain ? [plain] : []);
    let out = "";
    for (const sentence of sentences) {
      if ((out + sentence).trim().length > 140) break;
      out = `${out}${sentence}`;
    }
    return (out || sentences[0] || "").trim();
  };
  let base = firstSentences(input.summary || "") || firstSentences(input.content || "");
  if (!base && !input.title.trim()) return "";
  if (!base) base = `Buy ${input.title.trim()} online in Pakistan.`;
  if (kw && !includesKeyword(base, kw.toLowerCase())) base = `${titleCase(kw)}: ${base}`;
  const price =
    input.price_pkr && input.price_pkr > 0
      ? ` Rs ${Math.round(input.price_pkr).toLocaleString("en-PK")} with fast delivery across Pakistan.`
      : " Fast delivery across Pakistan.";
  let out = clipAtWord(base, 158);
  if (out.length < 120) out = clipAtWord(`${out}${price}`, 158);
  if (out.length < 120) out = clipAtWord(`${out} Order online at SmartZone.`, 158);
  return out;
}

export type EffectiveProductSeo = {
  title: string;
  description: string;
  noindex: boolean;
  nofollow: boolean;
  canonicalUrl: string;
  shareTitle: string;
  shareDescription: string;
  shareImageUrl: string;
};

/** What the storefront actually emits — and what the admin preview & score analyse. */
export function resolveProductSeo(
  product: {
    title: string;
    description?: string | null;
    price_pkr?: number | null;
    image_url?: string | null;
  },
  editorial: ProductEditorial,
): EffectiveProductSeo & { titleIsAuto: boolean; descriptionIsAuto: boolean } {
  const seo = editorial.seo;
  const titleIsAuto = !seo.title.trim();
  const descriptionIsAuto = !seo.description.trim();
  const title =
    seo.title.trim() || suggestSeoTitle({ title: product.title, keyword: seo.focusKeyword });
  const description =
    seo.description.trim() ||
    suggestMetaDescription({
      title: product.title,
      keyword: seo.focusKeyword,
      summary: editorial.card.summary,
      content: product.description || "",
      price_pkr: product.price_pkr,
    });
  return {
    title,
    description,
    titleIsAuto,
    descriptionIsAuto,
    noindex: seo.visibility !== "index_follow",
    nofollow: seo.visibility === "noindex_nofollow",
    canonicalUrl: seo.canonicalUrl.trim(),
    shareTitle: seo.shareTitle.trim() || title,
    shareDescription: seo.shareDescription.trim() || description,
    shareImageUrl: seo.shareImageUrl.trim() || product.image_url || "",
  };
}

/* ------------------------------------------------------------------ */
/* Storage (dedicated columns, or market_refs fallback before migration) */
/* ------------------------------------------------------------------ */

/** Key inside products.market_refs used until the editorial columns exist. */
export const EDITORIAL_FALLBACK_KEY = "__editorial";

export type StoredEditorialFallback = {
  editorial: ProductEditorial;
  publish_status: ProductPublishStatus;
  publish_at: string | null;
};

/** Read editorial + publish state from a raw products row (column first, then fallback). */
export function readStoredEditorial(row: Record<string, unknown>): StoredEditorialFallback {
  const refs =
    row.market_refs && typeof row.market_refs === "object" && !Array.isArray(row.market_refs)
      ? (row.market_refs as Record<string, unknown>)
      : {};
  const fb = (refs[EDITORIAL_FALLBACK_KEY] ?? {}) as Record<string, unknown>;
  const column = row.editorial;
  const hasColumn =
    column && typeof column === "object" && Object.keys(column as object).length > 0;
  return {
    editorial: normalizeProductEditorial(hasColumn ? column : fb.editorial),
    publish_status: normalizePublishStatus(row.publish_status ?? fb.publish_status),
    publish_at:
      typeof row.publish_at === "string"
        ? row.publish_at
        : typeof fb.publish_at === "string"
          ? fb.publish_at
          : null,
  };
}
