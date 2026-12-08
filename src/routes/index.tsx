import { TrustFeaturesStrip } from "@/components/site/TrustFeaturesStrip";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchHomeProducts, type HomeProduct } from "@/api/products";
import { homeRotationSeed, type HomeSections } from "@/lib/home-featured";
import { ProductCard, type Product } from "@/components/site/ProductCard";
import {
  HomeHotSelling,
  HomeShopByCategories,
  HomeTopBrands,
} from "@/components/site/HomeShowcases";
import { HomeHeroSlider } from "@/components/site/HomeHeroSlider";
import { HomePromoPair } from "@/components/site/HomePromoPair";
import { HomeSolutionsStrip } from "@/components/site/HomeSolutionsStrip";
import { HomeSectionHeader } from "@/components/site/HomeSectionHeader";
import { fetchProducts } from "@/api/products";
import { fetchSiteSettings, SITE_SETTINGS_QUERY_KEY, SITE_SETTINGS_STALE_MS } from "@/api/settings";
import { catalogHomeKey } from "@/lib/catalog-version";
import { buildPageHead, DEFAULT_META, ldJsonScript, websiteJsonLd } from "@/lib/seo";
import { BRAND_ENTITY, speakableWebPageJsonLd } from "@/lib/geo-aeo";
import { ChevronRight } from "lucide-react";

const EMPTY_SECTIONS: HomeSections<HomeProduct> = { featured: [], fresh: [], forYou: [], pool: [] };

async function loadHomeSections(seed: number): Promise<HomeSections<HomeProduct>> {
  try {
    return await fetchHomeProducts(seed);
  } catch {
    return EMPTY_SECTIONS;
  }
}

const validCards = (list: unknown): Product[] =>
  (Array.isArray(list) ? list : []).filter((p): p is Product =>
    Boolean(
      p && typeof p === "object" && typeof (p as Product).id === "string" && (p as Product).id,
    ),
  );

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const seed = homeRotationSeed();
    const [settings, sections] = await Promise.all([
      queryClient.ensureQueryData({
        queryKey: SITE_SETTINGS_QUERY_KEY,
        staleTime: SITE_SETTINGS_STALE_MS,
        queryFn: fetchSiteSettings,
      }),
      queryClient.ensureQueryData({
        queryKey: [...catalogHomeKey(), "sections", seed],
        staleTime: 60_000,
        queryFn: () => loadHomeSections(seed),
      }),
      queryClient.ensureQueryData({
        queryKey: ["home-shop-category-thumbs"],
        staleTime: 5 * 60_000,
        queryFn: () => fetchProducts({ limit: 200 }),
      }),
    ]);
    // Settings travel with the page so the hero renders identically on server and client
    // (otherwise React hydration fails and the whole home page re-renders).
    return { sections: sections ?? EMPTY_SECTIONS, seed, settings: settings ?? null };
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
  const { sections: loaderSections, seed, settings: loaderSettings } = Route.useLoaderData();
  const qc = useQueryClient();
  useState(() => {
    if (loaderSettings && !qc.getQueryData(SITE_SETTINGS_QUERY_KEY)) {
      qc.setQueryData(SITE_SETTINGS_QUERY_KEY, loaderSettings);
    }
    return null;
  });
  const { data: sections } = useQuery({
    queryKey: [...catalogHomeKey(), "sections", seed],
    queryFn: () => loadHomeSections(seed),
    initialData: loaderSections,
    staleTime: 60_000,
    refetchOnMount: false,
    // Pick up stock changes (sold out ↔ restocked) when the shopper returns to the tab.
    refetchOnWindowFocus: true,
  });

  const current = sections ?? loaderSections ?? EMPTY_SECTIONS;
  // Pool of mixed products for category tiles, hot selling and brands.
  const list = validCards(current.pool);
  // Each section has different products (no card repeats on the page); the mix changes every few hours.
  const featuredProducts = validCards(current.featured);
  const newArrivals = validCards(current.fresh);
  const justForYouProducts = validCards(current.forYou);

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-12">
      <HomeHeroSlider />

      <TrustFeaturesStrip />

      {/* Page heading for search engines and screen readers only (not shown on screen). */}
      <h1 className="sr-only">SmartZone — Smart Home, CCTV &amp; Electronics in Pakistan</h1>

      <HomeShopByCategories products={list} />

      <HomePromoPair />

      {featuredProducts.length > 0 ? (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 mt-6">
          <HomeSectionHeader
            className="px-0 pt-0 pb-3 sm:pb-4"
            title="Featured Products"
            subtitle="Ready to ship across Pakistan."
            action={
              <Link
                to="/products"
                className="text-xs font-bold text-[#0052B4] hover:underline inline-flex items-center gap-1"
              >
                Shop all <ChevronRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {featuredProducts.map((p, idx) => (
              <ProductCard key={p.id} p={p} priority={idx === 0} />
            ))}
          </div>
        </section>
      ) : null}

      {newArrivals.length >= 4 ? (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 mt-6">
          <HomeSectionHeader
            className="px-0 pt-0 pb-3 sm:pb-4"
            title="New Arrivals"
            subtitle="Just added to our shop."
            action={
              <Link
                to="/products"
                className="text-xs font-bold text-[#0052B4] hover:underline inline-flex items-center gap-1"
              >
                Shop all <ChevronRight className="h-4 w-4" />
              </Link>
            }
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      ) : null}

      <HomeHotSelling products={list} />
      <HomeTopBrands products={list} />

      {/* Just For You (Main Catalog Recommendation Section) */}
      {justForYouProducts.length >= 4 ? (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 mt-6">
          <HomeSectionHeader
            className="px-0 pt-0 pb-4"
            title="Just For You"
            subtitle="Based on popular demand in Pakistan."
            action={
              <Link
                to="/products"
                className="text-xs font-bold text-[#0052B4] hover:underline inline-flex items-center gap-1"
              >
                See All Catalog <ChevronRight className="h-4 w-4" />
              </Link>
            }
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {justForYouProducts.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      ) : null}

      <HomeSolutionsStrip />
    </div>
  );
}
