import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { fetchProducts } from "@/api/products";
import { InfiniteMarquee } from "@/components/site/InfiniteMarquee";
import { ProductCard, type Product } from "@/components/site/ProductCard";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  catalogImageByCategory,
  catalogImagesByBrand,
  mergeShopCategories,
  mergeTopBrands,
  parseMerchOverrides,
  type ShopByCategoryItem,
  type ShopByCategoryOverride,
  type TopBrandOverride,
} from "@/lib/home-showcase";
import { optimizeProductImageUrl } from "@/lib/product-image";
import { HomeSectionHeader, homeViewAllClass } from "@/components/site/HomeSectionHeader";
import { cn } from "@/lib/utils";

function ShowcaseSectionSkeleton({ chips = 8 }: { chips?: number }) {
  return (
    <div className="px-4 sm:px-5 pb-4 sm:pb-5">
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: chips }).map((_, i) => (
          <div
            key={i}
            className="flex w-[118px] sm:w-[132px] shrink-0 flex-col items-center gap-2.5 px-2 py-1"
          >
            <span className="h-[78px] w-[78px] sm:h-[88px] sm:w-[88px] rounded-full border border-[#E2E8F0] bg-slate-100 animate-pulse" />
            <span className="h-3 w-20 rounded bg-slate-100 animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

function CategoryThumb({
  src,
  alt,
  Icon,
}: {
  src?: string | null;
  alt: string;
  Icon: ShopByCategoryItem["icon"];
}) {
  const raw = src?.trim() || "";
  const photo = raw ? optimizeProductImageUrl(raw, "card") : "";
  const imgSrc =
    photo && photo !== "/placeholder-product.svg" ? photo : raw.includes("http") ? raw : "";
  if (!imgSrc) {
    return <Icon className="h-7 w-7 sm:h-8 sm:w-8 text-[#0052B4]" strokeWidth={1.7} />;
  }
  return (
    <img
      key={imgSrc}
      src={imgSrc}
      alt={alt}
      width={88}
      height={88}
      className="h-full w-full object-contain object-center"
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={(e) => {
        const el = e.currentTarget;
        if (raw && el.src !== raw) el.src = raw;
      }}
    />
  );
}

export function HomeShopByCategories({ products }: { products: Product[] }) {
  const { data: settings, isPending } = useSiteSettings();
  const thumbCatalog = useQuery({
    queryKey: ["home-shop-category-thumbs"],
    queryFn: () => fetchProducts({ limit: 200 }),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const catalogImages = useMemo(() => {
    const source = thumbCatalog.data?.length ? thumbCatalog.data : products;
    return catalogImageByCategory(source);
  }, [thumbCatalog.data, products]);
  const items = useMemo(() => {
    const admin = parseMerchOverrides<ShopByCategoryOverride>(settings?.home_shop_categories);
    if (isPending && admin === null && !Object.keys(catalogImages).length) return [];
    return mergeShopCategories(admin, catalogImages);
  }, [settings?.home_shop_categories, catalogImages, isPending]);

  const header = (
    <HomeSectionHeader
      align="start"
      title="Shop by category"
      subtitle="Smart home, security and electronics — delivered across Pakistan."
      action={
        <Link to="/products" className={homeViewAllClass}>
          View all →
        </Link>
      }
    />
  );

  if (!items.length && isPending) {
    return (
      <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
        {header}
        <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 sm:gap-3 lg:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      </section>
    );
  }

  if (!items.length) return null;

  // Static grid (no auto-scrolling marquee): every category is visible and nothing is cut off.
  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
      {header}
      <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 sm:gap-3 lg:grid-cols-8">
        {items.slice(0, 16).map((item, idx) => {
          const Icon = item.icon;
          return (
            <Link
              key={`${item.label}::${item.category}`}
              to="/products"
              search={{ category: item.category } as never}
              className={cn(
                "group flex flex-col items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-2 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:-translate-y-0.5 hover:border-[#0052B4]/30 hover:shadow-md sm:p-3",
                idx >= 8 && "hidden sm:flex",
              )}
            >
              <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-lg bg-slate-50 p-1.5 transition group-hover:bg-[#F0F7FF]">
                <CategoryThumb src={item.image_url} alt={item.label} Icon={Icon} />
              </span>
              <span className="line-clamp-2 text-[11px] font-semibold leading-tight text-[#0B192C] group-hover:text-[#0052B4] sm:text-xs">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

/** Hot selling row. The page picks the products (so they never repeat other sections). */
export function HomeHotSelling({ items }: { items: Product[] }) {
  if (items.length < 3) return null;

  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
      <HomeSectionHeader
        align="start"
        title="Hot selling"
        subtitle="What customers are buying this week."
        action={
          <Link to="/products" className={homeViewAllClass}>
            View all →
          </Link>
        }
      />
      {/* Phones: swipeable row. Larger screens: grid. */}
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {items.map((p) => (
          <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-auto">
            <ProductCard p={p} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function HomeTopBrands({ products }: { products: Product[] }) {
  const { data: settings, isPending } = useSiteSettings();
  const merchReady = Boolean(settings) || !isPending;
  const items = useMemo(() => {
    if (!merchReady) return [];
    const admin = parseMerchOverrides<TopBrandOverride>(settings?.home_top_brands);
    return mergeTopBrands(admin, catalogImagesByBrand(products));
  }, [merchReady, products, settings?.home_top_brands]);

  if (!merchReady) {
    return (
      <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
        <HomeSectionHeader align="start" title="Top brands" />
        <ShowcaseSectionSkeleton chips={6} />
      </section>
    );
  }

  if (!items.length) return null;

  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 sm:mt-10 sm:px-6">
      <HomeSectionHeader
        align="start"
        title="Top brands"
        subtitle="Genuine products from the brands we supply."
      />
      <div className="min-w-0 overflow-hidden rounded-xl border border-slate-200/80 bg-white py-1">
        <InfiniteMarquee
          items={items}
          getKey={(item) => item.name}
          reverse
          speed={52}
          pauseOnHover={false}
          className="py-1"
          renderItem={(item) => {
            const logo = optimizeProductImageUrl(item.image_url, "card");
            const hasLogo = Boolean(item.image_url);
            return (
              <Link
                to="/products"
                search={{ brand: item.manufacturer } as never}
                className="flex w-[140px] sm:w-[160px] shrink-0 flex-col items-center gap-2 px-3 py-2"
              >
                <span className="sz-brand-logo-tile grid h-16 w-[128px] sm:h-[72px] sm:w-[140px] place-items-center rounded-xl border border-[#E2E8F0] bg-white overflow-hidden grayscale-0 opacity-100">
                  {hasLogo ? (
                    <img
                      src={logo}
                      alt={item.name}
                      className="h-full w-full object-contain p-2 grayscale-0 opacity-100"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-center">
                      <span className="block text-lg sm:text-xl font-black tracking-tight text-[#FF7A00]">
                        {item.initials}
                      </span>
                      <span className="block text-[10px] font-semibold text-[#0052B4] mt-0.5">
                        {item.name}
                      </span>
                    </span>
                  )}
                </span>
                {hasLogo ? (
                  <span className="text-[11px] font-semibold text-[#0B192C] text-center line-clamp-1">
                    {item.name}
                  </span>
                ) : null}
              </Link>
            );
          }}
        />
      </div>
    </section>
  );
}
