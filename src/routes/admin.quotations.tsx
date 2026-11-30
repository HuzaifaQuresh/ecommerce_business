import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchProducts } from "@/api/products";
import {
  deleteQuotation,
  emptyQuote,
  fetchQuotations,
  quoteTotal,
  quoteValidUntil,
  saveQuotation,
  type QuoteDraft,
  type QuoteLine,
} from "@/api/quotations";
import { QuotationPrint, waitForQuotePrintImages } from "@/components/quotations/QuotationPrint";
import { QuoteLineImage } from "@/components/quotations/QuoteLineImage";
import { DashboardPageHeader, SectionCard } from "@/components/site/PageLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { fmtPKR } from "@/lib/format";
import { Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/quotations")({ component: AdminQuotations });

const QUOTE_DRAFT_KEY = "sz-admin-quote-draft";

function lineKey() {
  return crypto.randomUUID();
}

function typedAmount(raw: string): number | "" | null {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (!/^\d+$/.test(trimmed)) return null;
  return Number(trimmed);
}

function readQuoteDraft(): QuoteDraft | null {
  try {
    const raw = sessionStorage.getItem(QUOTE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<QuoteDraft>;
    if (!parsed || typeof parsed.quote_no !== "string" || !parsed.quote_no) return null;
    const base = emptyQuote();
    const lines = Array.isArray(parsed.lines)
      ? parsed.lines
          .filter((line) => line && typeof line.title === "string" && typeof line.key === "string")
          .map((line) => ({
            key: line.key,
            product_id: line.product_id ?? null,
            title: line.title,
            quantity: line.quantity === "" ? "" : Math.max(1, Number(line.quantity) || 1),
            price_pkr: line.price_pkr === "" ? "" : Math.max(0, Number(line.price_pkr) || 0),
            image_url:
              typeof line.image_url === "string" && line.image_url.trim()
                ? line.image_url.trim()
                : null,
          }))
      : [];
    return {
      ...base,
      ...parsed,
      id: parsed.id ?? null,
      created_at: parsed.created_at ?? null,
      customer_name: String(parsed.customer_name ?? ""),
      phone: String(parsed.phone ?? ""),
      email: String(parsed.email ?? ""),
      address: String(parsed.address ?? ""),
      notes: String(parsed.notes ?? ""),
      valid_days: parsed.valid_days === "" ? "" : Math.max(1, Number(parsed.valid_days) || 7),
      discount_pkr: parsed.discount_pkr === "" ? "" : Math.max(0, Number(parsed.discount_pkr) || 0),
      extra_pkr: parsed.extra_pkr === "" ? "" : Math.max(0, Number(parsed.extra_pkr) || 0),
      show_watermark: parsed.show_watermark !== false,
      lines,
    };
  } catch {
    return null;
  }
}

function writeQuoteDraft(draft: QuoteDraft | null) {
  try {
    if (!draft) sessionStorage.removeItem(QUOTE_DRAFT_KEY);
    else sessionStorage.setItem(QUOTE_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* sessionStorage can be blocked */
  }
}

function AdminQuotations() {
  const qc = useQueryClient();
  const quotes = useQuery({
    queryKey: ["admin-quotations"],
    queryFn: fetchQuotations,
    refetchOnWindowFocus: false,
  });
  const catalog = useQuery({
    queryKey: ["quote-catalog"],
    queryFn: () => fetchProducts({ storefrontOnly: false }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const [draft, setDraft] = useState<QuoteDraft | null>(null);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const printAfter = useRef(false);

  useEffect(() => {
    setDraft(readQuoteDraft());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    writeQuoteDraft(draft);
  }, [hydrated, draft]);

  useEffect(() => {
    if (!draft || !printAfter.current) return;
    printAfter.current = false;
    let cancelled = false;
    const id = window.setTimeout(() => {
      void waitForQuotePrintImages().then(() => {
        if (!cancelled) window.print();
      });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [draft]);

  const openPrint = (quote: QuoteDraft) => {
    printAfter.current = true;
    setDraft(quote);
    setSearch("");
  };

  const remove = async (quote: QuoteDraft) => {
    if (!quote.id) return;
    if (!window.confirm(`Delete quotation ${quote.quote_no}?`)) return;
    try {
      await deleteQuotation(quote.id);
      toast.success("Quotation deleted");
      await qc.invalidateQueries({ queryKey: ["admin-quotations"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete");
    }
  };

  if (!hydrated) return null;

  if (!draft) {
    const rows = quotes.data ?? [];
    return (
      <div className="space-y-6 max-w-5xl">
        <DashboardPageHeader
          title="Quotations"
          description="Build a price quote from the catalog or type your own lines. Print uses the shop details from Settings → Sales receipt."
          actions={
            <Button
              className="bg-[#0B192C] hover:bg-[#0F2C59]"
              onClick={() => {
                setDraft(emptyQuote());
                setSearch("");
              }}
            >
              <Plus className="h-4 w-4 mr-1.5" /> New quotation
            </Button>
          }
        />
        <SectionCard title="Saved quotations">
          {quotes.isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No quotations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Quote</th>
                    <th className="py-2 pr-3 font-medium">Customer</th>
                    <th className="py-2 pr-3 font-medium text-right">Total</th>
                    <th className="py-2 pr-3 font-medium">Valid until</th>
                    <th className="py-2 font-medium" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((quote) => (
                    <tr key={quote.id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-mono text-xs">{quote.quote_no}</td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#0B192C]">{quote.customer_name}</div>
                        <div className="text-xs text-muted-foreground">{quote.phone || quote.email}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-semibold">
                        {fmtPKR(quoteTotal(quote))}
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">
                        {quoteValidUntil(quote.created_at, quote.valid_days).toLocaleDateString("en-PK", {
                          dateStyle: "medium",
                        })}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        <Button variant="outline" size="sm" className="mr-2" onClick={() => openPrint(quote)}>
                          <Printer className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="outline" size="sm" className="mr-2" onClick={() => setDraft(quote)}>
                          Open
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => void remove(quote)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  return (
    <QuoteEditor
      draft={draft}
      setDraft={setDraft}
      search={search}
      setSearch={setSearch}
      saving={saving}
      setSaving={setSaving}
      products={catalog.data ?? []}
      onBack={() => {
        setDraft(null);
        setSearch("");
        void qc.invalidateQueries({ queryKey: ["admin-quotations"] });
      }}
      onSaved={async (saved) => {
        setDraft(saved);
        await qc.invalidateQueries({ queryKey: ["admin-quotations"] });
      }}
    />
  );
}

function QuoteEditor({
  draft,
  setDraft,
  search,
  setSearch,
  saving,
  setSaving,
  products,
  onBack,
  onSaved,
}: {
  draft: QuoteDraft;
  setDraft: (next: QuoteDraft) => void;
  search: string;
  setSearch: (value: string) => void;
  saving: boolean;
  setSaving: (value: boolean) => void;
  products: {
    id: string;
    title: string;
    slug: string;
    price_pkr: number;
    image_url?: string | null;
  }[];
  onBack: () => void;
  onSaved: (saved: QuoteDraft) => Promise<void>;
}) {
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length < 2) return [];
    return products
      .filter((product) => product.title.toLowerCase().includes(q) || product.slug.toLowerCase().includes(q))
      .slice(0, 8);
  }, [products, search]);

  const patchLine = (key: string, patch: Partial<QuoteLine>) => {
    setDraft({
      ...draft,
      lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    });
  };

  const addProduct = (product: {
    id: string;
    title: string;
    price_pkr: number;
    image_url?: string | null;
  }) => {
    const existing = draft.lines.find((line) => line.product_id === product.id);
    if (existing) {
      const next = existing.quantity === "" ? 1 : Number(existing.quantity) + 1;
      patchLine(existing.key, { quantity: next });
    } else {
      setDraft({
        ...draft,
        lines: [
          ...draft.lines,
          {
            key: lineKey(),
            product_id: product.id,
            title: product.title,
            quantity: 1,
            price_pkr: Number(product.price_pkr) || 0,
            image_url: product.image_url?.trim() || null,
          },
        ],
      });
    }
    setSearch("");
  };

  const addCustom = () => {
    setDraft({
      ...draft,
      lines: [
        ...draft.lines,
        {
          key: lineKey(),
          product_id: null,
          title: "",
          quantity: 1,
          price_pkr: 0,
          image_url: null,
        },
      ],
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const saved = await saveQuotation(draft);
      await onSaved(saved);
      toast.success("Quotation saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <QuotationPrint quote={draft} />
      <div className="print:hidden space-y-6">
        <DashboardPageHeader
          title={draft.quote_no}
          description="Catalog or custom lines — optional image per line (upload or leave blank for text-only). Quantity × price is the line amount."
          actions={
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <Switch
                  checked={draft.show_watermark !== false}
                  onCheckedChange={(checked) => setDraft({ ...draft, show_watermark: checked })}
                />
                <span>Print watermark</span>
              </label>
              <Button variant="outline" onClick={onBack}>
                Back
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  void waitForQuotePrintImages().then(() => window.print());
                }}
              >
                <Printer className="h-4 w-4 mr-1.5" /> Print
              </Button>
              <Button className="bg-[#0B192C] hover:bg-[#0F2C59]" disabled={saving} onClick={() => void save()}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          }
        />

        <SectionCard title="Customer">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label>Name</Label>
              <Input
                className="mt-1.5"
                value={draft.customer_name}
                onChange={(e) => setDraft({ ...draft, customer_name: e.target.value })}
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                className="mt-1.5"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                className="mt-1.5"
                value={draft.email}
                onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              />
            </div>
            <div>
              <Label>Valid for (days)</Label>
              <Input
                className="mt-1.5"
                inputMode="numeric"
                value={draft.valid_days}
                onChange={(e) => {
                  const next = typedAmount(e.target.value);
                  if (next !== null) setDraft({ ...draft, valid_days: next });
                }}
                onBlur={() => {
                  const days = Number(draft.valid_days);
                  if (draft.valid_days === "" || days < 1) setDraft({ ...draft, valid_days: 7 });
                  else if (days > 365) setDraft({ ...draft, valid_days: 365 });
                }}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Address</Label>
              <Textarea
                className="mt-1.5 min-h-[72px]"
                value={draft.address}
                onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              />
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Lines">
          <div className="relative mb-4">
            <Label>Add from catalog</Label>
            <Input
              className="mt-1.5"
              placeholder="Search model or product name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {matches.length > 0 ? (
              <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border bg-white shadow-md">
                {matches.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
                    onClick={() => addProduct(product)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium text-[#0B192C]">{product.title}</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{product.slug}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{fmtPKR(Number(product.price_pkr))}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <Button type="button" variant="outline" size="sm" onClick={addCustom}>
            <Plus className="h-3.5 w-3.5 mr-1.5" /> Add custom line
          </Button>

          {draft.lines.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">No lines yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-2 font-medium w-[220px]">Image</th>
                    <th className="py-2 pr-2 font-medium">Item</th>
                    <th className="py-2 px-2 font-medium w-24">Qty</th>
                    <th className="py-2 px-2 font-medium w-32">Price</th>
                    <th className="py-2 px-2 font-medium text-right w-28">Amount</th>
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {draft.lines.map((line) => (
                    <tr key={line.key} className="border-b border-slate-100 align-top">
                      <td className="py-2 pr-2">
                        <QuoteLineImage
                          value={line.image_url}
                          onChange={(url) => patchLine(line.key, { image_url: url })}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <Input
                          value={line.title}
                          placeholder="Item name"
                          onChange={(e) => patchLine(line.key, { title: e.target.value })}
                        />
                        {line.product_id ? null : (
                          <p className="mt-1 text-[11px] text-muted-foreground">Custom</p>
                        )}
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          inputMode="numeric"
                          value={line.quantity}
                          onChange={(e) => {
                            const next = typedAmount(e.target.value);
                            if (next !== null) patchLine(line.key, { quantity: next });
                          }}
                          onBlur={() => {
                            if (line.quantity === "" || Number(line.quantity) < 1) {
                              patchLine(line.key, { quantity: 1 });
                            }
                          }}
                        />
                      </td>
                      <td className="py-2 px-2">
                        <Input
                          inputMode="numeric"
                          value={line.price_pkr}
                          onChange={(e) => {
                            const next = typedAmount(e.target.value);
                            if (next !== null) patchLine(line.key, { price_pkr: next });
                          }}
                          onBlur={() => {
                            if (line.price_pkr === "") patchLine(line.key, { price_pkr: 0 });
                          }}
                        />
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums font-semibold">
                        {fmtPKR((Number(line.quantity) || 0) * (Number(line.price_pkr) || 0))}
                      </td>
                      <td className="py-2 pl-2">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setDraft({ ...draft, lines: draft.lines.filter((row) => row.key !== line.key) })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 grid sm:grid-cols-2 gap-4 max-w-xl ml-auto">
            <div>
              <Label>Discount (PKR)</Label>
              <Input
                className="mt-1.5"
                inputMode="numeric"
                value={draft.discount_pkr}
                onChange={(e) => {
                  const next = typedAmount(e.target.value);
                  if (next !== null) setDraft({ ...draft, discount_pkr: next });
                }}
                onBlur={() => {
                  if (draft.discount_pkr === "") setDraft({ ...draft, discount_pkr: 0 });
                }}
              />
            </div>
            <div>
              <Label>Extra charges (PKR)</Label>
              <Input
                className="mt-1.5"
                inputMode="numeric"
                value={draft.extra_pkr}
                onChange={(e) => {
                  const next = typedAmount(e.target.value);
                  if (next !== null) setDraft({ ...draft, extra_pkr: next });
                }}
                onBlur={() => {
                  if (draft.extra_pkr === "") setDraft({ ...draft, extra_pkr: 0 });
                }}
              />
            </div>
          </div>
          <p className="mt-3 text-right text-lg font-black tabular-nums text-[#0B192C]">
            Total {fmtPKR(quoteTotal(draft))}
          </p>
        </SectionCard>

        <SectionCard title="Notes">
          <Textarea
            className="min-h-[88px]"
            placeholder="Delivery, installation, or payment terms"
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </SectionCard>
      </div>
    </div>
  );
}
