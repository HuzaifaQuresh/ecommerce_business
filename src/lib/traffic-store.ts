export type TrafficDay = {
  date: string;
  pageviews: number;
  uniques: number;
  paths: Record<string, number>;
  /** Product page views that day, by product slug (added 2026-12-08). */
  products?: Record<string, number>;
};

export type TrafficTotals = {
  pageviews: number;
  uniques: number;
  /** All-time product page views (v) and different people (p), by slug (since 2026-12-08). */
  products?: Record<string, { v: number; p: number; g?: number }>;
};

export type ProductViewRow = {
  slug: string;
  views7: number;
  views30: number;
  /** Visits that arrived on this product straight from a Google search (all time). */
  fromGoogle: number;
  viewsAll: number;
  /** Different people (browsers) who opened the page, counted since 2026-12-08. */
  people: number;
};

const PRODUCT_PATH_RE = /^\/products\/([a-z0-9][a-z0-9-]{0,119})\/?$/;

/** The product slug for a storefront path like /products/tysh-as81, or null. */
export function productSlugFromPath(path: string): string | null {
  const m = PRODUCT_PATH_RE.exec(path.split(/[?#]/)[0].toLowerCase());
  return m ? m[1] : null;
}

export type TrafficStats = {
  today: TrafficDay;
  yesterday: TrafficDay | null;
  last7: { pageviews: number; uniques: number };
  last30: { pageviews: number; uniques: number };
  allTime: TrafficTotals;
  daily: Array<{ date: string; pageviews: number; uniques: number }>;
  topPaths: Array<{ path: string; views: number }>;
};

const DAY_PREFIX = "traffic:day:";
const TOTALS_KEY = "traffic:totals";
const SEEN_PREFIX = "traffic:seen:";
const PERSON_PREFIX = "traffic:pv:";
/** A person who comes back after a year counts again. */
const PERSON_TTL = 60 * 60 * 24 * 365;
const MAX_PRODUCT_SLUGS = 3000;

export function karachiDate(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function emptyDay(date: string): TrafficDay {
  return { date, pageviews: 0, uniques: 0, paths: {} };
}

function shiftKarachiDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d) + days * 86400000;
  return new Date(utc).toISOString().slice(0, 10);
}

async function readDay(kv: KVNamespace, date: string): Promise<TrafficDay> {
  const raw = await kv.get(`${DAY_PREFIX}${date}`);
  if (!raw) return emptyDay(date);
  try {
    const parsed = JSON.parse(raw) as TrafficDay;
    return {
      date,
      pageviews: Number(parsed.pageviews) || 0,
      uniques: Number(parsed.uniques) || 0,
      paths: parsed.paths && typeof parsed.paths === "object" ? parsed.paths : {},
      ...(parsed.products && typeof parsed.products === "object"
        ? { products: parsed.products }
        : {}),
    };
  } catch {
    return emptyDay(date);
  }
}

async function readTotals(kv: KVNamespace): Promise<TrafficTotals> {
  const raw = await kv.get(TOTALS_KEY);
  if (!raw) return { pageviews: 0, uniques: 0 };
  try {
    const parsed = JSON.parse(raw) as TrafficTotals;
    return {
      pageviews: Number(parsed.pageviews) || 0,
      uniques: Number(parsed.uniques) || 0,
      ...(parsed.products && typeof parsed.products === "object"
        ? { products: parsed.products }
        : {}),
    };
  } catch {
    return { pageviews: 0, uniques: 0 };
  }
}

export async function recordStorefrontVisit(
  kv: KVNamespace,
  input: { sessionId: string; path: string; visitorId?: string; fromGoogle?: boolean },
): Promise<void> {
  const sessionId = input.sessionId.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  if (sessionId.length < 8) return;
  const visitorId = (input.visitorId ?? "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);

  let path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  path = path.slice(0, 180);
  if (path.startsWith("/admin") || path.startsWith("/vendor")) return;

  const date = karachiDate();
  const seenKey = `${SEEN_PREFIX}${date}:${sessionId}`;
  const already = await kv.get(seenKey);
  const isUnique = !already;

  const day = await readDay(kv, date);
  day.pageviews += 1;
  if (isUnique) day.uniques += 1;
  day.paths[path] = (day.paths[path] ?? 0) + 1;

  const pathKeys = Object.keys(day.paths);
  if (pathKeys.length > 80) {
    const ranked = pathKeys.sort((a, b) => day.paths[b] - day.paths[a]).slice(0, 60);
    const next: Record<string, number> = {};
    for (const k of ranked) next[k] = day.paths[k];
    day.paths = next;
  }

  const totals = await readTotals(kv);
  totals.pageviews += 1;
  if (isUnique) totals.uniques += 1;

  const writes: Promise<unknown>[] = [];
  const slug = productSlugFromPath(path);
  // Cap distinct slugs so random /products/... links cannot grow the stored record without limit.
  const known = Boolean(slug && totals.products?.[slug]);
  if (slug && (known || Object.keys(totals.products ?? {}).length < MAX_PRODUCT_SLUGS)) {
    day.products = day.products ?? {};
    day.products[slug] = (day.products[slug] ?? 0) + 1;
    totals.products = totals.products ?? {};
    const row = totals.products[slug] ?? { v: 0, p: 0 };
    row.v += 1;
    if (input.fromGoogle) row.g = (row.g ?? 0) + 1;
    // A person = one browser (long-lived id); fall back to the tab session when it is missing.
    const personKey = `${PERSON_PREFIX}${slug}:${visitorId.length >= 8 ? visitorId : sessionId}`;
    if (!(await kv.get(personKey))) {
      row.p += 1;
      writes.push(kv.put(personKey, "1", { expirationTtl: PERSON_TTL }));
    }
    totals.products[slug] = row;
  }

  writes.push(
    kv.put(`${DAY_PREFIX}${date}`, JSON.stringify(day)),
    kv.put(TOTALS_KEY, JSON.stringify(totals)),
  );
  if (isUnique) {
    writes.push(kv.put(seenKey, "1", { expirationTtl: 60 * 60 * 48 }));
  }
  await Promise.all(writes);
}

export async function loadTrafficStats(kv: KVNamespace): Promise<TrafficStats> {
  const today = karachiDate();
  const dates = Array.from({ length: 30 }, (_, i) => shiftKarachiDate(today, -i));
  const days = await Promise.all(dates.map((d) => readDay(kv, d)));
  const totals = await readTotals(kv);

  const sumRange = (n: number) =>
    days
      .slice(0, n)
      .reduce(
        (acc, d) => ({ pageviews: acc.pageviews + d.pageviews, uniques: acc.uniques + d.uniques }),
        { pageviews: 0, uniques: 0 },
      );

  const pathCounts: Record<string, number> = {};
  for (const d of days.slice(0, 14)) {
    for (const [p, n] of Object.entries(d.paths)) {
      pathCounts[p] = (pathCounts[p] ?? 0) + n;
    }
  }
  const topPaths = Object.entries(pathCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([path, views]) => ({ path, views }));

  return {
    today: days[0],
    yesterday: days[1] ?? null,
    last7: sumRange(7),
    last30: sumRange(30),
    allTime: totals,
    daily: [...days]
      .slice(0, 14)
      .reverse()
      .map((d) => ({ date: d.date.slice(5), pageviews: d.pageviews, uniques: d.uniques })),
    topPaths,
  };
}

/** Views of one day by product slug; days recorded before product counting use the page paths. */
export function productViewsOfDay(day: TrafficDay): Record<string, number> {
  if (day.products) return day.products;
  const out: Record<string, number> = {};
  for (const [path, n] of Object.entries(day.paths)) {
    const slug = productSlugFromPath(path);
    if (slug) out[slug] = (out[slug] ?? 0) + (Number(n) || 0);
  }
  return out;
}

/** Per-product views (7 days, 30 days, all time) and different people. */
export async function loadProductViewStats(kv: KVNamespace): Promise<ProductViewRow[]> {
  const today = karachiDate();
  const dates = Array.from({ length: 30 }, (_, i) => shiftKarachiDate(today, -i));
  const [days, totals] = await Promise.all([
    Promise.all(dates.map((d) => readDay(kv, d))),
    readTotals(kv),
  ]);
  const rows = new Map<string, ProductViewRow>();
  const row = (slug: string) => {
    let r = rows.get(slug);
    if (!r) {
      r = { slug, views7: 0, views30: 0, viewsAll: 0, people: 0, fromGoogle: 0 };
      rows.set(slug, r);
    }
    return r;
  };
  days.forEach((day, i) => {
    const legacy = !day.products;
    for (const [slug, n] of Object.entries(productViewsOfDay(day))) {
      const r = row(slug);
      r.views30 += n;
      if (i < 7) r.views7 += n;
      // Days before per-product counting are not in the all-time totals yet.
      if (legacy) {
        r.viewsAll += n;
      }
    }
  });
  for (const [slug, t] of Object.entries(totals.products ?? {})) {
    const r = row(slug);
    r.viewsAll += Number(t.v) || 0;
    r.people = Number(t.p) || 0;
    r.fromGoogle = Number(t.g) || 0;
  }
  return [...rows.values()].sort((a, b) => b.viewsAll - a.viewsAll);
}
