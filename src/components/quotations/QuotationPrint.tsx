import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSiteSettings, SITE_SETTINGS_QUERY_KEY } from "@/api/settings";
import { quoteAmount, quoteSubtotal, quoteTotal, quoteValidUntil, type QuoteDraft } from "@/api/quotations";
import { fmtPKR } from "@/lib/format";
import { optimizeProductImageUrl } from "@/lib/product-image";
import { receiptDetailsFromSettings } from "@/lib/storefront-contact";

const FALLBACK_LOGO = "/smartzone-logo.png";

function printImageSrc(url: string) {
  const raw = url.trim();
  if (!raw) return "";
  if (raw.startsWith("data:") || raw.startsWith("blob:")) return raw;
  if (raw.includes("wsrv.nl")) return raw;
  return optimizeProductImageUrl(raw, "thumb") || raw;
}

function siteLogoFromSettings(settings?: Record<string, unknown> | null): string {
  const raw = settings?.site_logo;
  if (typeof raw !== "string") return FALLBACK_LOGO;
  const cleaned = raw.replace(/^"|"$/g, "").trim();
  if (!cleaned || cleaned === "null" || cleaned === "undefined") return FALLBACK_LOGO;
  try {
    const parsed = JSON.parse(cleaned);
    if (typeof parsed === "string" && parsed.trim()) return parsed.trim();
  } catch {
    /* plain URL string */
  }
  return cleaned.startsWith("http") || cleaned.startsWith("/") || cleaned.startsWith("data:")
    ? cleaned
    : FALLBACK_LOGO;
}

/** Print sheet — kept off-screen (not display:none) so images preload before Print. */
export function QuotationPrint({ quote }: { quote: QuoteDraft }) {
  const { data: settings } = useQuery({
    queryKey: SITE_SETTINGS_QUERY_KEY,
    queryFn: fetchSiteSettings,
  });
  const receipt = receiptDetailsFromSettings(settings);
  const logoSrc = useMemo(() => siteLogoFromSettings(settings), [settings]);
  const contactLine = [receipt.email, receipt.phone, receipt.phone_2].filter(Boolean).join(" · ");
  const subtotal = quoteSubtotal(quote.lines);
  const total = quoteTotal(quote);
  const issued = quote.created_at ? new Date(quote.created_at) : new Date();
  const until = quoteValidUntil(quote.created_at, quote.valid_days);
  const showWatermark = quote.show_watermark !== false;

  useEffect(() => {
    const urls = [
      logoSrc,
      ...quote.lines.map((line) => printImageSrc(line.image_url || "")).filter(Boolean),
    ];
    const loaders = urls.map((src) => {
      const img = new Image();
      img.decoding = "sync";
      img.src = src;
      return img;
    });
    return () => {
      for (const img of loaders) img.src = "";
    };
  }, [quote.lines, logoSrc]);

  return (
    <div className="sz-print-sheet pointer-events-none absolute -left-[10000px] top-0 w-[720px] text-black print:pointer-events-auto print:static print:left-auto print:top-auto print:w-full print:p-0">
      <div className="relative mx-auto max-w-[720px] space-y-5 overflow-hidden text-[12px] leading-relaxed">
        {showWatermark ? (
          <div
            className="sz-print-watermark pointer-events-none absolute inset-0 z-0 flex items-center justify-center"
            aria-hidden
          >
            <div className="flex rotate-[-28deg] flex-col items-center gap-2 opacity-[0.08]">
              <img
                src={logoSrc}
                alt=""
                width={220}
                height={220}
                className="sz-print-logo-mark h-[200px] w-[200px] object-contain"
              />
              <div className="text-4xl font-black tracking-tight text-black">{receipt.shop_name}</div>
              <div className="text-lg font-semibold tracking-widest text-black">smartzone.pk</div>
            </div>
          </div>
        ) : null}

        <div className="relative z-10 space-y-5">
          <header className="flex items-start justify-between gap-4 border-b border-black pb-3">
            <div className="flex min-w-0 items-start gap-3">
              <img
                src={logoSrc}
                alt={receipt.shop_name}
                width={72}
                height={72}
                loading="eager"
                decoding="sync"
                className="sz-print-brand-logo h-[72px] w-[72px] shrink-0 object-contain"
              />
              <div className="min-w-0 pt-0.5">
                <div className="text-xl font-black tracking-tight">{receipt.shop_name}</div>
                <div className="text-[11px] font-semibold text-neutral-700">smartzone.pk</div>
                <div className="text-[11px] text-neutral-600">{receipt.address}</div>
                <div className="text-[11px] text-neutral-600">{contactLine}</div>
              </div>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-sm font-bold uppercase tracking-wide">Quotation</div>
              <div className="font-mono text-[11px]">{quote.quote_no}</div>
              <div className="text-[11px] text-neutral-600">
                {issued.toLocaleDateString("en-PK", { dateStyle: "medium" })}
              </div>
              <div className="text-[11px] text-neutral-600">
                Valid until {until.toLocaleDateString("en-PK", { dateStyle: "medium" })}
              </div>
            </div>
          </header>

          <section>
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Prepared for
            </div>
            <div className="font-semibold">{quote.customer_name || "—"}</div>
            {quote.phone ? <div>{quote.phone}</div> : null}
            {quote.email ? <div>{quote.email}</div> : null}
            {quote.address ? <div className="whitespace-pre-wrap">{quote.address}</div> : null}
          </section>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-black">
                <th className="py-2 pr-2 font-bold w-[72px]">Photo</th>
                <th className="py-2 pr-2 font-bold">Item</th>
                <th className="py-2 px-2 font-bold text-right">Qty</th>
                <th className="py-2 px-2 font-bold text-right">Price</th>
                <th className="py-2 pl-2 font-bold text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {quote.lines.map((line) => {
                const photo = printImageSrc(line.image_url || "");
                return (
                  <tr key={line.key} className="border-b border-neutral-200 align-middle">
                    <td className="py-2.5 pr-2">
                      {photo ? (
                        <img
                          src={photo}
                          alt={line.title || "Product"}
                          width={64}
                          height={64}
                          loading="eager"
                          decoding="sync"
                          className="sz-print-img h-16 w-16 rounded border border-neutral-300 bg-white object-contain"
                        />
                      ) : (
                        <span
                          className="inline-flex h-16 w-16 items-center justify-center rounded border border-dashed border-neutral-300 text-[9px] text-neutral-400"
                          aria-hidden
                        >
                          —
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2 font-medium">{line.title}</td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {quoteAmount(line.quantity) || ""}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums">
                      {fmtPKR(quoteAmount(line.price_pkr))}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums font-semibold">
                      {fmtPKR(quoteAmount(line.quantity) * quoteAmount(line.price_pkr))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <section className="ml-auto w-64 space-y-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{fmtPKR(subtotal)}</span>
            </div>
            {quoteAmount(quote.discount_pkr) > 0 ? (
              <div className="flex justify-between">
                <span>Discount</span>
                <span className="tabular-nums">−{fmtPKR(quoteAmount(quote.discount_pkr))}</span>
              </div>
            ) : null}
            {quoteAmount(quote.extra_pkr) > 0 ? (
              <div className="flex justify-between">
                <span>Extra charges</span>
                <span className="tabular-nums">{fmtPKR(quoteAmount(quote.extra_pkr))}</span>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-black pt-2 text-sm font-black">
              <span>Total</span>
              <span className="tabular-nums">{fmtPKR(total)}</span>
            </div>
          </section>

          {quote.notes ? <p className="whitespace-pre-wrap text-[11px]">Notes: {quote.notes}</p> : null}

          <footer className="border-t border-neutral-300 pt-3 text-[10px] text-neutral-500">
            This quotation from {receipt.shop_name} is valid for {quoteAmount(quote.valid_days) || 7}{" "}
            day{(quoteAmount(quote.valid_days) || 7) === 1 ? "" : "s"}. Prices may change after that
            date.
          </footer>
        </div>
      </div>
    </div>
  );
}

/** Wait until quote print images are decoded (or timeout) before window.print(). */
export async function waitForQuotePrintImages(timeoutMs = 4000) {
  if (typeof document === "undefined") return;
  const imgs = Array.from(
    document.querySelectorAll<HTMLImageElement>(
      ".sz-print-sheet img.sz-print-img, .sz-print-sheet img.sz-print-brand-logo, .sz-print-sheet img.sz-print-logo-mark",
    ),
  );
  if (!imgs.length) return;

  await Promise.race([
    Promise.all(
      imgs.map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete && img.naturalWidth > 0) {
              resolve();
              return;
            }
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
          }),
      ),
    ),
    new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
  ]);
}
