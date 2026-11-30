import React from "react";
import { Link } from "@tanstack/react-router";
import { ShoppingCart, Star, Heart } from "lucide-react";
import { fmtPKR } from "@/lib/format";
import { useCart } from "@/contexts/CartContext";
import { useWishlist } from "@/contexts/WishlistContext";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { ProductStorefrontImage } from "@/components/site/ProductStorefrontImage";
import { cn } from "@/lib/utils";

export type Product = {
  id: string;
  title: string;
  slug: string;
  price_pkr: number;
  image_url: string | null;
  category: string;
  manufacturer: string | null;
  discount_pct: number;
  availability: string;
  rating: number | null;
  stock: number;
  specs?: Record<string, unknown>;
  tags?: string[];
  /** Editor "Card heading": shorter name for listing cards. */
  card_heading?: string | null;
  /** Editor "Badge", e.g. "New". */
  badge?: string | null;
};

export const ProductCard = React.memo(function ProductCard({
  p,
  view = "grid",
  priority = false,
}: {
  p: Product;
  view?: "grid" | "list";
  priority?: boolean;
}) {
  const { add } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const original = p.discount_pct > 0 ? p.price_pkr / (1 - p.discount_pct / 100) : null;
  const stockQty = Math.max(0, Math.floor(Number(p.stock) || 0));
  const inStock = p.availability === "in_stock" && stockQty > 0;
  const discontinued = p.availability === "obsolete";
  /** 0 units left (or marked on demand) → still orderable, shown as "Available on demand". */
  const onDemand =
    !discontinued &&
    p.availability !== "coming_soon" &&
    (p.availability === "on_demand" || stockQty <= 0);
  const orderable = inStock || onDemand;
  const lowStock = inStock && stockQty <= 5;
  const stockLabel = discontinued
    ? "Discontinued"
    : p.availability === "coming_soon"
      ? "Coming soon"
      : onDemand
        ? "Available on demand"
        : lowStock
          ? `Only ${stockQty} left`
          : "In stock";
  const stockTone =
    discontinued || p.availability === "coming_soon"
      ? "text-slate-500"
      : onDemand
        ? "text-[#0052B4]"
        : lowStock
          ? "text-amber-700"
          : "text-emerald-600";
  const detailTo = "/products/$slug" as const;
  const productSlug = p.slug || p.id;
  const isFav = isWishlisted(p.id);

  const onToggleFav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist({
      id: p.id,
      title: p.title,
      price_pkr: p.price_pkr,
      image_url: p.image_url,
      slug: productSlug,
      category: p.category,
    });
  };

  const onAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!orderable) {
      toast.error("Item not available");
      return;
    }
    add(
      {
        id: p.id,
        title: p.title,
        price_pkr: p.price_pkr,
        image_url: p.image_url,
        slug: productSlug,
      },
      1,
      inStock ? { maxStock: stockQty } : undefined,
    );
  };

  // Only show a rating the product actually has — never invented review counts.
  const ratingValue = typeof p.rating === "number" && p.rating > 0 ? p.rating : null;

  if (view === "list") {
    return (
      <div className="flex gap-4 p-4 rounded-lg border border-[#E2E8F0] bg-white hover:shadow-md transition group relative">
        <Link
          to={detailTo}
          params={{ slug: productSlug }}
          className="relative flex h-28 w-28 sm:h-36 sm:w-36 shrink-0 items-center justify-center rounded-md bg-[#F8FAFC] border border-[#E2E8F0] overflow-hidden"
        >
          <ProductStorefrontImage
            imageUrl={p.image_url}
            slug={productSlug}
            title={p.title}
            category={p.category}
            alt={
              p.title
                ? `${p.title} - SmartZone Pakistan`
                : "IoT Smart Home Device - SmartZone Pakistan"
            }
            width={144}
            height={144}
            priority={priority}
            className="mx-auto max-h-full max-w-full object-contain object-center group-hover:scale-105 transition duration-500"
          />
          {p.discount_pct > 0 && (
            <span className="absolute top-1.5 left-1.5 bg-[#FF7A00] text-white text-[10px] font-bold px-1.5 py-0.5 rounded shadow-xs">
              -{p.discount_pct}%
            </span>
          )}
        </Link>
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <Link to={detailTo} params={{ slug: productSlug }} className="block">
              <div className="text-[10px] text-slate-500 font-semibold tracking-wide uppercase">
                {p.manufacturer || "SmartZone"} • {p.category}
              </div>
              <h3
                title={p.title}
                className="text-sm font-semibold text-[#0B192C] leading-snug line-clamp-2 h-10 hover:text-[#0052B4] transition-colors mt-1"
              >
                {p.card_heading || p.title}
              </h3>
              {ratingValue ? (
                <div className="flex items-center gap-1 mt-1.5 text-xs text-[#F59E0B]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  <span className="font-bold text-[#0B192C] text-xs">{ratingValue.toFixed(1)}</span>
                </div>
              ) : null}
            </Link>
          </div>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-base sm:text-lg font-black text-[#0B192C] leading-none">
                  {fmtPKR(p.price_pkr)}
                </span>
                {original && (
                  <span className="text-xs text-slate-400 line-through">
                    {fmtPKR(Math.round(original))}
                  </span>
                )}
              </div>
              <span
                className={cn(
                  "inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-2 border",
                  onDemand
                    ? "bg-blue-50 text-[#0052B4] border-blue-100"
                    : lowStock
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : inStock
                        ? "bg-emerald-50 text-emerald-600 border-emerald-100"
                        : "bg-slate-100 text-slate-500 border-slate-200",
                )}
              >
                {stockLabel}
              </span>
            </div>
            <div>
              <Button
                size="sm"
                onClick={onAdd}
                disabled={!orderable}
                className="bg-[#FF7A00] hover:bg-[#E56E00] text-white font-bold h-9 px-4 shadow-sm transition"
                aria-label={`Add ${p.title} to cart`}
              >
                <ShoppingCart className="h-4 w-4 mr-1.5" />{" "}
                {discontinued ? "Unavailable" : "Add to Cart"}
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0052B4]/30 hover:shadow-[0_12px_28px_-12px_rgba(0,82,180,0.28)]">
      <Link
        to={detailTo}
        params={{ slug: productSlug }}
        className="relative flex aspect-square items-center justify-center overflow-hidden bg-white p-4 sm:p-5"
      >
        <ProductStorefrontImage
          imageUrl={p.image_url}
          slug={productSlug}
          title={p.title}
          category={p.category}
          alt={
            p.title
              ? `${p.title} - SmartZone Pakistan`
              : "IoT Smart Home Device - SmartZone Pakistan"
          }
          width={360}
          height={270}
          priority={priority}
          className="max-h-full max-w-full object-contain object-center mix-blend-multiply transition duration-500 group-hover:scale-[1.06]"
        />
        {p.discount_pct > 0 && (
          <span className="absolute top-2.5 left-2.5 rounded-full bg-[#FF7A00] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm sm:text-xs">
            -{p.discount_pct}%
          </span>
        )}
        {p.badge ? (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#0B192C] px-2 py-0.5 text-[10px] font-bold text-white shadow-sm sm:text-xs">
            {p.badge}
          </span>
        ) : null}
        <button
          type="button"
          onClick={onToggleFav}
          aria-label={isFav ? "Remove from wishlist" : "Add to wishlist"}
          className={cn(
            "absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-md transition-all shadow-xs z-10",
            isFav
              ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
              : "bg-white/80 text-slate-600 hover:text-rose-600 hover:bg-white",
          )}
        >
          <Heart
            className={cn("h-3.5 w-3.5 sm:h-4 sm:w-4", isFav && "fill-rose-500 text-rose-500")}
          />
        </button>
      </Link>
      <div className="flex flex-1 flex-col justify-between border-t border-slate-100 bg-white p-3 sm:p-3.5">
        <Link to={detailTo} params={{ slug: productSlug }} className="block">
          <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-[#0052B4]/70">
            {p.manufacturer || "SmartZone"}
          </div>
          <h3
            title={p.title}
            className="text-sm font-semibold text-[#0B192C] leading-snug line-clamp-2 h-10 hover:text-[#0052B4] transition-colors mt-1"
          >
            {p.card_heading || p.title}
          </h3>
          {ratingValue ? (
            <div className="flex items-center gap-1 mt-1 text-[10px] sm:text-xs text-[#F59E0B]">
              <Star className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-current" />
              <span className="font-bold text-[#0B192C] text-[10px] sm:text-xs">
                {ratingValue.toFixed(1)}
              </span>
            </div>
          ) : null}
          <div className="mt-2.5">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-base font-black leading-none text-[#0B192C] sm:text-lg">
                {fmtPKR(p.price_pkr)}
              </span>
              {original && (
                <span className="text-[10px] text-slate-400 line-through sm:text-xs">
                  {fmtPKR(Math.round(original))}
                </span>
              )}
            </div>
          </div>
        </Link>
        <div className="mt-3">
          <p className={cn("mb-2 flex items-center gap-1.5 text-[11px] font-semibold", stockTone)}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
            {stockLabel}
          </p>
          <Button
            size="sm"
            className="h-9 w-full rounded-lg bg-[#FF7A00] text-xs font-bold text-white shadow-sm transition hover:bg-[#E56E00] active:scale-[0.98]"
            onClick={onAdd}
            disabled={!orderable}
            aria-label={`Add ${p.title} to cart`}
          >
            <ShoppingCart className="h-3.5 w-3.5 mr-1.5" />{" "}
            {discontinued ? "Unavailable" : "Add to Cart"}
          </Button>
        </div>
      </div>
    </article>
  );
});
