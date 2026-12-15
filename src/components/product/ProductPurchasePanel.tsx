import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ShoppingCart,
  Star,
  Minus,
  Plus,
  Wifi,
  Zap,
  Cpu,
  Heart,
  Share2,
  ShieldCheck,
  Truck,
  Headset,
  Tag,
  Check,
  MessageCircle,
} from "lucide-react";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { cleanSetting, buildWhatsAppUrl } from "@/lib/whatsapp";
import { ProductMobileStickyBar } from "./ProductMobileStickyBar";
import { fmtPKR, AVAILABILITY_LABEL } from "@/lib/format";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/hooks/useAuth";
import { useWishlist } from "@/contexts/WishlistContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { ProductRow } from "@/types/commerce";
import { calcVoucherDiscount } from "@/api/vouchers";
import type { Voucher } from "@/types/commerce";
import { cn } from "@/lib/utils";

type Props = {
  product: ProductRow;
  activeVoucher?: Voucher | null;
  /** Small label above the title (editor "Kicker"). */
  kicker?: string;
  /** When set, shows a "Get a quote" link that jumps to the quote form. */
  quoteButtonText?: string;
  /** Small card label, e.g. "New". */
  badge?: string;
};

export function ProductPurchasePanel({
  product,
  activeVoucher,
  kicker,
  quoteButtonText,
  badge,
}: Props) {
  const { add } = useCart();
  const { user } = useAuth();
  const { isWishlisted, toggleWishlist, setDrawerOpen: openWishlistDrawer } = useWishlist();
  const { data: settings } = useSiteSettings();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);

  // Shown only after the page has loaded in the browser: site settings arrive after the first
  // paint there, so drawing it on the server would not match (React hydration error).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // "Order on WhatsApp" — same number as the site's WhatsApp button (admin → Settings).
  const waPhone =
    cleanSetting(settings?.whatsapp_number) || cleanSetting(settings?.contact_phone) || "";
  const waOrderUrl =
    mounted && waPhone
      ? buildWhatsAppUrl(
          waPhone,
          [
            "Assalam o Alaikum SmartZone,",
            `I want to order: ${product.title}`,
            `Quantity: ${qty}`,
            Number(product.price_pkr) > 0 ? `Price: ${fmtPKR(product.price_pkr)} each` : "",
            `Link: https://smartzone.pk/products/${product.slug}`,
          ]
            .filter(Boolean)
            .join("\n"),
        )
      : null;
  const [copied, setCopied] = useState(false);

  const discountPct = Number(product.discount_pct) || 0;
  const pricePkr = Number(product.price_pkr) || 0;
  /** No price = quote-only product: hide cart buttons, show "Get a quote". */
  const quoteOnly = !(pricePkr > 0);
  const inStock = !quoteOnly && product.availability === "in_stock" && product.stock > 0;
  /** "In stock" with 0 left = sold out (hidden from the shop; direct links show "Out of stock"). */
  const soldOut = !quoteOnly && product.availability === "in_stock" && !(product.stock > 0);
  /** "On demand" items are still sold (supplier lead time). */
  const orderable = !quoteOnly && (inStock || product.availability === "on_demand");
  const maxStock =
    product.availability === "in_stock" ? Math.max(0, Number(product.stock) || 0) : undefined;
  const original = discountPct > 0 ? pricePkr / (1 - discountPct / 100) : null;

  const safeTags = Array.isArray(product.tags) ? product.tags : [];
  const safeSpecs =
    product.specs && typeof product.specs === "object"
      ? (product.specs as Record<string, string>)
      : {};

  const iotMeta = [
    {
      icon: Wifi,
      label: "Protocol",
      value:
        safeSpecs?.protocol ||
        safeTags.find((t) => /zigbee|wifi|matter|bluetooth|lora|z-wave/i.test(t)) ||
        "Zigbee 3.0",
    },
    {
      icon: Zap,
      label: "Power",
      value: safeSpecs?.power || "12V DC / Battery",
    },
    {
      icon: Cpu,
      label: "Ecosystem",
      value: safeSpecs?.ecosystem || "Tuya Smart / Smart Life",
    },
  ];

  const cartPayload = {
    id: product.id,
    title: product.title,
    price_pkr: product.price_pkr,
    image_url: product.image_url,
    slug: product.slug,
  };

  const buyNow = () => {
    if (!orderable) {
      toast.error("Item not available");
      return;
    }
    const capped = maxStock !== undefined ? Math.min(qty, maxStock) : qty;
    if (maxStock !== undefined && qty > maxStock) {
      toast.message(`Only ${maxStock} left — quantity adjusted.`);
      setQty(maxStock);
    }
    add(cartPayload, capped, { openDrawer: false, maxStock });
    if (!user) {
      navigate({ to: "/auth", search: { redirect: "/checkout", tab: "signin" } });
      return;
    }
    navigate({ to: "/checkout" });
  };

  const isFav = isWishlisted(product.id);

  const handleAddToCart = () => {
    const capped = maxStock !== undefined ? Math.min(qty, maxStock) : qty;
    if (maxStock !== undefined && qty > maxStock) {
      toast.message(`Only ${maxStock} left — quantity adjusted.`);
      setQty(maxStock);
    }
    add(cartPayload, capped, { maxStock });
    toast.success("Added to cart");
  };

  const handleToggleWishlist = () => {
    toggleWishlist({
      id: product.id,
      title: product.title,
      price_pkr: product.price_pkr,
      image_url: product.image_url,
      slug: product.slug,
      category: product.category,
    });
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const shareData = {
      title: product.title,
      text: `Check out ${product.title} on SmartZone Pakistan!`,
      url,
    };

    if (
      typeof navigator !== "undefined" &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare(shareData)
    ) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        toast.success("Product link copied to clipboard!");
        setTimeout(() => setCopied(false), 2500);
        return;
      } catch {
        // Fallback
      }
    }

    toast.info(`Link: ${url}`);
  };

  return (
    <div>
      <div className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
        {kicker?.trim() || product.manufacturer || "SmartZone"}
        {badge?.trim() ? (
          <span className="ml-2 rounded bg-[#FF7A00] px-1.5 py-0.5 text-[10px] font-bold normal-case tracking-normal text-white">
            {badge.trim()}
          </span>
        ) : null}
      </div>
      <h1 className="text-2xl sm:text-3xl font-bold mt-1 text-[#0B192C]">{product.title}</h1>
      <div className="flex items-center gap-2 mt-2 text-sm">
        {Number(product.rating) > 0 ? (
          <div className="flex items-center gap-1 text-[#F59E0B]">
            <Star className="h-4 w-4 fill-current" />
            <span className="text-[#0B192C] font-bold">{Number(product.rating).toFixed(1)}</span>
          </div>
        ) : null}
        <span className="text-slate-500">{product.category}</span>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <span className="text-3xl sm:text-4xl font-black text-[#0B192C]">
          {quoteOnly ? "Price on request" : fmtPKR(product.price_pkr)}
        </span>
        {!quoteOnly && original && (
          <>
            <span className="text-lg text-slate-400 line-through">
              {fmtPKR(Math.round(original))}
            </span>
            <span className="bg-[#FF7A00] text-white text-xs font-bold px-2 py-0.5 rounded shadow-xs">
              -{product.discount_pct}%
            </span>
          </>
        )}
      </div>

      {activeVoucher && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#FF7A00]/10 text-[#FF7A00] border border-[#FF7A00]/20 px-3 py-2 text-sm font-semibold">
          <Tag className="h-4 w-4" />
          Voucher {activeVoucher.code}: save up to{" "}
          {fmtPKR(calcVoucherDiscount(activeVoucher, product.price_pkr * qty))} at checkout
        </div>
      )}

      <div className="mt-4">
        <Badge
          variant={inStock ? "default" : "secondary"}
          className={
            inStock
              ? "bg-emerald-600 text-white font-semibold"
              : orderable
                ? "bg-blue-50 text-[#0052B4] border border-blue-200 font-semibold"
                : ""
          }
        >
          {soldOut
            ? "Out of stock"
            : AVAILABILITY_LABEL[product.availability || "in_stock"] || "In Stock"}
          {inStock && ` • ${product.stock} available`}
        </Badge>
      </div>

      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2">
        {iotMeta.map(({ icon: Icon, label, value }) => (
          <div key={label} className="rounded-lg border border-[#E2E8F0] bg-white p-3 shadow-xs">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-slate-500">
              <Icon className="h-3 w-3 text-[#0052B4]" /> {label}
            </div>
            <div className="text-sm font-bold text-[#0B192C] mt-1 truncate">{value}</div>
          </div>
        ))}
      </div>

      {safeTags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {safeTags.map((t) => (
            <Badge key={t} variant="outline" className="border-[#E2E8F0] text-slate-600">
              #{t}
            </Badge>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-3">
        {/* Quantity selector row */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-slate-700">Quantity:</span>
            <div className="inline-flex items-center border border-[#E2E8F0] bg-white rounded-xl shadow-xs h-11">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3.5 h-full hover:bg-slate-100 transition-colors text-slate-600 rounded-l-xl flex items-center justify-center"
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="px-4 font-bold text-[#0B192C] min-w-[2.5rem] text-center text-sm">
                {qty}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQty((q) => {
                    const next = q + 1;
                    if (maxStock !== undefined && next > maxStock) {
                      toast.message(`Only ${maxStock} in stock.`);
                      return maxStock;
                    }
                    return next;
                  })
                }
                disabled={maxStock !== undefined && qty >= maxStock}
                className="px-3.5 h-full hover:bg-slate-100 transition-colors text-slate-600 rounded-r-xl flex items-center justify-center disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {inStock ? (
            <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
              {product.stock > 0 ? `${product.stock} in stock` : "In Stock"}
            </span>
          ) : orderable ? (
            <span className="text-xs text-[#0052B4] font-semibold bg-blue-50 px-3 py-1.5 rounded-full border border-blue-200">
              Available on demand
            </span>
          ) : (
            <span className="text-xs text-slate-600 font-semibold bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200">
              {soldOut ? "Out of stock" : "Currently unavailable"}
            </span>
          )}
        </div>

        {/* Action Buttons: Add to Cart and Buy Now */}
        <div
          className={cn(
            "flex flex-col sm:flex-row items-stretch gap-3 pt-1",
            quoteOnly && "hidden",
          )}
        >
          <Button
            size="lg"
            variant="outline"
            disabled={!orderable}
            onClick={handleAddToCart}
            className="flex-1 h-12 py-3.5 border-2 border-[#0052B4] text-[#0052B4] bg-white hover:bg-blue-50 font-bold rounded-xl text-sm sm:text-base transition inline-flex items-center justify-center gap-2"
          >
            <ShoppingCart className="h-5 w-5 shrink-0" />
            <span>Add to Cart</span>
          </Button>

          <Button
            size="lg"
            disabled={!orderable}
            onClick={buyNow}
            className="flex-1 h-12 py-3.5 bg-[#FF7A00] hover:bg-[#E56E00] text-white font-bold rounded-xl text-sm sm:text-base shadow-md hover:shadow-lg transition inline-flex items-center justify-center gap-2 border-0"
          >
            <Zap className="h-5 w-5 shrink-0 fill-current" />
            <span>Buy Now</span>
          </Button>
        </div>

        {waOrderUrl ? (
          <a
            href={waOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2.5 w-full h-11 bg-[#25D366] hover:bg-[#20BD5A] text-white font-bold text-sm rounded-xl transition shadow-2xs hover:shadow-sm inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="h-4 w-4 fill-current shrink-0" />
            <span>Order on WhatsApp</span>
          </a>
        ) : null}

        {/* Engineering Trust & Delivery Assurances */}
        <div className="mt-3.5 grid grid-cols-2 gap-2 text-[11px] text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl p-2.5">
          <div className="flex items-center gap-1.5 font-medium">
            <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span>100% Genuine & Tested ICs</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <Truck className="h-3.5 w-3.5 text-[#0052B4] shrink-0" />
            <span>Pan-Pakistan COD Delivery</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span>Physical Store: Blue Area, ISB</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium">
            <Headset className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
            <span>Free Hardware Tech Support</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={handleToggleWishlist}
          className={cn(
            "inline-flex items-center gap-1.5 font-medium px-3 py-1.5 rounded-md border transition-all cursor-pointer",
            isFav
              ? "bg-rose-50 text-rose-600 border-rose-200 hover:bg-rose-100 shadow-sm"
              : "text-muted-foreground hover:text-foreground hover:bg-muted/60 border-border",
          )}
        >
          <Heart
            className={cn(
              "h-4 w-4 transition-transform active:scale-125",
              isFav && "fill-rose-500 text-rose-500",
            )}
          />
          {isFav ? "Saved in Wishlist" : "Add to Wishlist"}
        </button>

        <span className="text-muted-foreground/40">•</span>

        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1.5 font-medium text-muted-foreground hover:text-foreground hover:bg-muted/60 px-3 py-1.5 rounded-md border border-border transition-all cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4 text-emerald-600" />
              <span className="text-emerald-600">Copied Link!</span>
            </>
          ) : (
            <>
              <Share2 className="h-4 w-4" />
              <span>Share Product</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => openWishlistDrawer(true)}
          className="ml-auto text-xs text-primary hover:underline font-medium"
        >
          View Wishlist →
        </button>
      </div>

      {quoteButtonText ? (
        <Button asChild variant="outline" className="mt-4 w-full min-h-[44px] font-semibold">
          <a href="#quote">{quoteButtonText}</a>
        </Button>
      ) : null}

      <div className="mt-8 grid grid-cols-3 gap-3 text-xs text-muted-foreground">
        {[
          [ShieldCheck, "1-Year Warranty"],
          [Truck, "Pan-Pakistan Shipping"],
          [Headset, "Engineer Support"],
        ].map(([Icon, label]) => {
          const I = Icon as typeof ShieldCheck;
          return (
            <div
              key={label as string}
              className="flex flex-col items-center gap-1 p-3 rounded-lg border bg-card"
            >
              <I className="h-5 w-5 text-primary" />
              <span>{label as string}</span>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Bar for Mobile View */}
      <ProductMobileStickyBar
        product={product}
        qty={qty}
        setQty={setQty}
        onAddToCart={handleAddToCart}
        onBuyNow={buyNow}

        inStock={orderable}
      />
    </div>
  );
}
