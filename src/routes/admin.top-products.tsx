import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye, ExternalLink, ImageOff, Search, ShoppingBag, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchProducts } from "@/api/products";
import { fetchProductViewStats } from "@/api/traffic";
import { DashboardPageHeader } from "@/components/site/PageLayout";
import { StatCard } from "@/components/dashboard/StatCard";
import { Input } from "@/components/ui/input";
import { fmtPKR } from "@/lib/format";
import { optimizeProductImageUrl } from "@/lib/product-image";
import { cn } from "@/lib/utils";
import { buildTopProducts, type SaleLine, type TopSort, type ViewPeriod } from "@/lib/top-products";

export const Route = createFileRoute("/admin/top-products")({ component: AdminTopProducts });

const PERIODS: { value: ViewPeriod; label: string }[] = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "all", label: "All time" },
];
const SORTS: { value: TopSort; label: string }[] = [
  { value: "views", label: "Most viewed" },
  { value: "people", label: "Most people" },
  { value: "google", label: "From Google" },
  { value: "sold", label: "Most sold" },
];
const LIMITS = [20, 30, 50, 0];

async function fetchSalesLines(): Promise<SaleLine[]> {
  const joined = await supabase
    .from("order_items")
    .select("title,quantity,price_pkr,product_id,product_slug,orders(created_at,status)");
  type Row = {
    title: string;
    quantity: number;
    price_pkr: number;
    product_id: string | null;
    product_slug: string | null;
    orders?: { created_at?: string; status?: string } | null;
  };
  if (!joined.error && Array.isArray(joined.data)) {
    return (joined.data as unknown as Row[])
      .filter((r) => r.orders?.status !== "cancelled")
      .map((r) => ({
        title: String(r.title ?? ""),
        quantity: Number(r.quantity) || 0,
        price_pkr: Number(r.price_pkr) || 0,
        product_id: r.product_id,
        slug: r.product_slug,
        created_at: r.orders?.created_at ?? null,
      }));
  }
  const plain = await supabase
    .from("order_items")
    .select("title,quantity,price_pkr,product_id,product_slug");
  return ((plain.data ?? []) as unknown as Row[]).map((r) => ({
    title: String(r.title ?? ""),
    quantity: Number(r.quantity) || 0,
    price_pkr: Number(r.price_pkr) || 0,
    product_id: r.product_id,
    slug: r.product_slug,
    created_at: null,
  }));
}

function Pills<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border bg-muted/40 p-0.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-xs font-semibold transition",
            value === o.value
              ? "bg-white text-[#0052B4] shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function AdminTopProducts() {
  const [period, setPeriod] = useState<ViewPeriod>("30");
  const [sortBy, setSortBy] = useState<TopSort>("views");
  const [limit, setLimit] = useState(20);
  const [search, setSearch] = useState("");

  const views = useQuery({
    queryKey: ["admin-product-views"],
    queryFn: () => fetchProductViewStats(),
    staleTime: 30_000,
    retry: 1,
  });
  const catalog = useQuery({
    queryKey: ["admin-top-products-catalog"],
    queryFn: () => fetchProducts({ storefrontOnly: false }),
    staleTime: 60_000,
  });
  const sales = useQuery({
    queryKey: ["admin-top-products-sales"],
    queryFn: fetchSalesLines,
    staleTime: 60_000,
    retry: 1,
  });

  const ranked = useMemo(
    () =>
      buildTopProducts({
        catalog: (catalog.data ?? []).map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.title,
          image_url: p.image_url,
          category: p.category,
          price_pkr: p.price_pkr,
        })),
        views: views.data ?? [],
        sales: sales.data ?? [],
        period,
        sortBy,
      }),
    [catalog.data, views.data, sales.data, period, sortBy],
  );

  const totals = useMemo(
    () =>
      ranked.reduce(
        (acc, r) => ({
          views: acc.views + r.views,
          viewed: acc.viewed + (r.views > 0 ? 1 : 0),
          sold: acc.sold + r.sold,
        }),
        { views: 0, viewed: 0, sold: 0 },
      ),
    [ranked],
  );

  const q = search.trim().toLowerCase();
  const withRank = ranked.map((r, i) => ({ ...r, rank: i + 1 }));
  const shown = q
    ? withRank.filter((r) => r.title.toLowerCase().includes(q) || r.slug.includes(q))
    : limit
      ? withRank.slice(0, limit)
      : withRank;
  const loading = catalog.isPending || views.isPending;
  const periodLabel = PERIODS.find((p) => p.value === period)?.label.toLowerCase();

  return (
    <div className="space-y-5">
      <DashboardPageHeader
        title="Product views & top products"
        description="How many times each product page was opened, by how many different people, how many came from a Google search, and how many were sold. Search any product to see its numbers."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label={`Product page views (${periodLabel})`}
          value={totals.views}
          icon={Eye}
          loading={loading}
        />
        <StatCard
          label="Products viewed at least once"
          value={totals.viewed}
          hint={`of ${ranked.length} products`}
          icon={Users}
          loading={loading}
        />
        <StatCard
          label={`Units sold (${periodLabel})`}
          value={totals.sold}
          icon={ShoppingBag}
          loading={sales.isPending}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 shadow-xs">
        <Pills options={PERIODS} value={period} onChange={setPeriod} />
        <Pills options={SORTS} value={sortBy} onChange={setSortBy} />
        <Pills
          options={LIMITS.map((n) => ({ value: n, label: n ? `Top ${n}` : "All" }))}
          value={limit}
          onChange={setLimit}
        />
        <div className="relative ml-auto w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a product…"
            className="h-9 pl-8"
          />
        </div>
      </div>

      {views.isError ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          View numbers could not be loaded (sign in again if this keeps happening). Sales are still
          shown.
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-[#0B192C] text-left text-white">
            <tr>
              <th className="w-12 p-3 text-[11px] font-bold uppercase">#</th>
              <th className="p-3 text-[11px] font-bold uppercase">Product</th>
              <th className="p-3 text-right text-[11px] font-bold uppercase">Views</th>
              <th
                className="p-3 text-right text-[11px] font-bold uppercase"
                title="Different people (browsers) who opened the page"
              >
                People
              </th>
              <th
                className="p-3 text-right text-[11px] font-bold uppercase"
                title="Visits that opened this product straight from a Google search"
              >
                From Google
              </th>
              <th className="p-3 text-right text-[11px] font-bold uppercase">Sold</th>
              <th className="p-3 text-right text-[11px] font-bold uppercase">Sales</th>
              <th className="w-10 p-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted-foreground">
                  Loading…
                </td>
              </tr>
            ) : shown.length === 0 ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-muted-foreground">
                  No products match.
                </td>
              </tr>
            ) : (
              shown.map((r) => (
                <tr key={r.slug} className="border-t hover:bg-sky-50/60">
                  <td className="p-3 font-bold tabular-nums text-muted-foreground">{r.rank}</td>
                  <td className="p-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border bg-slate-50">
                        {r.image_url ? (
                          <img
                            src={optimizeProductImageUrl(r.image_url, "thumb")}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <ImageOff className="m-2.5 h-5 w-5 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-1 font-semibold text-[#0B192C]">{r.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {r.category} · {r.price_pkr ? fmtPKR(r.price_pkr) : "Quote"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-right font-bold tabular-nums">{r.views}</td>
                  <td className="p-3 text-right tabular-nums">{r.people}</td>
                  <td className="p-3 text-right tabular-nums">{r.fromGoogle}</td>
                  <td className="p-3 text-right tabular-nums">{r.sold}</td>
                  <td className="p-3 text-right tabular-nums text-muted-foreground">
                    {r.revenue ? fmtPKR(r.revenue) : "—"}
                  </td>
                  <td className="p-3">
                    <Link
                      to="/products/$slug"
                      params={{ slug: r.slug }}
                      target="_blank"
                      className="text-muted-foreground hover:text-[#0052B4]"
                      title="Open product page"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        People and Google visits are counted from 8 Dec 2026; views from the last 30 days include
        visits recorded before that. Visits by staff on admin pages are not counted.
      </p>
    </div>
  );
}
