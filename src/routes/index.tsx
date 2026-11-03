import { TrustFeaturesStrip } from "@/components/site/TrustFeaturesStrip";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchHomeProducts } from "@/api/products";
import { ProductCard, type Product } from "@/components/site/ProductCard";
import { HomeHotSelling, HomeShopByCategories, HomeTopBrands } from "@/components/site/HomeShowcases";
import { HomeHeroSlider } from "@/components/site/HomeHeroSlider";
import { HomePromoPair } from "@/components/site/HomePromoPair";
import { HomeSolutionsStrip } from "@/components/site/HomeSolutionsStrip";
import { HomeSectionHeader } from "@/components/site/HomeSectionHeader";
import { fetchSiteSettings, SITE_SETTINGS_QUERY_KEY, SITE_SETTINGS_STALE_MS } from "@/api/settings";
import { catalogHomeKey } from "@/lib/catalog-version";
import {
  buildPageHead,
  DEFAULT_META,
  faqPageJsonLd,
  ldJsonScript,
} from "@/lib/seo";
import {
  BRAND_ENTITY,
  HOME_AEO_FAQ,
  speakableWebPageJsonLd,
} from "@/lib/geo-aeo";
import { ChevronRight } from "lucide-react";

export const Route = createFileRoute("/")({
  loader: async ({ context: { queryClient } }) => {
    const [, products] = await Promise.all([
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
            return (await fetchHomeProducts(16)) as Product[];
          } catch {
            return [] as Product[];
          }
        },
      }),
    ]);
    return Array.isArray(products) ? products : [];
  },
  head: () =>
    buildPageHead({
      title: DEFAULT_META.title,
      description: DEFAULT_META.description,
      path: "/",
      keywords: DEFAULT_META.keywords,
      scripts: [
        ldJsonScript(
          speakableWebPageJsonLd({
            name: DEFAULT_META.title,
            description: BRAND_ENTITY.definition,
            path: "/",
            cssSelectors: [".sz-aeo-answer", ".sz-aeo-faq", "h1"],
          }),
        ),
        ldJsonScript(faqPageJsonLd(HOME_AEO_FAQ)),
      ],
    }),
  component: Index,
});

function Index() {
  const loaderData = Route.useLoaderData();
  const { data: products } = useQuery({
    queryKey: catalogHomeKey(),
    queryFn: async () => {
      try {
        return (await fetchHomeProducts(16)) as Product[];
      } catch {
        return [] as Product[];
      }
    },
    initialData: loaderData,
    staleTime: 60_000,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
  });

  const list: Product[] = (Array.isArray(products) ? products : Array.isArray(loaderData) ? loaderData : []).filter(
    (p): p is Product => Boolean(p && typeof p === "object" && typeof p.id === "string" && p.id),
  );
  const featuredProducts = list.slice(0, 8);
  const justForYouProducts = list.slice(0, 8);

  return (
    <div className="bg-[#F8FAFC] min-h-screen pb-12">
      <HomeHeroSlider />

      <TrustFeaturesStrip />

      {/* Invisible H1 for SEO keyword indexing without cluttering customer shopping experience */}
      <h1 className="sr-only">
        Smart Zone Pakistan (SmartZone PK) - IoT Sensors, Gadgets &amp; Smart Home Store
      </h1>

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

      <HomeHotSelling products={list} />
      <HomeTopBrands products={list} />

      {/* Just For You (Main Catalog Recommendation Section) */}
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

      <HomeSolutionsStrip />

      
    </div>
  );
}
