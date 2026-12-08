import { hasProductTag, FEATURED_TAG, HOT_SELLING_TAG } from "@/lib/product-merch-tags";
import { getStoreNavGroup } from "@/lib/categories";

type Pickable = {
  id: string;
  category: string;
  tags?: string[] | null;
  availability?: string;
  price_pkr?: number;
  image_url?: string | null;
};

/** Shop menu order: every home section mixes these instead of showing one product type. */
const GROUP_ORDER = ["Smart Home", "Cameras & Doorbells", "Electronics", "Industrial & Tools"];

/** The home page picks a new mix every few hours (Pakistan time). */
export const HOME_ROTATION_HOURS = 3;

/** Same number on server and browser for the same 3-hour window, so the page does not flicker. */
export function homeRotationSeed(now = Date.now()): number {
  const pkHours = Math.floor((now + 5 * 60 * 60 * 1000) / (60 * 60 * 1000));
  return Math.floor(pkHours / HOME_ROTATION_HOURS);
}

/** Small deterministic random generator (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  const rand = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Ready-to-buy items with a photo first; quote-only / out-of-stock ones only fill gaps. */
function sellable(p: Pickable): boolean {
  return (
    (p.availability ?? "in_stock") === "in_stock" &&
    Number(p.price_pkr ?? 1) > 0 &&
    Boolean(p.image_url)
  );
}

/**
 * Mixed selection: round-robin over menu groups, then over categories inside each group,
 * with the order shuffled by `seed` so the home page changes over the day.
 */
export function pickHomeFeaturedProducts<T extends Pickable>(
  products: T[],
  limit = 24,
  seed = 0,
  exclude: Set<string> = new Set(),
): T[] {
  const pool = products.filter((p) => !exclude.has(p.id));
  const ordered = [
    ...seededShuffle(pool.filter(sellable), seed),
    ...seededShuffle(
      pool.filter((p) => !sellable(p)),
      seed + 1,
    ),
  ];

  // group → category → products (keeps the sellable-first order inside each category)
  const groups = new Map<string, Map<string, T[]>>();
  for (const p of ordered) {
    const group = getStoreNavGroup(p.category) ?? "Other";
    const cats = groups.get(group) ?? new Map<string, T[]>();
    const list = cats.get(p.category) ?? [];
    list.push(p);
    cats.set(p.category, list);
    groups.set(group, cats);
  }
  const groupNames = [
    ...GROUP_ORDER.filter((g) => groups.has(g)),
    ...[...groups.keys()].filter((g) => !GROUP_ORDER.includes(g)),
  ];
  // Rotate which group leads so the first card is not always a door lock.
  const lead = groupNames.length ? seed % groupNames.length : 0;
  const rotation = [...groupNames.slice(lead), ...groupNames.slice(0, lead)];
  const catQueues = new Map(
    rotation.map((g, i) => [g, seededShuffle([...groups.get(g)!.keys()], seed + 7 * (i + 1))]),
  );

  const picked: T[] = [];
  const used = new Set<string>();
  let progress = true;
  while (picked.length < limit && progress) {
    progress = false;
    for (const g of rotation) {
      if (picked.length >= limit) break;
      const queue = catQueues.get(g)!;
      while (queue.length) {
        const cat = queue.shift()!;
        const bucket = groups.get(g)!.get(cat)!;
        const next = bucket.shift();
        if (bucket.length) queue.push(cat);
        if (next && !used.has(next.id)) {
          picked.push(next);
          used.add(next.id);
          progress = true;
          break;
        }
      }
    }
  }
  return picked;
}

/** Prefer admin-marked featured SKUs; fill the rest with the rotating mix. */
export function pickHomeFeaturedProductsWithFlags<T extends Pickable>(
  products: T[],
  limit = 24,
  seed = 0,
  exclude: Set<string> = new Set(),
): T[] {
  const marked = seededShuffle(
    products.filter((p) => !exclude.has(p.id) && hasProductTag(p.tags, FEATURED_TAG)),
    seed,
  ).slice(0, limit);
  const skip = new Set([...exclude, ...marked.map((p) => p.id)]);
  const rest = pickHomeFeaturedProducts(products, Math.max(0, limit - marked.length), seed, skip);
  return [...marked, ...rest].slice(0, limit);
}

export type HomeSections<T> = {
  featured: T[];
  /** Newest products added in admin (database rows with a created date). */
  fresh: T[];
  forYou: T[];
  /** Everything above plus hot-selling items — source for hot selling / brands / category tiles. */
  pool: T[];
};

export function buildHomeSections<T extends Pickable & { created_at?: string | null }>(
  products: T[],
  seed: number,
  sizes = { featured: 8, fresh: 8, forYou: 8 },
): HomeSections<T> {
  const featured = pickHomeFeaturedProductsWithFlags(products, sizes.featured, seed);
  const used = new Set(featured.map((p) => p.id));

  const fresh = products
    .filter((p) => !used.has(p.id) && p.created_at && sellable(p))
    .sort((a, b) => Date.parse(String(b.created_at)) - Date.parse(String(a.created_at)))
    .slice(0, sizes.fresh);
  for (const p of fresh) used.add(p.id);

  const forYou = pickHomeFeaturedProducts(products, sizes.forYou, seed + 101, used);
  for (const p of forYou) used.add(p.id);

  const hot = products.filter((p) => !used.has(p.id) && hasProductTag(p.tags, HOT_SELLING_TAG));
  const extra = pickHomeFeaturedProducts(
    products,
    24,
    seed + 202,
    new Set([...used, ...hot.map((p) => p.id)]),
  );
  return { featured, fresh, forYou, pool: [...featured, ...fresh, ...forYou, ...hot, ...extra] };
}
