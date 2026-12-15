import { supabase } from "@/integrations/supabase/client";
import { normalizeProductCategory, productMatchesCategory, shopCategoryOf } from "@/lib/categories";
import {
  getMockProductBySlug,
  MOCK_PRODUCTS,
  initializeMockProductsOnClient,
  saveLocalProduct,
  deleteLocalProduct,
  ensureTuyaCatalogLoaded,
  isDemoOrTestProduct,
  isCatalogItemDeleted,
} from "@/lib/mock-products";
import { buildHomeSections, homeRotationSeed, type HomeSections } from "@/lib/home-featured";
import {
  applyInventoryToProduct,
  ensureInventoryForProducts,
  fetchInventoryMap,
  upsertInventoryStock,
} from "@/lib/inventory";
import type { ProductRow } from "@/types/commerce";
import {
  coalesceProductImageUrl,
  enrichCatalogProductImage,
  productHasAcceptableStorefrontImage,
  resolveProductImageForRow,
  resolveProductImageUrl,
  storefrontImageIssue,
  type StorefrontImageIssue,
} from "@/lib/product-image";
import {
  hasStorefrontQualityImage,
  isSoldOutInStock,
  isStorefrontListedProduct,
} from "@/lib/storefront-visibility";
import type { ProductMarketRefs } from "@/types/commerce";
import { readStoredEditorial } from "@/lib/product-editorial";
import { customerProductDescription } from "@/lib/catalog-description";

/** Main category or any extra category ticked in the admin editor. */
export function productInCategory(p: ProductRow, filter: string): boolean {
  if (productMatchesCategory(p.category, filter)) return true;
  return (p.editorial?.commerce?.extraCategories ?? []).some((c) =>
    productMatchesCategory(c, filter),
  );
}

/** Admin "Order" number: lower first. Stable, so products without one keep their place. */
function productSortOrder(p: ProductRow): number {
  return Number(p.editorial?.commerce?.sortOrder) || 0;
}

function filterByOpts(list: ProductRow[], opts?: { category?: string; limit?: number }) {
  let next = list.filter((p) => !isDemoOrTestProduct(p));
  if (opts?.category) {
    const category = opts.category;
    next = next.filter((p) => productInCategory(p, category));
  }
  if (next.some((p) => productSortOrder(p) !== 0)) {
    next = [...next].sort((a, b) => productSortOrder(a) - productSortOrder(b));
  }
  if (opts?.limit) next = next.slice(0, opts.limit);
  return next;
}

/** Compact card payload — no description/specs/gallery, so SSR HTML stays light. */
export { isSoldOutInStock };

/** Admin-only views: an in-stock item with 0 units left is labelled "on demand". */
export function withOnDemandWhenEmpty<T extends { availability: string; stock: number }>(p: T): T {
  return p.availability === "in_stock" && !(Number(p.stock) > 0)
    ? { ...p, availability: "on_demand" }
    : p;
}

export function toStorefrontProduct(input: ProductRow) {
  const p = withOnDemandWhenEmpty(input);
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    price_pkr: Number(p.price_pkr) || 0,
    image_url: resolveProductImageForRow(p),
    category: p.category,
    manufacturer: p.manufacturer,
    discount_pct: Number(p.discount_pct) || 0,
    availability: p.availability,
    // Catalogue "rating" numbers are placeholders (4.5 / 4.6 on almost every item), not customer
    // reviews — cards show no stars. Real review averages are shown on the product page.
    rating: null as number | null,
    stock: Number(p.stock) || 0,
    color: p.color,
    tags: p.tags ?? null,
    card_heading: p.editorial?.card.heading?.trim() || undefined,
    badge: p.editorial?.card.badge?.trim() || undefined,
    /** Checkout must not offer cash on delivery for this product (enforced server-side too). */
    advance_only: p.editorial?.commerce?.advancePaymentOnly === true ? true : undefined,
  };
}

function isSupabaseConfigured() {
  const url = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return false;
  if (
    url.includes("placeholder") ||
    url.includes("your-supabase-id") ||
    url.includes("xyz") ||
    !url.startsWith("https://")
  ) {
    return false;
  }
  return true;
}

function normalizeDbProduct(row: Record<string, unknown>): ProductRow {
  const specsRaw = row.specs;
  const specs =
    specsRaw && typeof specsRaw === "object" && !Array.isArray(specsRaw)
      ? (specsRaw as Record<string, string>)
      : {};
  return {
    id: String(row.id ?? ""),
    title: String(row.title ?? ""),
    slug: String(row.slug ?? ""),
    // Internal sourcing note from the catalogue import — never show it to customers.
    description: customerProductDescription(
      row.description as string | null,
      row.category as string | null,
    ),
    // Older admin/imported rows use names outside the shop menu — list them where shoppers look.
    category: normalizeProductCategory(
      String(row.category ?? "Components"),
      String(row.title ?? ""),
    ),
    price_pkr: Number(row.price_pkr) || 0,
    stock: Number(row.stock) || 0,
    image_url: (row.image_url as string | null) ?? null,
    gallery_urls: Array.isArray(row.gallery_urls) ? (row.gallery_urls as string[]) : [],
    manufacturer: (row.manufacturer as string | null) ?? null,
    color: (row.color as string | null) ?? null,
    availability: String(row.availability ?? "in_stock"),
    discount_pct: Number(row.discount_pct) || 0,
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    rating: row.rating == null ? null : Number(row.rating),
    specs,
    vendor_id: (row.vendor_id as string | null) ?? null,
    created_at: row.created_at ? String(row.created_at) : undefined,
    storefront_visible:
      row.storefront_visible === false || row.storefront_visible === "false" ? false : true,
    market_refs: parseMarketRefs(row.market_refs),
    editorial: readStoredEditorial(row).editorial,
    publish_status: readStoredEditorial(row).publish_status,
    publish_at: readStoredEditorial(row).publish_at,
    updated_at: row.updated_at ? String(row.updated_at) : undefined,
  };
}

function parseMarketRefs(raw: unknown): ProductMarketRefs | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  return {
    competitor_url: o.competitor_url != null ? String(o.competitor_url) : null,
    competitor_price_pkr: o.competitor_price_pkr != null ? Number(o.competitor_price_pkr) : null,
    competitor_name: o.competitor_name != null ? String(o.competitor_name) : null,
    last_checked_at: o.last_checked_at != null ? String(o.last_checked_at) : null,
  };
}

/** Admin/DB products win over built-in Tuya/mock catalog when slug/id matches. */
async function fetchDbProducts(): Promise<ProductRow[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });
    if (error || !Array.isArray(data)) {
      if (error) console.warn("Supabase products fetch:", error.message);
      return [];
    }
    return data.map((row) => normalizeDbProduct(row as Record<string, unknown>));
  } catch (err) {
    console.warn("Supabase products fetch failed:", err);
    return [];
  }
}

function mergeCatalog(builtin: ProductRow[], db: ProductRow[]): ProductRow[] {
  const bySlug = new Map<string, ProductRow>();
  const byId = new Map<string, ProductRow>();

  for (const p of builtin) {
    if (!p?.slug) continue;
    const enriched = enrichCatalogProductImage(p);
    bySlug.set(enriched.slug, enriched);
    if (enriched.id) byId.set(enriched.id, enriched);
  }

  // DB / admin rows override catalog (price, stock, images, new SKUs)
  for (const p of db) {
    if (!p?.slug) continue;
    const prev = bySlug.get(p.slug) || (p.id ? byId.get(p.id) : undefined);
    const combined: ProductRow = prev
      ? {
          ...prev,
          ...p,
          description: p.description || prev.description,
          gallery_urls: p.gallery_urls?.length ? p.gallery_urls : prev.gallery_urls,
          specs: p.specs && Object.keys(p.specs).length ? p.specs : prev.specs,
          tags: p.tags?.length ? p.tags : prev.tags,
        }
      : p;
    const merged = enrichCatalogProductImage({
      ...combined,
      image_url:
        resolveProductImageForRow({
          slug: combined.slug,
          title: combined.title,
          image_url: combined.image_url,
          gallery_urls: combined.gallery_urls,
          category: combined.category,
          specs: combined.specs,
        }) ?? combined.image_url,
    });
    bySlug.set(p.slug, merged);
    if (merged.id) byId.set(merged.id, merged);
  }

  return Array.from(bySlug.values());
}

/**
 * List the product under its shop menu category (e.g. a Tuya sensor → "Door Sensors", an IR
 * remote → "IR Remote (AC Control)"). Products outside the shop categories keep their category.
 */
export function withShopCategory<T extends { category: string; title: string }>(p: T): T {
  const shop = shopCategoryOf(p.category, p.title);
  return shop && shop !== p.category ? { ...p, category: shop } : p;
}

async function loadMergedCatalog(): Promise<ProductRow[]> {
  // Built-in catalogue chunk and the database query load at the same time.
  const [db] = await Promise.all([fetchDbProducts(), ensureTuyaCatalogLoaded()]);
  initializeMockProductsOnClient();
  const merged = mergeCatalog(MOCK_PRODUCTS as ProductRow[], db);
  return merged.filter((p) => !isCatalogItemDeleted(p.id, p.slug)).map(withShopCategory);
}

/**
 * Storefront catalog = built-in TYSH/hardware + admin Supabase products.
 * Live stock overlays from product_inventory when present.
 */
export async function fetchProducts(opts?: {
  category?: string;
  limit?: number;
  /** Default true — hides drafts (storefront_visible=false); does not hide by image quality. */
  storefrontOnly?: boolean;
}) {
  // Catalogue and live stock in parallel (one round trip instead of two). The stock table is
  // small (one row per product), so it is read whole instead of a very long slug filter.
  const [catalog, inventory] = await Promise.all([loadMergedCatalog(), fetchInventoryMap()]);
  let merged = catalog;
  if (opts?.storefrontOnly !== false) {
    merged = merged.filter((p) => isStorefrontListedProduct(p));
  }
  const storefront = opts?.storefrontOnly !== false;
  // Hide sold-out "In stock" products before the limit is applied.
  const stocked = merged
    .map((p) => applyInventoryToProduct(p, inventory))
    .filter((p) => !storefront || !isSoldOutInStock(p));
  const base = filterByOpts(stocked, opts);
  return base.map((p) => toStorefrontProduct(p));
}

export type HomeProduct = ReturnType<typeof toStorefrontProduct>;

/**
 * Home page sections: rotating mix (changes every few hours), newest admin-added products,
 * and a second mix — no product repeats between sections.
 */
export async function fetchHomeProducts(
  seed = homeRotationSeed(),
): Promise<HomeSections<HomeProduct>> {
  const [catalog, inventory] = await Promise.all([loadMergedCatalog(), fetchInventoryMap()]);
  // Built-in items saved once in admin get a database date too — they are not "new arrivals".
  const builtinSlugs = new Set((MOCK_PRODUCTS as ProductRow[]).map((p) => p.slug));
  const rows = catalog
    .filter((p) => isStorefrontListedProduct(p))
    .map((p) => applyInventoryToProduct(p, inventory))
    .filter((p) => !isSoldOutInStock(p))
    .map((p) => ({
      ...toStorefrontProduct(p),
      created_at: builtinSlugs.has(p.slug) ? null : (p.created_at ?? null),
    }));
  const sections = buildHomeSections(rows, seed);
  const strip = (list: typeof rows): HomeProduct[] =>
    list.map(({ created_at: _c, ...rest }) => rest);
  return {
    featured: strip(sections.featured),
    fresh: strip(sections.fresh),
    forYou: strip(sections.forYou),
    pool: strip(sections.pool),
  };
}

export async function fetchProductBySlug(slug: string) {
  const key = (slug || "").trim();
  if (!key) return null;
  if (isCatalogItemDeleted(null, key)) return null;

  // Product row, live stock and the built-in catalogue all load at the same time.
  const inventoryReady = fetchInventoryMap([key]);
  const catalogReady = ensureTuyaCatalogLoaded();

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .eq("slug", key)
        .maybeSingle();
      if (!error && data) {
        const product = normalizeDbProduct(data as Record<string, unknown>);
        if (!isDemoOrTestProduct(product)) {
          await catalogReady;
          initializeMockProductsOnClient();
          const mock = getMockProductBySlug(key);
          const merged = mock
            ? {
                ...mock,
                ...product,
                description: product.description || mock.description,
                image_url: resolveProductImageUrl(
                  product.slug,
                  product.image_url,
                  product.gallery_urls,
                  mock.image_url,
                ),
                gallery_urls: product.gallery_urls?.length
                  ? product.gallery_urls
                  : mock.gallery_urls,
                specs:
                  product.specs && Object.keys(product.specs).length ? product.specs : mock.specs,
                tags: product.tags?.length ? product.tags : mock.tags,
              }
            : {
                ...product,
                image_url: resolveProductImageUrl(
                  product.slug,
                  product.image_url,
                  product.gallery_urls,
                ),
              };
          if (!isStorefrontListedProduct(merged)) return null;
          const inventory = await inventoryReady;
          // Direct links still open; a sold-out item shows "Out of stock" with no cart buttons.
          return withShopCategory(applyInventoryToProduct(merged, inventory));
        }
      }
    } catch (err) {
      console.warn("Supabase product-by-slug failed:", err);
    }
  }

  await catalogReady;
  initializeMockProductsOnClient();
  const product = getMockProductBySlug(key);
  if (!product || isDemoOrTestProduct(product)) return null;
  if (!isStorefrontListedProduct(product)) return null;
  const inventory = await inventoryReady;
  return withShopCategory(applyInventoryToProduct(product, inventory));
}

export async function fetchRelatedProducts(category: string, excludeId: string, limit = 4) {
  const merged = await loadMergedCatalog();
  const related = merged
    .filter(
      (p) =>
        p.id !== excludeId &&
        !isDemoOrTestProduct(p) &&
        isStorefrontListedProduct(p) &&
        productInCategory(p, category),
    )
    .slice(0, limit * 3);
  await ensureInventoryForProducts(related);
  const inventory = await fetchInventoryMap(related.map((p) => p.slug));
  return related
    .map((p) => applyInventoryToProduct(p, inventory))
    .filter((p) => !isSoldOutInStock(p))
    .slice(0, limit)
    .map((p) => toStorefrontProduct(p));
}

export async function upsertProduct(
  payload: Partial<ProductRow> & { title: string; category: string },
) {
  await ensureTuyaCatalogLoaded();
  const { id, availability, ...rest } = payload;
  const slug =
    payload.slug ??
    payload.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const fullLocal: ProductRow = {
    id: id || `user-${Date.now()}`,
    title: payload.title,
    slug,
    description: payload.description || "",
    category: payload.category,
    price_pkr: Number(payload.price_pkr) || 0,
    stock: Number(payload.stock) || 0,
    image_url: payload.image_url || "",
    manufacturer: payload.manufacturer || "",
    discount_pct: Number(payload.discount_pct) || 0,
    availability: (availability || "in_stock") as any,
    rating: payload.rating || 4.5,
    gallery_urls: payload.gallery_urls || [],
    specs: payload.specs || {},
    tags: payload.tags || [],
  };

  saveLocalProduct(fullLocal);

  if (!isSupabaseConfigured()) {
    return fullLocal.id;
  }

  try {
    await upsertInventoryStock(slug, Number(payload.stock) || 0);
  } catch (err) {
    console.warn("Inventory upsert:", err);
  }

  try {
    const row = {
      ...rest,
      slug,
      gallery_urls: rest.gallery_urls ?? undefined,
      specs: rest.specs ?? undefined,
      storefront_visible: payload.storefront_visible !== false,
      market_refs: payload.market_refs ?? undefined,
      // Editorial JSON is only written by the admin editor, never by imports.
      editorial: undefined,
      publish_status: undefined,
      publish_at: undefined,
      ...(availability
        ? { availability: availability as "in_stock" | "on_demand" | "coming_soon" | "obsolete" }
        : {}),
      ...(id && !String(id).startsWith("mock-") && !String(id).startsWith("user-") && isUuid(id)
        ? { id }
        : {}),
    };

    const { data, error } = await supabase
      .from("products")
      .upsert(row, { onConflict: "slug" })
      .select("id")
      .maybeSingle();

    if (error) {
      console.warn("Supabase upsert product error:", error);
      throw error;
    }
    if (!data?.id) {
      throw new Error("Product was not saved (0 rows). Check admin login / RLS.");
    }
    return data.id;
  } catch (err) {
    console.warn("Supabase upsert product fallback:", err);
  }
  return fullLocal.id;
}

function isUuid(id: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export type CatalogEnrichmentRow = {
  slug: string;
  title: string;
  category: string;
  manufacturer: string;
  model: string;
  price_pkr: number;
  image_url: string;
  gallery_urls: string;
  visible_on_store: "yes" | "no";
  image_issue: StorefrontImageIssue;
  competitor_url: string;
  competitor_price_pkr: string;
  competitor_name: string;
};

/** Admin: full merged catalog for CSV enrichment (images, prices, competitor refs). */
export async function fetchCatalogEnrichmentReport(): Promise<CatalogEnrichmentRow[]> {
  const merged = await loadMergedCatalog();
  return merged
    .filter((p) => !isDemoOrTestProduct(p))
    .map((p) => ({
      slug: p.slug,
      title: p.title,
      category: p.category,
      manufacturer: p.manufacturer ?? "",
      model: String(p.specs?.Model ?? p.specs?.model ?? ""),
      price_pkr: Number(p.price_pkr) || 0,
      image_url: p.image_url ?? "",
      gallery_urls: (p.gallery_urls ?? []).join("; "),
      visible_on_store: isStorefrontListedProduct(p) ? "yes" : "no",
      image_issue: hasStorefrontQualityImage(p) ? "ok" : storefrontImageIssue(p),
      competitor_url: p.market_refs?.competitor_url ?? "",
      competitor_price_pkr:
        p.market_refs?.competitor_price_pkr != null
          ? String(p.market_refs.competitor_price_pkr)
          : "",
      competitor_name: p.market_refs?.competitor_name ?? "",
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

export async function deleteProduct(id: string) {
  deleteLocalProduct(id);
  if (isSupabaseConfigured()) {
    try {
      if (isUuid(id)) {
        await supabase.from("products").delete().eq("id", id);
      }
      await supabase.from("products").delete().eq("slug", id);
    } catch (e) {
      console.warn("Supabase delete product fallback:", e);
    }
  }
}
