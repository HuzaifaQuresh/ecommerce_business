import { useEffect, useState } from "react";
import { MessageCircle, Minus, Plus, ShoppingCart, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fmtPKR } from "@/lib/format";
import type { ProductRow } from "@/types/commerce";
import { cn } from "@/lib/utils";

type Props = {
  product: ProductRow;
  qty: number;
  setQty: React.Dispatch<React.SetStateAction<number>>;
  onAddToCart: () => void;
  onBuyNow: () => void;
  waUrl?: string;
  inStock: boolean;
};

export function ProductMobileStickyBar({
  product,
  qty,
  setQty,
  onAddToCart,
  onBuyNow,
  waUrl,
  inStock,
}: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 340) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const pricePkr = Number(product.price_pkr) || 0;
  const maxStock =
    product.availability === "in_stock" ? Math.max(0, Number(product.stock) || 0) : undefined;

  return (
    <div
      className={cn(
        "fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/90 bg-white/95 p-3 backdrop-blur-md shadow-[0_-10px_25px_rgba(0,0,0,0.1)] transition-transform duration-300 lg:hidden",
        visible ? "translate-y-0" : "translate-y-full pointer-events-none",
      )}
    >
      <div className="mx-auto flex max-w-md items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.title}
              className="h-10 w-10 shrink-0 rounded-lg border border-slate-200 object-cover"
            />
          ) : null}
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-slate-800">{product.title}</div>
            <div className="text-sm font-extrabold text-[#0B192C]">
              {fmtPKR(pricePkr * qty)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white shadow-2xs">
            <button
              type="button"
              onClick={() => setQty((q) => Math.max(1, q - 1))}
              className="px-2 h-full text-slate-600 hover:bg-slate-100 transition"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[1.25rem] text-center text-xs font-bold text-slate-900">
              {qty}
            </span>
            <button
              type="button"
              onClick={() =>
                setQty((q) => {
                  const next = q + 1;
                  if (maxStock !== undefined && next > maxStock) return maxStock;
                  return next;
                })
              }
              disabled={maxStock !== undefined && qty >= maxStock}
              className="px-2 h-full text-slate-600 hover:bg-slate-100 transition disabled:opacity-40"
              aria-label="Increase quantity"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <Button
            size="sm"
            variant="outline"
            disabled={!inStock}
            onClick={onAddToCart}
            className="h-9 px-2.5 font-bold border-[#0052B4] text-[#0052B4] hover:bg-blue-50"
            aria-label="Add to cart"
          >
            <ShoppingCart className="h-4 w-4" />
          </Button>

          <Button
            size="sm"
            disabled={!inStock}
            onClick={onBuyNow}
            className="h-9 bg-[#FF7A00] px-3 font-bold text-white hover:bg-[#E56E00] shadow-sm"
          >
            <Zap className="mr-1 h-3.5 w-3.5 fill-current" />
            Buy Now
          </Button>

          {waUrl && inStock && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Order on WhatsApp"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#25D366] text-white shadow-sm hover:bg-[#20BD5A] transition"
            >
              <MessageCircle className="h-4 w-4 fill-current" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
