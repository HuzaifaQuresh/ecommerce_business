import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ProductEditorial, ProductFaqItem } from "@/lib/product-editorial";
import { cn } from "@/lib/utils";

export function ProductDetailsFaqPanel({
  editorial,
  productTitle,
  onChange,
}: {
  editorial: ProductEditorial;
  productTitle: string;
  onChange: (next: ProductEditorial) => void;
}) {
  const { card, content } = editorial;
  const setCard = (patch: Partial<ProductEditorial["card"]>) =>
    onChange({ ...editorial, card: { ...card, ...patch } });
  const setContent = (patch: Partial<ProductEditorial["content"]>) =>
    onChange({ ...editorial, content: { ...content, ...patch } });
  const setFaqs = (faqs: ProductFaqItem[]) => setContent({ faqs });
  const summaryLen = card.summary.trim().length;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= content.faqs.length) return;
    const next = [...content.faqs];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setFaqs(next);
  };

  return (
    <div className="space-y-5">
      <div className="space-y-4 rounded-lg border p-4">
        <p className="font-semibold">Card &amp; display details</p>
        <div className="sm:w-1/2">
          <Label htmlFor="ed-kicker">Kicker (small label above the title)</Label>
          <Input
            id="ed-kicker"
            value={card.kicker}
            onChange={(e) => setCard({ kicker: e.target.value })}
            placeholder="e.g. Zigbee sensors"
          />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="ed-summary">Card summary (1–2 sentences)</Label>
            <span
              className={cn(
                "text-xs",
                summaryLen > 300 ? "text-amber-600" : "text-muted-foreground",
              )}
            >
              {summaryLen} characters
            </span>
          </div>
          <Textarea
            id="ed-summary"
            rows={3}
            value={card.summary}
            onChange={(e) => setCard({ summary: e.target.value })}
            placeholder="Short teaser for cards and search results."
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Same text as the <strong>Lead paragraph</strong> in the Content tab — edit it in either
            place. Keep it under ~300 characters.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ed-heading">Card heading (optional)</Label>
            <Input
              id="ed-heading"
              value={card.heading}
              onChange={(e) => setCard({ heading: e.target.value })}
              placeholder={productTitle || "Shorter name for listing cards"}
            />
          </div>
          <div>
            <Label htmlFor="ed-quote">“Get a quote” button text</Label>
            <Input
              id="ed-quote"
              value={card.quoteButtonText}
              onChange={(e) => setCard({ quoteButtonText: e.target.value })}
              placeholder="Get a quote"
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex items-start gap-3">
            <Switch
              checked={content.showTableOfContents}
              onCheckedChange={(v) => setContent({ showTableOfContents: v })}
            />
            <span>
              <span className="block text-sm font-medium">Show table of contents</span>
              <span className="text-xs text-muted-foreground">
                Builds a clickable outline from the Heading 2s.
              </span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <Switch
              checked={content.showQuoteForm}
              onCheckedChange={(v) => setContent({ showQuoteForm: v })}
            />
            <span>
              <span className="block text-sm font-medium">Show quote form</span>
              <span className="text-xs text-muted-foreground">
                Adds a “Get a quote” form to the product page (always shown when there is no price).
              </span>
            </span>
          </label>
        </div>
      </div>

      <div className="space-y-4 rounded-lg border p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold">Frequently asked questions</p>
            <p className="text-xs text-muted-foreground">
              Shown as an accordion and sent to Google as FAQ structured data.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFaqs([...content.faqs, { question: "", answer: "" }])}
          >
            <Plus className="mr-1 h-4 w-4" /> Add question
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ed-faq-h">Section heading</Label>
            <Input
              id="ed-faq-h"
              value={content.faqHeading}
              onChange={(e) => setContent({ faqHeading: e.target.value })}
              placeholder="Frequently asked questions"
            />
          </div>
          <div>
            <Label htmlFor="ed-faq-i">Short intro (optional)</Label>
            <Input
              id="ed-faq-i"
              value={content.faqIntro}
              onChange={(e) => setContent({ faqIntro: e.target.value })}
            />
          </div>
        </div>
        {content.faqs.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No questions yet. Good FAQs answer real customer questions and can earn extra space in
            search results.
          </p>
        ) : (
          <ol className="space-y-3">
            {content.faqs.map((faq, i) => (
              <li key={i} className="space-y-2 rounded-md border bg-muted/30 p-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-muted-foreground">Q{i + 1}</span>
                  <Input
                    value={faq.question}
                    onChange={(e) =>
                      setFaqs(
                        content.faqs.map((f, j) =>
                          j === i ? { ...f, question: e.target.value } : f,
                        ),
                      )
                    }
                    placeholder="Does it work with Alexa and Google Home?"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Move down"
                    disabled={i === content.faqs.length - 1}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remove question"
                    onClick={() => setFaqs(content.faqs.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
                <Textarea
                  rows={2}
                  value={faq.answer}
                  onChange={(e) =>
                    setFaqs(
                      content.faqs.map((f, j) => (j === i ? { ...f, answer: e.target.value } : f)),
                    )
                  }
                  placeholder="Answer"
                />
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
