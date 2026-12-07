import { AlertTriangle, CheckCircle2, Info, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  analyzeProductSeo,
  resolveProductSeo,
  suggestMetaDescription,
  suggestSeoTitle,
  type ProductEditorial,
  type ProductSeoVisibility,
  type SeoCheck,
} from "@/lib/product-editorial";
import { cn } from "@/lib/utils";
import { ImagePickField } from "@/components/admin/MediaLibrary";
import { productPageStructuredData } from "@/lib/seo";

type Seo = ProductEditorial["seo"];

export type SeoPanelProduct = {
  title: string;
  slug: string;
  description: string;
  image_url: string;
  price_pkr: number | "";
  availability?: string;
  manufacturer?: string;
  category?: string;
  sku?: string;
};

export function getProductSeoAnalysis(product: SeoPanelProduct, editorial: ProductEditorial) {
  const resolved = resolveProductSeo(
    {
      title: product.title,
      description: product.description,
      price_pkr: Number(product.price_pkr) || null,
      image_url: product.image_url,
    },
    editorial,
  );
  const analysis = analyzeProductSeo({
    title: resolved.title,
    description: resolved.description,
    keyword: editorial.seo.focusKeyword,
    slug: product.slug,
    content: product.description,
    lead: editorial.card.summary,
    featuredImage: product.image_url,
    titleIsAuto: resolved.titleIsAuto,
    productTitle: product.title,
    descriptionIsAuto: resolved.descriptionIsAuto,
  });
  return {
    effectiveTitle: resolved.title,
    effectiveDescription: resolved.description,
    analysis,
  };
}

function counterClass(len: number, min: number, max: number) {
  if (!len) return "text-muted-foreground";
  return len > max ? "text-red-600" : len < min ? "text-amber-600" : "text-emerald-600";
}

function CheckIcon({ status }: { status: SeoCheck["status"] }) {
  if (status === "good") return <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />;
  if (status === "bad") return <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />;
  return <Info className="h-5 w-5 shrink-0 text-amber-500" />;
}

/** Shows whether an SEO field follows the product content or holds custom text. */
function LinkState({
  custom,
  linkedText,
  resetText,
  onReset,
}: {
  custom: boolean;
  linkedText: string;
  resetText: string;
  onReset: () => void;
}) {
  return custom ? (
    <p className="mt-1 text-xs text-muted-foreground">
      Custom text ·{" "}
      <button
        type="button"
        onClick={onReset}
        className="font-medium text-[#0052B4] hover:underline"
      >
        {resetText}
      </button>
    </p>
  ) : (
    <p className="mt-1 text-xs font-medium text-emerald-700">● {linkedText}</p>
  );
}

export function scoreTone(score: number) {
  return score >= 80 ? "bg-emerald-500" : score >= 50 ? "bg-amber-500" : "bg-red-500";
}

export function ProductSeoPanel({
  product,
  editorial,
  onChange,
  imageExtraUrls,
  faqs = [],
}: {
  product: SeoPanelProduct;
  editorial: ProductEditorial;
  onChange: (seo: Seo) => void;
  imageExtraUrls?: string[];
  faqs?: { question: string; answer: string }[];
}) {
  const seo = editorial.seo;
  const set = (patch: Partial<Seo>) => onChange({ ...seo, ...patch });
  const { effectiveTitle, effectiveDescription, analysis } = getProductSeoAnalysis(
    product,
    editorial,
  );
  const slug = product.slug || "your-product";

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-[1fr_200px]">
        <div>
          <p className="mb-2 text-sm font-semibold">Search preview</p>
          <div className="rounded-lg border bg-white p-4 text-left dark:bg-slate-950">
            <p className="truncate text-xs text-slate-600 dark:text-slate-400">
              smartzone.pk › products › {slug}
            </p>
            <p className="mt-1 line-clamp-1 text-lg leading-snug text-[#1a0dab] dark:text-blue-400">
              {effectiveTitle || (
                <span className="italic text-red-600">
                  Add a product title to see the Google headline
                </span>
              )}
            </p>
            <p className="mt-1 line-clamp-2 text-sm text-slate-700 dark:text-slate-300">
              {effectiveDescription}
            </p>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Leave the fields below empty to use the title and lead paragraph automatically.
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <p className="text-sm font-semibold">SEO score</p>
          <p className="mt-1 text-4xl font-black">
            {analysis.score}
            <span className="text-base font-medium text-muted-foreground">/100</span>
          </p>
          <div className="mt-2 h-1.5 rounded-full bg-muted">
            <div
              className={cn("h-1.5 rounded-full transition-all", scoreTone(analysis.score))}
              style={{ width: `${analysis.score}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border p-4">
        <div>
          <Label htmlFor="seo-kw">Focus keyword</Label>
          <Input
            id="seo-kw"
            value={seo.focusKeyword}
            onChange={(e) => set({ focusKeyword: e.target.value })}
            placeholder="e.g. zigbee motion sensor"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="seo-title">SEO title</Label>
            <span className={cn("text-xs", counterClass(effectiveTitle.length, 30, 60))}>
              {effectiveTitle.length} / 60{seo.title.trim() ? "" : " (auto)"}
            </span>
          </div>
          <div className="flex gap-2">
            <Input
              id="seo-title"
              value={seo.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder={effectiveTitle}
            />
            <Button
              type="button"
              variant="outline"
              title="Generate a 30–60 character title"
              onClick={() =>
                set({ title: suggestSeoTitle({ title: product.title, keyword: seo.focusKeyword }) })
              }
            >
              <Wand2 className="h-4 w-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Generate</span>
            </Button>
          </div>
          <LinkState
            custom={Boolean(seo.title.trim())}
            linkedText="Linked to the product title — updates automatically"
            onReset={() => set({ title: "" })}
            resetText="follow product title"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="seo-desc">Meta description</Label>
            <span className={cn("text-xs", counterClass(effectiveDescription.length, 120, 160))}>
              {effectiveDescription.length} / 160{seo.description.trim() ? "" : " (auto)"}
            </span>
          </div>
          <Textarea
            id="seo-desc"
            rows={3}
            value={seo.description}
            onChange={(e) => set({ description: e.target.value })}
            placeholder={effectiveDescription}
          />
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
            <LinkState
              custom={Boolean(seo.description.trim())}
              linkedText="Linked to the lead paragraph / description — updates automatically"
              onReset={() => set({ description: "" })}
              resetText="follow product description"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                set({
                  description: suggestMetaDescription({
                    title: product.title,
                    keyword: seo.focusKeyword,
                    summary: editorial.card.summary,
                    content: product.description,
                    price_pkr: Number(product.price_pkr) || null,
                  }),
                })
              }
            >
              <Wand2 className="mr-1.5 h-3.5 w-3.5" /> Generate
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label>Search engine visibility</Label>
            <Select
              value={seo.visibility}
              onValueChange={(v) => set({ visibility: v as ProductSeoVisibility })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="index_follow">Index, follow (recommended)</SelectItem>
                <SelectItem value="noindex_follow">No index, follow links</SelectItem>
                <SelectItem value="noindex_nofollow">No index, no follow</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="seo-canonical">Canonical URL (optional)</Label>
            <Input
              id="seo-canonical"
              value={seo.canonicalUrl}
              onChange={(e) => set({ canonicalUrl: e.target.value })}
              placeholder="Only if this content duplicates another page"
            />
            {seo.canonicalUrl.trim() && !/^https:\/\//i.test(seo.canonicalUrl.trim()) ? (
              <p className="mt-1 text-xs text-red-600">Use a full https:// address.</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border p-4">
        <p className="font-semibold">Social sharing</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="seo-share-title">Share title</Label>
            <Input
              id="seo-share-title"
              value={seo.shareTitle}
              onChange={(e) => set({ shareTitle: e.target.value })}
              placeholder="Defaults to the SEO title"
            />
          </div>
          <div>
            <p className="mb-1 text-sm font-medium">Share image</p>
            <ImagePickField
              compact
              title="Share image"
              extraUrls={imageExtraUrls}
              value={seo.shareImageUrl}
              onChange={(url) => set({ shareImageUrl: url })}
              help={
                seo.shareImageUrl
                  ? "Best at 1200 × 630."
                  : "Best at 1200 × 630. Defaults to the featured image."
              }
            />
          </div>
        </div>
        <div>
          <Label htmlFor="seo-share-desc">Share description</Label>
          <Textarea
            id="seo-share-desc"
            rows={2}
            value={seo.shareDescription}
            onChange={(e) => set({ shareDescription: e.target.value })}
            placeholder="Defaults to the meta description"
          />
        </div>
      </div>

      <details className="group rounded-lg border p-4">
        <summary className="cursor-pointer font-semibold">
          Advanced: structured data (JSON-LD)
        </summary>
        <p className="mt-2 text-xs text-muted-foreground">
          This is what Google reads about the product (built automatically from the fields above,
          including the FAQ). Check it with Google’s Rich Results Test after saving.
        </p>
        <pre className="mt-3 max-h-80 overflow-auto rounded-md bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-100">
          {JSON.stringify(
            productPageStructuredData({
              title: product.title || "Product title",
              slug,
              description: effectiveDescription,
              image_url: product.image_url || null,
              price_pkr: Number(product.price_pkr) || null,
              availability: product.availability,
              manufacturer: product.manufacturer,
              category: product.category,
              sku: product.sku,
              faqs,
            }),
            null,
            2,
          )}
        </pre>
      </details>

      <div className="rounded-lg border p-4">
        <p className="mb-2 font-semibold">Analysis</p>
        <ul className="divide-y">
          {analysis.checks.map((check) => (
            <li key={check.id} className="flex items-start gap-3 py-2.5">
              <CheckIcon status={check.status} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{check.label}</p>
                {check.detail ? (
                  <p className="text-xs text-muted-foreground">{check.detail}</p>
                ) : null}
              </div>
              {check.max ? (
                <span
                  className={cn(
                    "shrink-0 text-xs font-semibold tabular-nums",
                    check.earned === check.max ? "text-emerald-600" : "text-muted-foreground",
                  )}
                  title="Points earned / available"
                >
                  {check.earned}/{check.max}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
