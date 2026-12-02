import { TrustFeaturesStrip } from "@/components/site/TrustFeaturesStrip";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchHomeProducts } from "@/api/products";
import { ProductCard, type Product } from "@/components/site/ProductCard";
import {
  HomeHotSelling,
  HomeShopByCategories,
  HomeTopBrands,
} from "@/components/site/HomeShowcases";
import { HomeHeroSlider } from "@/components/site/HomeHeroSlider";
import { HomePromoPair } from "@/components/site/HomePromoPair";
import { HomeSolutionsStrip } from "@/components/site/HomeSolutionsStrip";
import { HomeSectionHeader, homeViewAllClass } from "@/components/site/HomeSectionHeader";
import { fetchProducts } from "@/api/products";
import { fetchSiteSettings, SITE_SETTINGS_QUERY_KEY, SITE_SETTINGS_STALE_MS } from "@/api/settings";
import { catalogHomeKey } from "@/lib/catalog-version";
import { pickHotSelling } from "@/lib/home-showcase";
import { buildPageHead, DEFAULT_META, ldJsonScript, websiteJsonLd } from "@/lib/seo";
import { BRAND_ENTITY, speakableWebPageJsonLd } from "@/lib/geo-aeo";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const [settings, products] = await Promise.all([
      queryClient.ensureQueryData({
        queryKey: SITE_SETTINGS_QUERY_KEY,
        staleTime: SITE_SETTINGS_STALE_MS,
        queryFn: fetchSiteSettings,
      }),
      queryClient.ensureQueryData({
        queryKey: catalogHomeKey(),
        staleTime: 60_000,
        queryFn: async () => {
          try {
            return (await fetchHomeProducts(24)) as Product[];
          } catch {
            return [] as Product[];
          }
        },
      }),
      queryClient.ensureQueryData({
        queryKey: ["home-shop-category-thumbs"],
        staleTime: 5 * 60_000,
        queryFn: () => fetchProducts({ limit: 200 }),
      }),
    ]);
    // Settings travel with the page so the hero renders identically on server and client
    // (otherwise React hydration fails and the whole home page re-renders).
    return { products: Array.isArray(products) ? products : [], settings: settings ?? null };
  },
  head: () =>
    buildPageHead({
      title: DEFAULT_META.title,
      description: DEFAULT_META.description,
      path: "/",
      keywords: DEFAULT_META.keywords,
      scripts: [
        ldJsonScript(websiteJsonLd()),
        ldJsonScript(
          speakableWebPageJsonLd({
            name: DEFAULT_META.title,
            description: BRAND_ENTITY.definition,
            path: "/",
            cssSelectors: [".sz-aeo-answer", ".sz-aeo-faq", "h1"],
          }),
        ),
      ],
    }),
  component: Index,
});

function Index() {
  const { products: loaderProducts, settings: loaderSettings } = Route.useLoaderData();
  const qc = useQueryClient();
  useState(() => {
    if (loaderSettings && !qc.getQueryData(SITE_SETTINGS_QUERY_KEY)) {
      qc.setQueryData(SITE_SETTINGS_QUERY_KEY, loaderSettings);
    }
    return null;
  });
  const { data: products } = useQuery({
    queryKey: catalogHomeKey(),
    queryFn: async () => {
      try {
        return (await fetchHomeProducts(24)) as Product[];
      } catch {
        return [] as Product[];
      }
    },
    initialData: loaderProducts,
    staleTime: 60_000,
    refetchOnMount: false,
    // Pick up stock changes (sold out ↔ restocked) when the shopper returns to the tab.
    refetchOnWindowFocus: true,
  });

  const list: Product[] = (
    Array.isArray(products) ? products : Array.isArray(loaderProducts) ? loaderProducts : []
  ).filter((p): p is Product =>
    Boolean(p && typeof p === "object" && typeof p.id === "string" && p.id),
  );
  // Three product sections, never showing the same product twice on the page.
  const featuredProducts = list.slice(0, 8);
  // Different products from "Featured" — never repeat the same 8 cards twice on one page.
  const featuredIds = new Set(featuredProducts.map((p) => p.id));
  const hotSellingProducts = pickHotSelling(list, 6 + featuredIds.size)
    .filter((p) => !featuredIds.has(p.id))
    .slice(0, 6);
  const shownIds = new Set([...featuredIds, ...hotSellingProducts.map((p) => p.id)]);
  const justForYouProducts = list.filter((p) => !shownIds.has(p.id)).slice(0, 8);

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-12">
      <HomeHeroSlider />

      <TrustFeaturesStrip />

      <section className="mx-auto mt-6 max-w-7xl px-4 sm:px-6">
        <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
          SmartZone — Smart Home, CCTV &amp; Electronics in Pakistan
        </h1>
        <p className="mt-2 text-base text-slate-600">
          Shop smart home devices and IoT sensors, or get a quote for{" "}
          <Link to="/pcb" className="font-semibold text-[#0052B4] underline">
            PCB design, fabrication and assembly
          </Link>
          .
        </p>
      </section>

      <HomeShopByCategories products={list} />

      {featuredProducts.length > 0 ? (
        <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
          <HomeSectionHeader
            align="start"
            title="Featured products"
            subtitle="Ready to ship across Pakistan."
            action={
              <Link to="/products" className={homeViewAllClass}>
                View all →
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {featuredProducts.map((p, idx) => (
              // Phones show 4 cards (two rows) to keep the page short; "View all" has the rest.
              <div key={p.id} className={idx >= 4 ? "hidden sm:block" : undefined}>
                <ProductCard p={p} priority={idx === 0} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <HomePromoPair />

      <HomeHotSelling items={hotSellingProducts} />

      {justForYouProducts.length >= 4 ? (
        <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
          <HomeSectionHeader
            align="start"
            title="Just for you"
            subtitle="Popular picks from across the store."
            action={
              <Link to="/products" className={homeViewAllClass}>
                View all →
              </Link>
            }
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {justForYouProducts.map((p, idx) => (
              <div key={p.id} className={idx >= 4 ? "hidden sm:block" : undefined}>
                <ProductCard p={p} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <HomeSolutionsStrip />
      <HomeTopBrands products={list} />
    </div>
  );
}
