/** Ranking for the admin "Product views & top products" page (pure, no I/O). */

export type ViewPeriod = "7" | "30" | "all";
export type TopSort = "views" | "people" | "google" | "sold";

export type ViewStat = {
  slug: string;
  views7: number;
  views30: number;
  viewsAll: number;
  people: number;
  fromGoogle?: number;
};

export type SaleLine = {
  slug?: string | null;
  product_id?: string | null;
  title: string;
  quantity: number;
  price_pkr: number;
  /** ISO time of the order; lines without one count only for "all time". */
  created_at?: string | null;
};

export type CatalogItem = {
  id?: string | null;
  slug: string;
  title: string;
  image_url?: string | null;
  category?: string | null;
  price_pkr?: number | null;
};

export type TopProductRow = {
  slug: string;
  title: string;
  image_url: string | null;
  category: string;
  price_pkr: number;
  views: number;
  people: number;
  fromGoogle: number;
  sold: number;
  revenue: number;
};

export function periodViews(v: ViewStat | undefined, period: ViewPeriod): number {
  if (!v) return 0;
  return period === "7" ? v.views7 : period === "30" ? v.views30 : v.viewsAll;
}

export function buildTopProducts(input: {
  catalog: CatalogItem[];
  views: ViewStat[];
  sales: SaleLine[];
  period: ViewPeriod;
  sortBy: TopSort;
  now?: number;
}): TopProductRow[] {
  const now = input.now ?? Date.now();
  const since =
    input.period === "all" ? -Infinity : now - Number(input.period) * 24 * 60 * 60 * 1000;

  const bySlug = new Map<string, CatalogItem>();
  const slugById = new Map<string, string>();
  const slugByTitle = new Map<string, string>();
  for (const p of input.catalog) {
    if (!p.slug) continue;
    bySlug.set(p.slug, p);
    if (p.id) slugById.set(p.id, p.slug);
    slugByTitle.set(p.title.trim().toLowerCase(), p.slug);
  }

  const sold = new Map<string, { units: number; revenue: number }>();
  for (const line of input.sales) {
    const t = line.created_at ? Date.parse(line.created_at) : NaN;
    if (input.period !== "all" && !(Number.isFinite(t) && t >= since)) continue;
    const slug =
      (line.slug && bySlug.has(line.slug) ? line.slug : null) ??
      (line.product_id ? slugById.get(line.product_id) : undefined) ??
      slugByTitle.get(line.title.trim().toLowerCase());
    if (!slug) continue;
    const row = sold.get(slug) ?? { units: 0, revenue: 0 };
    const qty = Number(line.quantity) || 0;
    row.units += qty;
    row.revenue += qty * (Number(line.price_pkr) || 0);
    sold.set(slug, row);
  }

  const viewBySlug = new Map(input.views.map((v) => [v.slug, v]));
  const rows: TopProductRow[] = [];
  for (const p of bySlug.values()) {
    const v = viewBySlug.get(p.slug);
    const s = sold.get(p.slug);
    rows.push({
      slug: p.slug,
      title: p.title,
      image_url: p.image_url ?? null,
      category: p.category ?? "",
      price_pkr: Number(p.price_pkr) || 0,
      views: periodViews(v, input.period),
      people: v?.people ?? 0,
      fromGoogle: v?.fromGoogle ?? 0,
      sold: s?.units ?? 0,
      revenue: s?.revenue ?? 0,
    });
  }

  const key = (r: TopProductRow) =>
    input.sortBy === "sold"
      ? [r.sold, r.views]
      : input.sortBy === "people"
        ? [r.people, r.views]
        : input.sortBy === "google"
          ? [r.fromGoogle, r.views]
          : [r.views, r.people];
  return rows.sort((a, b) => {
    const [a1, a2] = key(a);
    const [b1, b2] = key(b);
    return b1 - a1 || b2 - a2 || b.sold - a.sold || a.title.localeCompare(b.title);
  });
}
