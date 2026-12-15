import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { ensureWriteSession, isSessionExpiryError } from "@/lib/auth-session";
import { customerProductDescription } from "@/lib/catalog-description";
import { fmtPKR, CATEGORY_CATALOG } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ProductSeoPanel,
  getProductSeoAnalysis,
  scoreTone,
} from "@/components/admin/ProductSeoPanel";
import { ProductDetailsFaqPanel } from "@/components/admin/ProductDetailsFaqPanel";
import { RichContentEditor } from "@/components/admin/RichContentEditor";
import { ImagePickField } from "@/components/admin/MediaLibrary";
import { ProductCategoriesPanel } from "@/components/admin/ProductCategoriesPanel";
import { Switch } from "@/components/ui/switch";
import {
  DEFAULT_PRODUCT_EDITORIAL,
  normalizeProductEditorial,
  normalizePublishStatus,
  readStoredEditorial,
  EDITORIAL_FALLBACK_KEY,
  type ProductEditorial,
  type ProductPublishStatus,
} from "@/lib/product-editorial";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DashboardPageHeader, ResponsiveScroll } from "@/components/site/PageLayout";
import { toast } from "sonner";
import { mergeProductsWithInventory, upsertInventoryStock } from "@/lib/inventory";
import {
  QuickAvailabilitySelect,
  QuickNumberField,
  type QuickEditPatch,
} from "@/components/admin/ProductQuickEdit";
import { CATALOG_QUERY_VERSION } from "@/lib/catalog-version";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ExternalLink,
  ImageOff,
  Package,
  AlertTriangle,
  Tag,
  Warehouse,
  ChevronLeft,
  ChevronRight,
  X,
  Flame,
  Star,
  Eye,
  FileDown,
  Info,
  MoreHorizontal,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { StatCard } from "@/components/dashboard/StatCard";
import { optimizeProductImageUrl } from "@/lib/product-image";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  MOCK_PRODUCTS,
  saveLocalProduct,
  deleteLocalProduct,
  initializeMockProductsOnClient,
  syncServerProducts,
  isCatalogItemDeleted,
  readEditedProducts,
} from "@/lib/mock-products";
import { MultiImageOptimizerUploader } from "@/components/ui/ImageOptimizerUploader";
import { fetchCatalogEnrichmentReport } from "@/api/products";
import {
  hasStorefrontQualityImage,
  isInShopCategories,
  isSoldOutInStock,
  isStorefrontListedProduct,
} from "@/lib/storefront-visibility";
import type { ProductRow } from "@/types/commerce";
import { TechnicalSpecsEditor, TechSpecItem } from "@/components/product/TechnicalSpecsEditor";
import { ProductImportModal } from "@/components/admin/ProductImportModal";
import { RehostPhotosCard } from "@/components/admin/RehostPhotosCard";
import {
  FEATURED_TAG,
  HOT_SELLING_TAG,
  hasProductTag,
  toggleProductTag,
} from "@/lib/product-merch-tags";

export const Route = createFileRoute("/admin/products")({ component: AdminProducts });

type Form = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  price_pkr: number | "";
  stock: number | "";
  image_url: string;
  gallery_urls: string[];
  manufacturer: string;
  discount_pct: number | "";
  availability: string;
  protocol: string;
  power: string;
  ecosystem: string;
  tags: string;
  customSpecs: TechSpecItem[];
  editorial: ProductEditorial;
  publish_status: ProductPublishStatus;
  /** datetime-local value (site time), empty = now */
  publish_at: string;
  created_at?: string;
  updated_at?: string;
};

function fmtDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? "—"
    : d.toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" });
}

function autoSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const PUBLISH_COLUMNS = ["editorial", "publish_status", "publish_at"] as const;

function toLocalInput(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Supabase error when the editorial migration has not been applied yet. */
function isMissingEditorialColumn(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err ?? "");
  return PUBLISH_COLUMNS.some((c) => msg.includes(c)) || /PGRST204|schema cache/i.test(msg);
}

const EMPTY: Form = {
  title: "",
  slug: "",
  description: "",
  category: "Components",
  price_pkr: "",
  stock: 50,
  image_url: "",
  gallery_urls: [],
  manufacturer: "",
  discount_pct: "",
  availability: "in_stock",
  protocol: "Zigbee 3.0",
  power: "12V DC / Battery",
  ecosystem: "Tuya Smart / Smart Life",
  tags: "zigbee, smart-home",
  customSpecs: [
    { key: "Working Temperature", value: "-10°C to 55°C" },
    { key: "Operating Voltage", value: "12V DC / 3V Battery" },
    { key: "Warranty", value: "12 months manufacturer" },
  ],
  editorial: DEFAULT_PRODUCT_EDITORIAL,
  publish_status: "published",
  publish_at: "",
};

const AVAIL_LABELS: Record<string, { label: string; className: string }> = {
  in_stock: {
    label: "In stock",
    className: "bg-emerald-500/10 text-emerald-700 border-emerald-500/20",
  },
  on_demand: { label: "On demand", className: "bg-sky-500/10 text-sky-700 border-sky-500/20" },
  coming_soon: {
    label: "Coming soon",
    className: "bg-amber-500/10 text-amber-700 border-amber-500/20",
  },
  obsolete: { label: "Obsolete", className: "bg-muted text-muted-foreground border-border" },
};

function withTimeout<T>(promise: any, ms = 12000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Request timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (res: any) => {
        clearTimeout(timer);
        resolve(res);
      },
      (err: any) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function isDbProductId(id?: string | null) {
  if (!id) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

function invalidateStorefrontCatalog(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: ["admin-products"] });
  qc.invalidateQueries({ queryKey: ["vendor-products"] });
  qc.invalidateQueries({ queryKey: ["products"] });
  qc.invalidateQueries({ queryKey: ["home-products"] });
  qc.invalidateQueries({ queryKey: ["all-products"] });
  qc.invalidateQueries({ queryKey: ["product"] });
  qc.invalidateQueries({ queryKey: ["related"] });
  // Versioned catalog keys used by the public storefront
  qc.invalidateQueries({ queryKey: ["products", CATALOG_QUERY_VERSION] });
  qc.invalidateQueries({ queryKey: ["home-products", CATALOG_QUERY_VERSION] });
  qc.invalidateQueries({ queryKey: ["product", CATALOG_QUERY_VERSION] });
  qc.invalidateQueries({ queryKey: ["related", CATALOG_QUERY_VERSION] });
}

const isCustomSpec = ([k]: [string, any]) => k !== "protocol" && k !== "power" && k !== "ecosystem";

const PAGE_SIZE = 20;
const LOW_STOCK_QTY = 15;
const PRODUCT_DRAFT_KEY = "sz-admin-product-draft";

function readProductDraft(): { open: boolean; form: Form } | null {
  try {
    const raw = sessionStorage.getItem(PRODUCT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { open?: boolean; form?: Partial<Form> };
    if (!parsed?.form || typeof parsed.form !== "object") return null;
    return {
      open: Boolean(parsed.open),
      form: {
        ...EMPTY,
        ...parsed.form,
        gallery_urls: Array.isArray(parsed.form.gallery_urls) ? parsed.form.gallery_urls : [],
        customSpecs: Array.isArray(parsed.form.customSpecs)
          ? parsed.form.customSpecs
          : EMPTY.customSpecs,
        editorial: normalizeProductEditorial(parsed.form.editorial),
        publish_status: normalizePublishStatus(parsed.form.publish_status),
        publish_at: typeof parsed.form.publish_at === "string" ? parsed.form.publish_at : "",
      },
    };
  } catch {
    return null;
  }
}

function writeProductDraft(open: boolean, form: Form) {
  try {
    if (!open) {
      sessionStorage.removeItem(PRODUCT_DRAFT_KEY);
      return;
    }
    sessionStorage.setItem(PRODUCT_DRAFT_KEY, JSON.stringify({ open, form }));
  } catch {
    /* sessionStorage can be blocked */
  }
}

function listPrice(price: number, discount: number): number | null {
  if (!discount || discount <= 0 || discount >= 100) return null;
  return Math.round(price / (1 - discount / 100));
}

type CatalogRow = {
  id: string;
  title: string;
  slug?: string;
  description?: string;
  category?: string;
  price_pkr?: number;
  stock?: number;
  image_url?: string;
  gallery_urls?: string[];
  manufacturer?: string;
  discount_pct?: number;
  availability?: string;
  specs?: Record<string, string>;
};

function ProductViewDialog({
  product,
  onClose,
  onEdit,
}: {
  product: CatalogRow | null;
  onClose: () => void;
  onEdit: () => void;
}) {
  const images = [
    ...new Set(
      [product?.image_url, ...(product?.gallery_urls ?? [])].filter((url): url is string =>
        Boolean(url),
      ),
    ),
  ];
  const [active, setActive] = useState(0);
  useEffect(() => {
    setActive(0);
  }, [product?.id]);
  const specs =
    product?.specs && typeof product.specs === "object" ? Object.entries(product.specs) : [];
  const avail = AVAIL_LABELS[product?.availability || "in_stock"] ?? AVAIL_LABELS.in_stock;
  const original = product
    ? listPrice(Number(product.price_pkr), Number(product.discount_pct))
    : null;
  const current = images[active] || images[0];

  return (
    <Dialog
      open={Boolean(product)}
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        {product ? (
          <>
            <DialogHeader>
              <DialogTitle className="text-xl pr-8">{product.title}</DialogTitle>
              <p className="text-sm text-muted-foreground font-mono">
                {product.slug || product.id}
              </p>
            </DialogHeader>
            <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_1fr] md:items-start">
              <div className="space-y-2">
                <div className="rounded-lg border bg-slate-50 overflow-hidden h-56 md:h-64 flex items-center justify-center">
                  {current ? (
                    <img src={current} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <ImageOff className="h-8 w-8 text-muted-foreground/40" />
                  )}
                </div>
                {images.length > 1 ? (
                  <div className="flex gap-2 overflow-x-auto">
                    {images.map((url, i) => (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setActive(i)}
                        className={cn(
                          "h-14 w-14 shrink-0 rounded-md border overflow-hidden bg-white",
                          i === active && "ring-2 ring-[#FF7A00]",
                        )}
                      >
                        <img
                          src={optimizeProductImageUrl(url, "thumb")}
                          alt=""
                          className="h-full w-full object-contain"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="space-y-3 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-black tabular-nums text-[#0B192C]">
                    {fmtPKR(Number(product.price_pkr))}
                  </span>
                  {original ? (
                    <span className="text-slate-400 line-through">{fmtPKR(original)}</span>
                  ) : null}
                  <span
                    className={cn(
                      "text-[11px] rounded-full px-2.5 py-0.5 border font-semibold",
                      avail.className,
                    )}
                  >
                    {avail.label}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    Stock {product.stock ?? "—"}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {product.manufacturer || "SmartZone"} · {product.category}
                </p>
                {specs.length > 0 ? (
                  <dl className="grid grid-cols-1 gap-y-1.5 text-sm">
                    {specs.map(([key, value]) => (
                      <div
                        key={key}
                        className="flex justify-between gap-3 border-b border-slate-100 py-1"
                      >
                        <dt className="text-muted-foreground">{key}</dt>
                        <dd className="font-medium text-right text-[#0B192C]">{String(value)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            </div>
            {product.description ? (
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{product.description}</p>
            ) : null}
            <Button type="button" className="bg-[#0B192C] hover:bg-[#0F2C59]" onClick={onEdit}>
              <Pencil className="h-4 w-4 mr-1.5" /> Edit this SKU
            </Button>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AdminProducts() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>(EMPTY);
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("all");
  const [filterAvail, setFilterAvail] = useState("all");
  const [filterStock, setFilterStock] = useState<"all" | "low">("all");
  const [filterShop, setFilterShop] = useState<"all" | "live" | "hidden">("all");
  const [exporting, setExporting] = useState(false);
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<CatalogRow | null>(null);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [editorTab, setEditorTab] = useState("content");

  const seoProduct = {
    title: form.title,
    slug: form.slug || autoSlug(form.title),
    description: form.description,
    image_url: form.image_url,
    price_pkr: form.price_pkr,
    availability: form.availability,
    manufacturer: form.manufacturer,
    category: form.category,
    sku: form.editorial.card.sku,
  };
  const seoInfo = getProductSeoAnalysis(seoProduct, form.editorial);
  const oldPriceValue = (() => {
    const price = Number(form.price_pkr) || 0;
    const pct = Number(form.discount_pct) || 0;
    return price > 0 && pct > 0 && pct < 100 ? Math.round(price / (1 - pct / 100)) : "";
  })();

  const setEditorial = (patch: (e: ProductEditorial) => ProductEditorial) =>
    setForm((prev) => ({ ...prev, editorial: patch(prev.editorial) }));
  const setCommerce = (patch: Partial<ProductEditorial["commerce"]>) =>
    setEditorial((e) => ({ ...e, commerce: { ...e.commerce, ...patch } }));

  const toggleMerch = async (product: any, tag: string) => {
    const enabled = !hasProductTag(product.tags, tag);
    const nextTags = toggleProductTag(product.tags, tag, enabled);
    const updated = { ...product, tags: nextTags };
    saveLocalProduct(updated);
    if (isSupabaseConfigured()) {
      try {
        const targetId = isDbProductId(product.id)
          ? product.id
          : (await supabase.from("products").select("id").eq("slug", product.slug).maybeSingle())
              .data?.id;
        if (!targetId) throw new Error("Product not in database yet — open and Save once first");
        const { data, error } = await withTimeout<any>(
          supabase
            .from("products")
            .update({ tags: nextTags })
            .eq("id", targetId)
            .select("id")
            .maybeSingle(),
          12000,
        );
        if (error) throw error;
        if (!data?.id) throw new Error("Tag update blocked — sign in as admin and retry");
      } catch (err: any) {
        toast.error(err?.message || "Could not update tags in database");
        return;
      }
    }
    toast.success(
      enabled
        ? tag === FEATURED_TAG
          ? "Marked as Featured"
          : "Marked as Hot selling"
        : tag === FEATURED_TAG
          ? "Removed from Featured"
          : "Removed from Hot selling",
    );
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };

  /** Save price / stock / stock status straight from the list, without opening the editor. */
  const quickUpdate = async (product: any, patch: QuickEditPatch): Promise<boolean> => {
    const slug = String(product.slug || "").trim();
    if (!slug) {
      toast.error("This product has no web address yet — open it and save once.");
      return false;
    }
    if (isSupabaseConfigured()) {
      try {
        await ensureWriteSession();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Sign in again, then retry.");
        return false;
      }
    }
    const fields: QuickEditPatch = { ...patch };
    try {
      if (patch.stock !== undefined) await upsertInventoryStock(slug, patch.stock);
      if (isSupabaseConfigured()) {
        const targetId = isDbProductId(product.id)
          ? product.id
          : (await supabase.from("products").select("id").eq("slug", slug).maybeSingle()).data
              ?.id;
        let result: any;
        if (targetId) {
          result = await withTimeout<any>(
            supabase.from("products").update(fields).eq("id", targetId).select("id").maybeSingle(),
            12000,
          );
        } else {
          // Built-in catalogue item: create its database row with everything it shows today.
          const row = {
            title: product.title,
            slug,
            description: product.description ?? null,
            category: product.category || "Components",
            price_pkr: Number(product.price_pkr) || 0,
            stock: Number(product.stock) || 0,
            manufacturer: product.manufacturer ?? null,
            discount_pct: Number(product.discount_pct) || 0,
            image_url: product.image_url ?? null,
            gallery_urls: product.gallery_urls ?? [],
            availability: product.availability || "in_stock",
            specs: product.specs ?? {},
            tags: product.tags ?? [],
            storefront_visible: product.storefront_visible !== false,
            ...fields,
          };
          result = await withTimeout<any>(
            supabase.from("products").upsert(row, { onConflict: "slug" }).select("id").maybeSingle(),
            12000,
          );
        }
        if (result?.error) throw result.error;
        if (!result?.data?.id) throw new Error("Change blocked — sign in as admin and retry");
      }
    } catch (err: any) {
      toast.error(
        isSessionExpiryError(err)
          ? "Your login expired. Sign in again, then retry."
          : err?.code === "42501"
            ? "This account is not allowed to change products (admin login required)."
            : err?.message || "Could not save the change",
      );
      return false;
    }
    saveLocalProduct({ ...product, ...fields, updated_at: new Date().toISOString() });
    qc.setQueryData(["admin-products"], (old: any) =>
      Array.isArray(old)
        ? old.map((p: any) => (p.slug === slug ? { ...p, ...fields } : p))
        : old,
    );
    qc.invalidateQueries({ queryKey: ["products"] });
    toast.success(
      patch.price_pkr !== undefined
        ? `Price updated to ${fmtPKR(patch.price_pkr)}`
        : patch.stock !== undefined
          ? `Stock updated to ${patch.stock}`
          : "Stock status updated",
    );
    return true;
  };

  const { data, isLoading } = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      initializeMockProductsOnClient();
      await syncServerProducts();
      let list: typeof MOCK_PRODUCTS = [...MOCK_PRODUCTS];
      if (isSupabaseConfigured()) {
        try {
          const { data, error } = await withTimeout<any>(
            supabase.from("products").select("*").order("updated_at", { ascending: false }),
            12000,
          );
          if (!error && Array.isArray(data) && data.length > 0) {
            // DB wins by slug/id – never keep a stale mock-* row when a live row exists
            const dbBySlug = new Map(data.map((d: any) => [d.slug, d]));
            const localOnly = MOCK_PRODUCTS.filter(
              (lp) => !dbBySlug.has(lp.slug) && !data.some((d: any) => d.id === lp.id),
            );
            list = [...data, ...localOnly] as typeof MOCK_PRODUCTS;
          }
        } catch {
          /* fallback */
        }
      }

      // Filter out permanently deleted products so deletions persist across reloads
      const activeList = list.filter((p) => !isCatalogItemDeleted(p.id, p.slug));

      // Overlay any local edits to ensure immediate & offline persistence
      const editedMap = readEditedProducts();
      const finalList = activeList.map((p) => {
        const key = (p.slug || p.id || "").toLowerCase();
        const override = editedMap[key] || (p.id ? editedMap[p.id.toLowerCase()] : undefined);
        if (!override) return p;
        const dbTime = Date.parse(String((p as ProductRow).updated_at ?? ""));
        const localTime = Date.parse(String((override as ProductRow).updated_at ?? ""));
        const inDb = isDbProductId(p.id);
        // A DB row that was saved after (or without a timestamp on) the local copy wins.
        if (
          inDb &&
          (!Number.isFinite(localTime) || (Number.isFinite(dbTime) && dbTime >= localTime))
        ) {
          return p;
        }
        const merged: Record<string, unknown> = { ...p };
        for (const [k, v] of Object.entries(override)) {
          const blank = v === null || v === undefined || (typeof v === "string" && !v.trim());
          if (!blank) merged[k] = v;
        }
        return merged as typeof p;
      });

      // Live first-come stock overlay (product_inventory by slug)
      return mergeProductsWithInventory(finalList);
    },
    refetchOnWindowFocus: false,
  });

  /** Photos already used on products — offered in the media library picker. */
  const productImageUrls = useMemo(() => {
    const urls = new Set<string>();
    for (const p of (data ?? []) as ProductRow[]) {
      if (p.image_url && /^https:/i.test(p.image_url)) urls.add(p.image_url);
      for (const g of p.gallery_urls ?? []) if (/^https:/i.test(g)) urls.add(g);
    }
    return [...urls].slice(0, 400);
  }, [data]);
  /** Categories already used on products (incl. custom ones added in the editor). */
  const usedCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of (data ?? []) as ProductRow[]) {
      if (p.category) set.add(p.category);
      for (const c of p.editorial?.commerce?.extraCategories ?? []) set.add(c);
    }
    return [...set];
  }, [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter((p) => {
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q) &&
        !(p.manufacturer ?? "").toLowerCase().includes(q)
      )
        return false;
      if (filterCat !== "all" && p.category !== filterCat) return false;
      if (filterAvail !== "all" && p.availability !== filterAvail) return false;
      if (filterStock === "low" && !(Number(p.stock) < LOW_STOCK_QTY)) return false;
      const row = p as ProductRow;
      if (filterShop === "live" && !hasStorefrontQualityImage(row)) return false;
      if (filterShop === "hidden" && hasStorefrontQualityImage(row)) return false;
      return true;
    });
  }, [data, search, filterCat, filterAvail, filterStock, filterShop]);

  useEffect(() => {
    setPage(1);
  }, [search, filterCat, filterAvail, filterStock]);

  useEffect(() => {
    const draft = readProductDraft();
    if (draft?.open) {
      setForm(draft.form);
      setOpen(true);
    }
    setDraftHydrated(true);
  }, []);

  useEffect(() => {
    if (!draftHydrated) return;
    writeProductDraft(open, form);
  }, [draftHydrated, open, form]);

  const stats = useMemo(() => {
    const list = data ?? [];
    return {
      total: list.length,
      inStock: list.filter((p) => p.availability === "in_stock").length,
      lowStock: list.filter((p) => Number(p.stock) < LOW_STOCK_QTY).length,
      onSale: list.filter((p) => Number(p.discount_pct) > 0).length,
      needsBetterImage: list.filter((p) => !hasStorefrontQualityImage(p as ProductRow)).length,
    };
  }, [data]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const filtersOn =
    filterCat !== "all" ||
    filterAvail !== "all" ||
    filterStock !== "all" ||
    filterShop !== "all" ||
    search.trim();

  const exportEnrichmentCsv = async () => {
    setExporting(true);
    try {
      const rows = await fetchCatalogEnrichmentReport();
      const headers = [
        "slug",
        "title",
        "category",
        "manufacturer",
        "model",
        "price_pkr",
        "image_url",
        "gallery_urls",
        "visible_on_store",
        "image_issue",
        "competitor_url",
        "competitor_price_pkr",
        "competitor_name",
      ] as const;
      const lines = [
        headers.join(","),
        ...rows.map((r) =>
          headers.map((h) => `"${String(r[h] ?? "").replace(/"/g, '""')}"`).join(","),
        ),
      ];
      const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `smartzone-catalog-enrichment-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} products that need a better photo`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const allCategories = useMemo(
    () => [...new Set((data ?? []).map((p) => p.category))].sort(),
    [data],
  );

  const fillForm = (p: (typeof filtered)[number]) => {
    // Always open the latest saved data — never a stale unsaved draft of this product.
    writeProductDraft(false, EMPTY);
    const specs = (p.specs && typeof p.specs === "object" ? p.specs : {}) as Record<string, string>;
    // Local edits carry `editorial` directly; DB rows use the column or the market_refs fallback.
    const stored =
      (p as ProductRow).editorial && typeof (p as ProductRow).editorial === "object"
        ? {
            editorial: normalizeProductEditorial((p as ProductRow).editorial),
            publish_status: normalizePublishStatus((p as ProductRow).publish_status),
            publish_at: (p as ProductRow).publish_at ?? null,
          }
        : readStoredEditorial(p as unknown as Record<string, unknown>);
    const tags = Array.isArray(p.tags) ? p.tags : [];
    const protocol =
      specs.protocol || tags.find((t) => /zigbee|wifi|matter|bluetooth|lora|z-wave/i.test(t)) || "";
    setForm({
      id: p.id,
      title: p.title || "",
      slug: p.slug || "",
      // Same customer-facing text the storefront shows (drops the catalogue FOB note).
      description: customerProductDescription(p.description, p.category),
      category: p.category || "Components",
      price_pkr: p.price_pkr ?? "",
      stock: p.stock ?? 50,
      image_url: p.image_url || "",
      gallery_urls: p.gallery_urls || [],
      manufacturer: p.manufacturer || "",
      discount_pct: p.discount_pct ?? "",
      availability: p.availability || "in_stock",
      protocol,
      power: specs.power || "",
      ecosystem: specs.ecosystem || "",
      tags: tags.join(", "),
      customSpecs: Object.entries(specs)
        .filter(isCustomSpec)
        .map(([key, value]) => ({ key, value: String(value) })),
      editorial: stored.editorial,
      publish_status:
        (p as ProductRow).storefront_visible === false ? "draft" : stored.publish_status,
      publish_at: toLocalInput(stored.publish_at),
      created_at: (p as ProductRow).created_at,
      updated_at: (p as ProductRow).updated_at,
    });
    setEditorTab("content");
    setOpen(true);
  };

  const save = async (opts?: { view?: boolean }) => {
    if (!form.title.trim()) return toast.error("Title is required");
    setSaving(true);
    try {
      // Empty price = quote-only product ("Get a quote" instead of "Add to cart").
      const parsedPrice = form.price_pkr === "" ? 0 : Number(form.price_pkr);
      if (isNaN(parsedPrice) || parsedPrice < 0) {
        toast.error("Price must be a positive number, or empty for quote-only products");
        return;
      }

      // Empty box = 0 units (it used to silently become 50, so clearing stock never saved).
      const parsedStock = Math.max(
        0,
        Math.floor(typeof form.stock === "number" ? form.stock : Number(form.stock) || 0),
      );

      const parsedDiscount =
        typeof form.discount_pct === "number" ? form.discount_pct : Number(form.discount_pct) || 0;

      const slug =
        form.slug.trim() ||
        form.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");

      const specsObj: Record<string, string> = {};
      if (form.protocol.trim()) specsObj.protocol = form.protocol.trim();
      if (form.power.trim()) specsObj.power = form.power.trim();
      if (form.ecosystem.trim()) specsObj.ecosystem = form.ecosystem.trim();
      (form.customSpecs || []).forEach((item) => {
        if (item.key.trim() && item.value.trim()) {
          specsObj[item.key.trim()] = item.value.trim();
        }
      });

      const tagsArr = form.tags
        ? form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const payload = {
        title: form.title.trim(),
        slug,
        description: form.description.trim() || null,
        category: form.category || "Components",
        price_pkr: parsedPrice,
        stock: parsedStock,
        manufacturer: form.manufacturer.trim() || null,
        discount_pct: parsedDiscount,
        image_url: form.image_url.trim() || null,
        gallery_urls: form.gallery_urls || [],
        availability: (form.availability || "in_stock") as
          "in_stock" | "on_demand" | "coming_soon" | "obsolete",
        specs: specsObj,
        tags: tagsArr,
      };

      const publishAtIso = form.publish_at ? new Date(form.publish_at).toISOString() : null;
      const publishStatus: ProductPublishStatus =
        form.publish_status === "published" && publishAtIso && Date.parse(publishAtIso) > Date.now()
          ? "scheduled"
          : form.publish_status;
      if (publishStatus === "scheduled" && !publishAtIso) {
        toast.error("Pick a publish date for a scheduled product");
        return;
      }
      const editorial = normalizeProductEditorial(form.editorial);
      const fullPayload = {
        ...payload,
        storefront_visible: publishStatus !== "draft",
        editorial,
        publish_status: publishStatus,
        publish_at: publishAtIso,
      };
      let editorialSaved = true;

      /** Before the editorial migration: keep SEO/FAQ/publish data inside market_refs (JSONB). */
      const legacyPayload = async (match: { id?: string; slug: string }) => {
        const { editorial: _e, publish_status: _s, publish_at: _a, ...legacy } = fullPayload;
        let refs: Record<string, unknown> = {};
        try {
          const base = supabase.from("products").select("market_refs");
          const { data: current } = await (
            match.id ? base.eq("id", match.id) : base.eq("slug", match.slug)
          ).maybeSingle();
          const raw = (current as { market_refs?: unknown } | null)?.market_refs;
          if (raw && typeof raw === "object" && !Array.isArray(raw)) {
            refs = raw as Record<string, unknown>;
          }
        } catch {
          /* keep empty refs */
        }
        return {
          ...legacy,
          market_refs: {
            ...refs,
            [EDITORIAL_FALLBACK_KEY]: {
              editorial,
              publish_status: publishStatus,
              publish_at: publishAtIso,
            },
          },
        };
      };

      let savedId = form.id || `user-${Date.now()}`;
      let savedAt = new Date().toISOString();
      let dbFailReason = "";
      let dbSynced = !isSupabaseConfigured();

      // 0. A long-open admin tab may hold an expired login → writes go out anonymously.
      if (isSupabaseConfigured()) {
        try {
          await ensureWriteSession();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Sign in again, then save.", {
            duration: 12000,
          });
          return;
        }
      }

      // 1. Live inventory (first-come source of truth by slug)
      try {
        await upsertInventoryStock(slug, parsedStock);
      } catch (err) {
        console.warn("Inventory upsert failed:", err);
      }

      // 2. Persist to Supabase products (source of truth for storefront)
      if (isSupabaseConfigured()) {
        try {
          if (isDbProductId(form.id)) {
            // Existing database SKU: update by primary key ID so slug or title edits don't conflict
            const first = await withTimeout<any>(
              supabase
                .from("products")
                .update(fullPayload)
                .eq("id", form.id as string)
                .select("id, slug, updated_at")
                .maybeSingle(),
              15000,
            );
            let { data: updated, error } = first;
            if (error && isMissingEditorialColumn(error)) {
              editorialSaved = false;
              const legacy = await legacyPayload({ id: form.id, slug });
              ({ data: updated, error } = await withTimeout<any>(
                supabase
                  .from("products")
                  .update(legacy)
                  .eq("id", form.id as string)
                  .select("id, slug, updated_at")
                  .maybeSingle(),
                15000,
              ));
            }
            if (error) throw error;
            if (updated?.id) {
              savedId = updated.id;
              if (updated.updated_at) savedAt = String(updated.updated_at);
              dbSynced = true;
            } else {
              dbFailReason =
                "The database refused the change (no row updated). Sign in with an admin account and try again.";
            }
          } else {
            // New SKU or built-in item being pushed to database
            const first = await withTimeout<any>(
              supabase
                .from("products")
                .upsert(fullPayload, { onConflict: "slug" })
                .select("id, slug, updated_at")
                .maybeSingle(),
              15000,
            );
            let { data: saved, error } = first;
            if (error && isMissingEditorialColumn(error)) {
              editorialSaved = false;
              const legacy = await legacyPayload({ slug });
              ({ data: saved, error } = await withTimeout<any>(
                supabase
                  .from("products")
                  .upsert(legacy, { onConflict: "slug" })
                  .select("id, slug, updated_at")
                  .maybeSingle(),
                15000,
              ));
            }
            if (error) throw error;
            if (saved?.id) {
              savedId = saved.id;
              if (saved.updated_at) savedAt = String(saved.updated_at);
              dbSynced = true;
            } else {
              dbFailReason =
                "The database refused the new product. Sign in with an admin account and try again.";
            }
          }
        } catch (err: any) {
          console.warn("Supabase product save warning:", err);
          dbFailReason = isSessionExpiryError(err)
            ? "Your login expired. Sign in again, then save."
            : err?.code === "42501"
              ? "This account is not allowed to change products (admin login required)."
              : err?.code === "23505"
                ? "Another product already uses this URL slug. Change the slug and save again."
                : err?.message || "Could not reach the database.";
        }
      }

      if (!editorialSaved && dbSynced) {
        console.info(
          "Editorial columns missing — SEO/FAQ/publish settings stored in products.market_refs.__editorial",
        );
      }

      const localProduct = {
        ...fullPayload,
        id: savedId,
        updated_at: savedAt,
        rating: (form as any).rating ?? null,
        gallery_urls: form.gallery_urls || [],
      };
      // Only mirror locally once the database accepted it — otherwise the admin list
      // would show edits that are not live.
      if (dbSynced || !isSupabaseConfigured()) saveLocalProduct(localProduct as any);

      if (!dbSynced && isSupabaseConfigured()) {
        // Keep the editor open — the change is NOT live on smartzone.pk yet.
        toast.error(`Not saved to smartzone.pk: ${dbFailReason || "unknown database error"}`, {
          duration: 12000,
        });
        return;
      }
      toast.success(form.id ? "Saved — live on smartzone.pk" : "Product created on smartzone.pk");
      setOpen(false);
      setForm(EMPTY);
      setEditorTab("content");
      invalidateStorefrontCatalog(qc);
      if (opts?.view && publishStatus !== "draft") {
        // Fresh query string → bypasses the edge copy so the admin sees the edit at once.
        window.open(`/products/${slug}?v=${Date.now()}`, "_blank", "noopener");
      }
    } finally {
      setSaving(false);
    }
  };

  const del = async (id: string) => {
    const match = (data ?? []).find((p) => p.id === id || p.slug === id);
    const targetId = match?.id || id;
    const targetSlug = match?.slug;

    // 1. Permanently delete from local storage & in-memory catalog
    deleteLocalProduct(targetId);
    if (targetSlug && targetSlug !== targetId) {
      deleteLocalProduct(targetSlug);
    }

    // 2. If Supabase is configured, delete by ID and by slug
    if (isSupabaseConfigured()) {
      try {
        if (isDbProductId(targetId)) {
          const { error } = await withTimeout<any>(
            supabase.from("products").delete().eq("id", targetId),
            12000,
          );
          if (error) console.warn("Supabase delete by id error:", error);
        }
        if (targetSlug) {
          const { error } = await withTimeout<any>(
            supabase.from("products").delete().eq("slug", targetSlug),
            12000,
          );
          if (error) console.warn("Supabase delete by slug error:", error);
        }
      } catch (err: any) {
        console.warn("Supabase delete warning:", err);
      }
    }
    toast.success("Product deleted successfully");
    invalidateStorefrontCatalog(qc);
  };

  const start = filtered.length ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const end = Math.min(safePage * PAGE_SIZE, filtered.length);

  return (
    <div className="space-y-6">
      <DashboardPageHeader
        title="Products"
        description="Add products, change prices and stock, and choose what shows on the website."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-[44px]"
              disabled={exporting}
              onClick={() => void exportEnrichmentCsv()}
            >
              <FileDown className="h-4 w-4 mr-1.5" />
              {exporting ? "Exporting…" : "Export products missing photos"}
            </Button>
            <ProductImportModal
              onImportComplete={() => {
                qc.invalidateQueries({ queryKey: ["admin-products"] });
                qc.invalidateQueries({ queryKey: ["vendor-products"] });
                qc.invalidateQueries({ queryKey: ["products"] });
                qc.invalidateQueries({ queryKey: ["all-products"] });
              }}
            />
            <Dialog
              open={open}
              onOpenChange={(v) => {
                if (!v && typeof document !== "undefined" && document.hidden) return;
                setOpen(v);
                if (!v) {
                  setForm(EMPTY);
                  setEditorTab("content");
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="min-h-[44px] bg-[#0B192C] hover:bg-[#0F2C59]">
                  <Plus className="h-4 w-4 mr-1.5" /> Add product
                </Button>
              </DialogTrigger>
              <DialogContent className="flex h-[94vh] max-w-6xl flex-col gap-0 overflow-hidden p-0">
                <DialogHeader className="shrink-0 border-b px-5 py-3 pr-12">
                  <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
                    {form.id ? "Edit product" : "New product"}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        form.publish_status === "draft"
                          ? "bg-slate-100 text-slate-600"
                          : form.publish_status === "scheduled"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800",
                      )}
                    >
                      {form.publish_status === "draft"
                        ? "Draft"
                        : form.publish_status === "scheduled"
                          ? "Scheduled"
                          : "Published"}
                    </span>
                    <span className="flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold">
                      <span
                        className={cn("h-2 w-2 rounded-full", scoreTone(seoInfo.analysis.score))}
                      />
                      SEO {seoInfo.analysis.score}/100
                    </span>
                  </DialogTitle>
                </DialogHeader>

                <div className="grid min-h-0 flex-1 gap-5 overflow-y-auto px-5 py-4 lg:grid-cols-[minmax(0,1fr)_260px]">
                  <div className="min-w-0">
                    <Input
                      aria-label="Product title"
                      value={form.title || ""}
                      onChange={(e) => setForm({ ...form, title: e.target.value })}
                      placeholder="Product title, e.g. Tuya Zigbee PIR Motion Sensor"
                      aria-invalid={!form.title.trim()}
                      className={cn(
                        "h-12 text-lg font-semibold",
                        !form.title.trim() && "border-red-400 focus-visible:ring-red-400",
                      )}
                    />
                    {!form.title.trim() ? (
                      <p className="mt-1 text-xs font-medium text-red-600">
                        Product title is required — the SEO score, Google preview and product page
                        all use it.
                      </p>
                    ) : form.title.trim().length < 10 ? (
                      <p className="mt-1 text-xs font-medium text-amber-600">
                        This title is very short. Use the full product name buyers search for.
                      </p>
                    ) : null}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      <span className="font-semibold uppercase tracking-wide">Permalink</span>
                      <span className="font-mono">smartzone.pk/products/</span>
                      <Input
                        aria-label="Slug"
                        value={form.slug || ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                          })
                        }
                        placeholder={autoSlug(form.title) || "auto-from-title"}
                        className="h-7 w-auto min-w-[180px] flex-1 font-mono text-xs"
                      />
                      {form.id && (form.slug || autoSlug(form.title)) ? (
                        <a
                          href={`/products/${form.slug || autoSlug(form.title)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Open
                        </a>
                      ) : null}
                    </div>

                    <Tabs value={editorTab} onValueChange={setEditorTab} className="mt-4">
                      <TabsList className="w-full justify-start overflow-x-auto">
                        <TabsTrigger value="content">Content</TabsTrigger>
                        <TabsTrigger value="product">Product</TabsTrigger>
                        <TabsTrigger value="details">Details &amp; FAQ</TabsTrigger>
                        <TabsTrigger value="seo" className="gap-1.5">
                          SEO
                          <span
                            className={cn(
                              "h-2 w-2 rounded-full",
                              scoreTone(seoInfo.analysis.score),
                            )}
                            aria-label={`SEO score ${seoInfo.analysis.score}`}
                          />
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="content" className="mt-4 space-y-5">
                        <div>
                          <Label htmlFor="prod-lead">Lead paragraph / summary</Label>
                          <Textarea
                            id="prod-lead"
                            rows={3}
                            value={form.editorial.card.summary}
                            onChange={(e) =>
                              setEditorial((ed) => ({
                                ...ed,
                                card: { ...ed.card, summary: e.target.value },
                              }))
                            }
                            placeholder="One or two sentences that introduce the product."
                          />
                          <p className="mt-1 text-xs text-muted-foreground">
                            Shown directly under the title as the introduction. Also used on listing
                            cards and as the meta description fallback.
                          </p>
                        </div>
                        <div>
                          <Label htmlFor="prod-desc" className="mb-1.5 block">
                            Content
                          </Label>
                          <RichContentEditor
                            id="prod-desc"
                            value={form.description || ""}
                            onChange={(description) =>
                              setForm((prev) => ({ ...prev, description }))
                            }
                            imageExtraUrls={productImageUrls}
                            placeholder={
                              "Write about the product here. Use the toolbar for headings, lists, links, images and tables."
                            }
                          />
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            Use Heading 2 / Heading 3 for sections (the page title is already the
                            main heading). Press <kbd className="rounded border px-1">Ctrl</kbd>+
                            <kbd className="rounded border px-1">K</kbd> to add a link, or the eye
                            button to preview.
                          </p>
                        </div>
                      </TabsContent>

                      <TabsContent value="product" className="mt-4 space-y-5">
                        <section className="space-y-4 rounded-lg border p-4">
                          <p className="font-semibold">Price &amp; availability</p>
                          <div className="flex gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-100">
                            <Info className="mt-0.5 h-4 w-4 shrink-0" />
                            <p>
                              <strong>How the buy button works:</strong> with a price, visitors see{" "}
                              <em>Add to cart</em> and can check out. Leave the price empty and the
                              page shows a <em>Get a quote</em> button instead (the request lands in
                              your Inbox).
                            </p>
                          </div>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                              <Label htmlFor="prod-price">Price (Rs)</Label>
                              <Input
                                id="prod-price"
                                type="number"
                                min="0"
                                placeholder="e.g. 12500"
                                value={form.price_pkr}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setForm({ ...form, price_pkr: v === "" ? "" : Number(v) });
                                }}
                              />
                              <p className="mt-1 text-xs text-muted-foreground">
                                Numbers only. Leave empty to show “Get a quote” instead of “Add to
                                cart”.
                              </p>
                            </div>
                            <div>
                              <Label htmlFor="prod-old-price">Old price (optional)</Label>
                              <Input
                                id="prod-old-price"
                                type="number"
                                min="0"
                                placeholder="e.g. 15000"
                                value={oldPriceValue}
                                onChange={(e) => {
                                  const old = Number(e.target.value);
                                  const price = Number(form.price_pkr) || 0;
                                  const pct =
                                    e.target.value === "" || !(old > price) || !price
                                      ? ""
                                      : Math.round((1 - price / old) * 100);
                                  setForm({ ...form, discount_pct: pct });
                                }}
                              />
                              <p className="mt-1 text-xs text-muted-foreground">
                                Shown struck through next to the price when it is higher — good for
                                sales. Discount:{" "}
                                {Number(form.discount_pct) > 0 ? `${form.discount_pct}%` : "none"}
                              </p>
                            </div>
                            <div>
                              <Label>Stock status</Label>
                              <Select
                                value={form.availability || "in_stock"}
                                onValueChange={(v) => setForm({ ...form, availability: v })}
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="in_stock">In stock</SelectItem>
                                  <SelectItem value="on_demand">On order</SelectItem>
                                  <SelectItem value="coming_soon">Coming soon</SelectItem>
                                  <SelectItem value="obsolete">Discontinued</SelectItem>
                                </SelectContent>
                              </Select>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Out-of-stock products are sold “on order”.
                              </p>
                            </div>
                            <div>
                              <Label htmlFor="prod-stock">Stock quantity</Label>
                              <Input
                                id="prod-stock"
                                type="number"
                                min="0"
                                placeholder="0 = none in stock"
                                value={form.stock}
                                onChange={(e) => {
                                  const v = e.target.value;
                                  setForm({ ...form, stock: v === "" ? "" : Number(v) });
                                }}
                              />
                            </div>
                            <div>
                              <Label htmlFor="prod-badge">Badge (optional)</Label>
                              <Input
                                id="prod-badge"
                                value={form.editorial.card.badge}
                                onChange={(e) =>
                                  setEditorial((ed) => ({
                                    ...ed,
                                    card: { ...ed.card, badge: e.target.value },
                                  }))
                                }
                                placeholder="e.g. New, Best seller"
                              />
                              <p className="mt-1 text-xs text-muted-foreground">
                                A small label on the product card.
                              </p>
                            </div>
                            <div>
                              <Label htmlFor="prod-sku">SKU / model number</Label>
                              <Input
                                id="prod-sku"
                                value={form.editorial.card.sku}
                                onChange={(e) =>
                                  setEditorial((ed) => ({
                                    ...ed,
                                    card: { ...ed.card, sku: e.target.value },
                                  }))
                                }
                                placeholder="e.g. TS0202-ZB"
                              />
                            </div>
                            <div className="sm:col-span-2 sm:w-1/2 sm:pr-2">
                              <Label htmlFor="prod-brand">Brand</Label>
                              <Input
                                id="prod-brand"
                                value={form.manufacturer || ""}
                                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                                placeholder="e.g. Tuya, Hikvision"
                              />
                            </div>
                          </div>
                          <label className="flex items-start gap-3 border-t pt-4">
                            <Switch
                              checked={form.editorial.commerce.advancePaymentOnly}
                              onCheckedChange={(v) => setCommerce({ advancePaymentOnly: v })}
                            />
                            <span>
                              <span className="block text-sm font-medium">
                                Advance payment only (no cash on delivery)
                              </span>
                              <span className="text-xs text-muted-foreground">
                                For imported-to-order items: when this product is in the cart,
                                checkout hides cash on delivery and asks for bank transfer,
                                JazzCash, Easypaisa or card.
                              </span>
                            </span>
                          </label>
                        </section>

                        <section className="space-y-3 rounded-lg border p-4">
                          <div>
                            <p className="font-semibold">More photos</p>
                            <p className="text-xs text-muted-foreground">
                              The <strong>Featured image</strong> (right column) is the main photo.
                              Add more angles here; they appear as thumbnails on the product page.
                            </p>
                          </div>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {[0, 1, 2].map((slot) => (
                              <div key={slot}>
                                <p className="mb-1 text-sm font-medium">Photo {slot + 2}</p>
                                <ImagePickField
                                  compact
                                  title={`Photo ${slot + 2}`}
                                  extraUrls={productImageUrls}
                                  value={form.gallery_urls[slot] ?? ""}
                                  onChange={(url) =>
                                    setForm((prev) => {
                                      const next = [...prev.gallery_urls];
                                      next[slot] = url;
                                      // Empty slots close up, so photos never have gaps.
                                      return { ...prev, gallery_urls: next.filter(Boolean) };
                                    })
                                  }
                                />
                              </div>
                            ))}
                          </div>
                          {form.gallery_urls.length > 3 ? (
                            <p className="text-xs text-muted-foreground">
                              +{form.gallery_urls.length - 3} more photo(s) already on this product
                              are kept.
                            </p>
                          ) : null}
                          <details className="rounded-md border bg-muted/20 p-3 text-sm">
                            <summary className="cursor-pointer font-medium">
                              Upload many photos at once
                            </summary>
                            <div className="mt-3">
                              <MultiImageOptimizerUploader
                                primaryImage={form.image_url || ""}
                                onPrimaryImageChange={(url) =>
                                  setForm((prev) => ({ ...prev, image_url: url }))
                                }
                                galleryImages={form.gallery_urls || []}
                                onGalleryImagesChange={(urls) =>
                                  setForm((prev) => ({ ...prev, gallery_urls: urls }))
                                }
                                label="Product photos"
                                description="Photos are compressed to WebP before upload."
                              />
                            </div>
                          </details>
                        </section>

                        <section className="rounded-lg border p-4">
                          <p className="mb-3 font-semibold">Specifications</p>
                          <TechnicalSpecsEditor
                            value={{
                              protocol: form.protocol,
                              power: form.power,
                              ecosystem: form.ecosystem,
                              tags: form.tags,
                              customSpecs: form.customSpecs,
                            }}
                            onChange={(ts) =>
                              setForm((prev) => ({
                                ...prev,
                                protocol: ts.protocol,
                                power: ts.power,
                                ecosystem: ts.ecosystem,
                                tags: ts.tags,
                                customSpecs: ts.customSpecs,
                              }))
                            }
                          />
                        </section>
                      </TabsContent>

                      <TabsContent value="details" className="mt-4">
                        <ProductDetailsFaqPanel
                          editorial={form.editorial}
                          productTitle={form.title}
                          onChange={(editorial) => setForm((prev) => ({ ...prev, editorial }))}
                        />
                      </TabsContent>

                      <TabsContent value="seo" className="mt-4">
                        <ProductSeoPanel
                          product={seoProduct}
                          imageExtraUrls={productImageUrls}
                          faqs={form.editorial.content.faqs}
                          editorial={form.editorial}
                          onChange={(seo) =>
                            setForm((prev) => ({ ...prev, editorial: { ...prev.editorial, seo } }))
                          }
                        />
                      </TabsContent>
                    </Tabs>
                  </div>

                  <aside className="space-y-4 lg:sticky lg:top-0 lg:self-start">
                    <div className="space-y-3 rounded-lg border p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Publish
                      </p>
                      <div>
                        <Label>Status</Label>
                        <Select
                          value={form.publish_status}
                          onValueChange={(v) =>
                            setForm({ ...form, publish_status: v as ProductPublishStatus })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="published">Published</SelectItem>
                            <SelectItem value="scheduled">Scheduled</SelectItem>
                            <SelectItem value="draft">Draft (hidden)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="prod-publish-at">Publish date</Label>
                        <Input
                          id="prod-publish-at"
                          type="datetime-local"
                          value={form.publish_at}
                          onChange={(e) => setForm({ ...form, publish_at: e.target.value })}
                        />
                        <p className="mt-1 text-xs text-muted-foreground">
                          Empty = now. A future date schedules it.
                        </p>
                      </div>
                      <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
                        <span>SEO score</span>
                        <span className="flex items-center gap-2 font-bold">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 rounded-full",
                              scoreTone(seoInfo.analysis.score),
                            )}
                          />
                          {seoInfo.analysis.score}/100
                        </span>
                      </div>
                      {form.id ? (
                        <dl className="space-y-1 border-t pt-3 text-xs">
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Last saved</dt>
                            <dd className="font-semibold">{fmtDateTime(form.updated_at)}</dd>
                          </div>
                          <div className="flex justify-between gap-2">
                            <dt className="text-muted-foreground">Created</dt>
                            <dd className="font-semibold">{fmtDateTime(form.created_at)}</dd>
                          </div>
                        </dl>
                      ) : null}
                      <Button
                        onClick={() => void save()}
                        disabled={saving}
                        className="w-full min-h-[44px] bg-[#FF7A00] hover:bg-[#E56E00] text-white font-semibold"
                      >
                        {saving
                          ? "Saving…"
                          : form.id
                            ? "Update"
                            : form.publish_status === "draft"
                              ? "Save draft"
                              : "Publish"}
                      </Button>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={saving}
                          onClick={() => void save({ view: true })}
                        >
                          Save &amp; view
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!form.id}
                          title={
                            form.id
                              ? "Open the live page (unsaved edits are not shown)"
                              : "Save first"
                          }
                          onClick={() =>
                            window.open(
                              `/products/${form.slug || autoSlug(form.title)}`,
                              "_blank",
                              "noopener",
                            )
                          }
                        >
                          Preview
                        </Button>
                      </div>
                      {form.id ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="w-full bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950 dark:text-red-300"
                          onClick={() => setDeleteId(form.id as string)}
                        >
                          <Trash2 className="mr-1.5 h-4 w-4" /> Delete product
                        </Button>
                      ) : null}
                    </div>
                    <div className="space-y-4 rounded-lg border p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Images
                      </p>
                      <div>
                        <p className="mb-1 text-sm font-medium">Featured image</p>
                        <ImagePickField
                          title="Featured image"
                          extraUrls={productImageUrls}
                          value={form.image_url}
                          onChange={(url) => setForm((prev) => ({ ...prev, image_url: url }))}
                          help="Cards, search results and social sharing."
                        />
                      </div>
                      <div>
                        <p className="mb-1 text-sm font-medium">Hero image</p>
                        <ImagePickField
                          title="Hero image"
                          extraUrls={productImageUrls}
                          value={form.editorial.media.heroImageUrl}
                          onChange={(url) =>
                            setEditorial((ed) => ({
                              ...ed,
                              media: { ...ed.media, heroImageUrl: url },
                            }))
                          }
                          help="Large image beside the title on the product page. Empty = featured image."
                        />
                      </div>
                    </div>
                    <div className="space-y-2 rounded-lg border p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Product categories
                      </p>
                      <ProductCategoriesPanel
                        main={form.category}
                        extra={form.editorial.commerce.extraCategories}
                        customOptions={usedCategories}
                        onChange={(main, extra) =>
                          setForm((prev) => ({
                            ...prev,
                            category: main,
                            editorial: {
                              ...prev.editorial,
                              commerce: { ...prev.editorial.commerce, extraCategories: extra },
                            },
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2 rounded-lg border p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Product attributes
                      </p>
                      <Label htmlFor="prod-order">Order</Label>
                      <Input
                        id="prod-order"
                        type="number"
                        step="1"
                        value={form.editorial.commerce.sortOrder}
                        onChange={(e) =>
                          setCommerce({ sortOrder: Math.round(Number(e.target.value) || 0) })
                        }
                      />
                      <p className="text-xs text-muted-foreground">
                        Lower numbers come first in shop lists. Use a negative number (e.g. -1) to
                        pin a product to the top.
                      </p>
                    </div>
                  </aside>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <RehostPhotosCard onDone={() => invalidateStorefrontCatalog(qc)} />

      <ProductViewDialog
        product={viewing}
        onClose={() => setViewing(null)}
        onEdit={() => {
          if (!viewing) return;
          const row = (data ?? []).find((p) => p.id === viewing.id) ?? viewing;
          setViewing(null);
          fillForm(row as (typeof filtered)[number]);
        }}
      />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <button
          type="button"
          className="text-left"
          onClick={() => {
            setFilterAvail("all");
            setFilterStock("all");
          }}
        >
          <StatCard
            label="Total products"
            value={stats.total}
            icon={Package}
            hint="On the website"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => {
            setFilterAvail("in_stock");
            setFilterStock("all");
          }}
        >
          <StatCard
            label="In stock"
            value={stats.inStock}
            icon={Warehouse}
            hint="Available to sell"
            accentClass="bg-emerald-500/10 text-emerald-600"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => {
            setFilterStock("low");
            setFilterAvail("all");
          }}
        >
          <StatCard
            label="Low stock"
            value={stats.lowStock}
            icon={AlertTriangle}
            hint={`Below ${LOW_STOCK_QTY} units`}
            accentClass="bg-amber-500/10 text-amber-600"
          />
        </button>
        <button
          type="button"
          className="text-left"
          onClick={() => {
            setFilterShop("hidden");
            setFilterAvail("all");
            setFilterStock("all");
          }}
        >
          <StatCard
            label="Needs better image"
            value={stats.needsBetterImage}
            icon={ImageOff}
            hint="Listed on shop; import a real photo"
            accentClass="bg-rose-500/10 text-rose-600"
          />
        </button>
      </div>

      <div className="rounded-xl border bg-card p-3 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search title, brand, or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10"
            />
          </div>
          <Select value={filterCat} onValueChange={setFilterCat}>
            <SelectTrigger className="w-full lg:w-56 h-10">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {allCategories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterAvail} onValueChange={setFilterAvail}>
            <SelectTrigger className="w-full lg:w-44 h-10">
              <SelectValue placeholder="Availability" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="in_stock">In stock</SelectItem>
              <SelectItem value="on_demand">On demand</SelectItem>
              <SelectItem value="coming_soon">Coming soon</SelectItem>
              <SelectItem value="obsolete">Obsolete</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterShop} onValueChange={(v) => setFilterShop(v as typeof filterShop)}>
            <SelectTrigger className="w-full lg:w-48 h-10">
              <SelectValue placeholder="Storefront" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All storefront</SelectItem>
              <SelectItem value="live">Good product photo</SelectItem>
              <SelectItem value="hidden">Needs better image</SelectItem>
            </SelectContent>
          </Select>
          {filtersOn ? (
            <Button
              type="button"
              variant="ghost"
              className="h-10"
              onClick={() => {
                setSearch("");
                setFilterCat("all");
                setFilterAvail("all");
                setFilterStock("all");
                setFilterShop("all");
              }}
            >
              <X className="h-4 w-4 mr-1.5" /> Clear
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">
          Showing {start}–{end} of {filtered.length}
          {filtered.length !== stats.total ? ` (filtered from ${stats.total})` : ""} products
          {filterStock === "low" ? " · low stock only" : ""}
          {filterShop === "hidden" ? " · hidden on shop only" : ""}.
        </p>
      </div>

      {filtered.length === 0 && !isLoading && (
        <div className="rounded-xl border bg-card py-16 text-center">
          <Package className="h-8 w-8 mx-auto text-muted-foreground/50 mb-3" />
          <p className="font-semibold text-[#0B192C]">No products match these filters</p>
          <p className="text-sm text-muted-foreground mt-1">
            Adjust search or clear filters to see the catalog.
          </p>
        </div>
      )}

      {filtered.length > 0 && (
        <>
          <div className="md:hidden space-y-3">
            {paged.map((p) => {
              const original = listPrice(Number(p.price_pkr), Number(p.discount_pct));
              return (
                <div key={p.id} className="rounded-xl border bg-card p-3 shadow-xs">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      title="View images"
                      onClick={() => setViewing(p)}
                      className="h-16 w-16 rounded-lg border bg-slate-50 overflow-hidden shrink-0"
                    >
                      {p.image_url ? (
                        <img
                          src={optimizeProductImageUrl(p.image_url, "thumb")}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full grid place-items-center">
                          <ImageOff className="h-5 w-5 text-muted-foreground/40" />
                        </div>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#0B192C] line-clamp-2">{p.title}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {p.manufacturer || "SmartZone"} · {p.category}
                        {isInShopCategories(p) ? null : (
                          <span className="ml-1 font-semibold text-red-600">
                            · Hidden (not in shop menu)
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-sm font-black tabular-nums">
                          {fmtPKR(Number(p.price_pkr))}
                        </span>
                        {original ? (
                          <span className="text-[11px] text-slate-400 line-through">
                            {fmtPKR(original)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-[1fr_72px_auto] items-end gap-2 border-t pt-3">
                    <div>
                      <p className="mb-0.5 text-[10px] font-semibold uppercase text-muted-foreground">
                        Price
                      </p>
                      <QuickNumberField
                        label={`Price of ${p.title}`}
                        prefix="Rs"
                        value={Number(p.price_pkr) || 0}
                        onSave={(price_pkr) => quickUpdate(p, { price_pkr })}
                      />
                    </div>
                    <div>
                      <p
                        className={cn(
                          "mb-0.5 text-[10px] font-semibold uppercase text-muted-foreground",
                          Number(p.stock) < LOW_STOCK_QTY && "text-amber-600",
                        )}
                      >
                        Stock
                        {isSoldOutInStock(p)
                          ? " · hidden (0)"
                          : Number(p.stock) < LOW_STOCK_QTY
                            ? " · low"
                            : ""}
                      </p>
                      <QuickNumberField
                        label={`Stock of ${p.title}`}
                        value={Number(p.stock) || 0}
                        onSave={(stock) => quickUpdate(p, { stock })}
                      />
                    </div>
                    <QuickAvailabilitySelect
                      value={p.availability}
                      onSave={(availability) => quickUpdate(p, { availability })}
                    />
                  </div>
                  <div className="flex items-center justify-end mt-2">
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className={cn(
                          "h-8 w-8",
                          hasProductTag(p.tags, FEATURED_TAG) && "text-amber-500",
                        )}
                        title="Featured on homepage"
                        onClick={() => void toggleMerch(p, FEATURED_TAG)}
                      >
                        <Star
                          className={cn(
                            "h-3.5 w-3.5",
                            hasProductTag(p.tags, FEATURED_TAG) && "fill-current",
                          )}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className={cn(
                          "h-8 w-8",
                          hasProductTag(p.tags, HOT_SELLING_TAG) && "text-orange-600",
                        )}
                        title="Hot selling"
                        onClick={() => void toggleMerch(p, HOT_SELLING_TAG)}
                      >
                        <Flame
                          className={cn(
                            "h-3.5 w-3.5",
                            hasProductTag(p.tags, HOT_SELLING_TAG) && "fill-current",
                          )}
                        />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        title="View images"
                        onClick={() => setViewing(p)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        title="Edit SKU"
                        onClick={() => fillForm(p)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button asChild size="icon" variant="ghost" className="h-8 w-8">
                        <Link to="/products/$slug" params={{ slug: p.slug || p.id }}>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setDeleteId(p.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block">
            <ResponsiveScroll>
              <table className="w-full text-sm min-w-[880px]">
                <thead className="bg-[#0B192C] text-white text-left">
                  <tr>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Product</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Brand</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Category</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Price</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Stock</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider">Status</th>
                    <th className="p-3 text-[11px] font-bold uppercase tracking-wider text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paged.map((p) => {
                    const original = listPrice(Number(p.price_pkr), Number(p.discount_pct));
                    const low = Number(p.stock) < LOW_STOCK_QTY;
                    return (
                      <tr key={p.id} className="border-t hover:bg-sky-50/60 transition-colors">
                        <td className="p-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              title="View images"
                              onClick={() => setViewing(p)}
                              className="h-12 w-12 shrink-0 rounded-lg border bg-slate-50 overflow-hidden"
                            >
                              {p.image_url ? (
                                <img
                                  src={optimizeProductImageUrl(p.image_url, "thumb")}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="h-full w-full grid place-items-center">
                                  <ImageOff className="h-4 w-4 text-muted-foreground/40" />
                                </div>
                              )}
                            </button>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => fillForm(p)}
                                className="block max-w-full text-left font-semibold text-[#0B192C] line-clamp-1 hover:text-[#0052B4] hover:underline"
                              >
                                {p.title}
                              </button>
                              <div className="text-[11px] text-muted-foreground font-mono truncate">
                                {p.slug || p.id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3 text-xs text-slate-600">{p.manufacturer || "—"}</td>
                        <td className="p-3 text-xs text-slate-600 max-w-[140px]">
                          <span className="line-clamp-2">{p.category}</span>
                          {isInShopCategories(p) ? null : (
                            <span
                              title="This category is not in the shop menu, so customers can't see it. Change the category to one of the shop categories to show it."
                              className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-red-600"
                            >
                              Hidden · not in menu
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <QuickNumberField
                            label={`Price of ${p.title}`}
                            prefix="Rs"
                            value={Number(p.price_pkr) || 0}
                            className="w-28"
                            onSave={(price_pkr) => quickUpdate(p, { price_pkr })}
                          />
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {original ? (
                              <span className="text-[11px] text-slate-400 line-through tabular-nums">
                                {fmtPKR(original)}
                              </span>
                            ) : null}
                            {Number(p.discount_pct) > 0 && (
                              <Badge
                                variant="outline"
                                className="text-[10px] text-[#FF7A00] border-[#FF7A00]/30 bg-[#FF7A00]/8"
                              >
                                −{p.discount_pct}%
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="p-3">
                          <QuickNumberField
                            label={`Stock of ${p.title}`}
                            value={Number(p.stock) || 0}
                            className="w-20"
                            onSave={(stock) => quickUpdate(p, { stock })}
                          />
                          {isSoldOutInStock(p) ? (
                            <span
                              title="0 left and status is In stock — customers can't see it. Add stock or set On demand."
                              className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-red-600"
                            >
                              Hidden · 0 stock
                            </span>
                          ) : low ? (
                            <span className="mt-0.5 block text-[10px] font-bold uppercase tracking-wide text-amber-600">
                              Low
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3">
                          <QuickAvailabilitySelect
                            value={p.availability}
                            onSave={(availability) => quickUpdate(p, { availability })}
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {hasProductTag(p.tags, FEATURED_TAG) ? (
                              <span title="Featured on homepage" className="text-amber-500">
                                <Star className="h-3.5 w-3.5 fill-current" />
                              </span>
                            ) : null}
                            {hasProductTag(p.tags, HOT_SELLING_TAG) ? (
                              <span title="Hot selling" className="text-orange-600">
                                <Flame className="h-3.5 w-3.5 fill-current" />
                              </span>
                            ) : null}
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 gap-1.5 border-[#0052B4]/30 px-3 text-xs font-semibold text-[#0052B4] hover:bg-[#F0F7FF]"
                              onClick={() => fillForm(p)}
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8"
                                  aria-label={`More actions for ${p.title}`}
                                >
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuItem onClick={() => void toggleMerch(p, FEATURED_TAG)}>
                                  <Star className="mr-2 h-4 w-4 text-amber-500" />
                                  {hasProductTag(p.tags, FEATURED_TAG)
                                    ? "Remove from Featured"
                                    : "Show in Featured (home)"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() => void toggleMerch(p, HOT_SELLING_TAG)}
                                >
                                  <Flame className="mr-2 h-4 w-4 text-orange-600" />
                                  {hasProductTag(p.tags, HOT_SELLING_TAG)
                                    ? "Remove from Hot selling"
                                    : "Show in Hot selling (home)"}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => setViewing(p)}>
                                  <Eye className="mr-2 h-4 w-4" /> View images
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <Link
                                    to="/products/$slug"
                                    params={{ slug: p.slug || p.id }}
                                    target="_blank"
                                  >
                                    <ExternalLink className="mr-2 h-4 w-4" /> View on website
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => setDeleteId(p.id)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" /> Delete product
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ResponsiveScroll>
          </div>

          {pageCount > 1 && (
            <div className="flex flex-col items-center gap-2 pb-20 sm:pb-0">
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="min-h-[44px] min-w-[44px]"
                  aria-label="Previous page"
                  disabled={safePage <= 1}
                  onClick={() => setPage((n) => Math.max(1, n - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="min-w-[110px] text-center text-sm text-muted-foreground">
                  Page {safePage} of {pageCount}
                </span>
                <Button
                  variant="outline"
                  className="min-h-[44px] min-w-[44px]"
                  aria-label="Next page"
                  disabled={safePage >= pageCount}
                  onClick={() => setPage((n) => Math.min(pageCount, n + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <AlertDialog open={Boolean(deleteId)} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this SKU?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the product from the catalog. Storefront listings that use this SKU will
              no longer show it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (deleteId) {
                  void del(deleteId);
                  if (form.id === deleteId) {
                    setOpen(false);
                    setForm(EMPTY);
                  }
                }
                setDeleteId(null);
              }}
            >
              Delete product
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
