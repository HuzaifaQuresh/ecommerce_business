import { supabase } from "@/integrations/supabase/client";

/** Empty string is allowed while the user is still typing. */
export type QuoteAmount = number | "";

export type QuoteLine = {
  key: string;
  product_id: string | null;
  title: string;
  quantity: QuoteAmount;
  price_pkr: QuoteAmount;
  /** Optional — leave null/empty to print text-only lines. */
  image_url: string | null;
};

export type QuoteDraft = {
  id: string | null;
  quote_no: string;
  customer_name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  valid_days: QuoteAmount;
  discount_pkr: QuoteAmount;
  extra_pkr: QuoteAmount;
  /** Print background watermark (logo + brand). */
  show_watermark: boolean;
  created_at: string | null;
  lines: QuoteLine[];
};

type QuoteRow = {
  id: string;
  quote_no: string;
  customer_name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  valid_days: number;
  discount_pkr: number;
  extra_pkr: number;
  show_watermark?: boolean | null;
  created_at: string;
};

type ItemRow = {
  id: string;
  quotation_id: string;
  product_id: string | null;
  title: string;
  quantity: number;
  price_pkr: number;
  sort_order: number;
  image_url: string | null;
};

export function newQuoteNo() {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `Q-${stamp}-${suffix}`;
}

export function emptyQuote(): QuoteDraft {
  return {
    id: null,
    quote_no: newQuoteNo(),
    customer_name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
    valid_days: 7,
    discount_pkr: 0,
    extra_pkr: 0,
    show_watermark: true,
    created_at: null,
    lines: [],
  };
}

export function quoteAmount(value: QuoteAmount) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function quoteSubtotal(lines: QuoteLine[]) {
  return lines.reduce((sum, line) => sum + quoteAmount(line.quantity) * quoteAmount(line.price_pkr), 0);
}

export function quoteTotal(draft: Pick<QuoteDraft, "lines" | "discount_pkr" | "extra_pkr">) {
  return Math.max(0, quoteSubtotal(draft.lines) - quoteAmount(draft.discount_pkr) + quoteAmount(draft.extra_pkr));
}

export function quoteValidUntil(createdAt: string | null, validDays: QuoteAmount) {
  const base = createdAt ? new Date(createdAt) : new Date();
  const next = new Date(base);
  next.setDate(next.getDate() + Math.max(1, quoteAmount(validDays) || 1));
  return next;
}

function toDraft(row: QuoteRow, items: ItemRow[]): QuoteDraft {
  return {
    id: row.id,
    quote_no: row.quote_no,
    customer_name: row.customer_name,
    phone: row.phone ?? "",
    email: row.email ?? "",
    address: row.address ?? "",
    notes: row.notes ?? "",
    valid_days: Number(row.valid_days) || 7,
    discount_pkr: Number(row.discount_pkr) || 0,
    extra_pkr: Number(row.extra_pkr) || 0,
    show_watermark: row.show_watermark !== false,
    created_at: row.created_at,
    lines: items
      .filter((item) => item.quotation_id === row.id)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((item) => ({
        key: item.id,
        product_id: item.product_id,
        title: item.title,
        quantity: Number(item.quantity) || 1,
        price_pkr: Number(item.price_pkr) || 0,
        image_url: item.image_url?.trim() || null,
      })),
  };
}

export async function fetchQuotations(): Promise<QuoteDraft[]> {
  const { data: rows, error } = await supabase
    .from("quotations")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  const { data: items, error: itemError } = await supabase
    .from("quotation_items")
    .select("*")
    .order("sort_order", { ascending: true });
  if (itemError) throw itemError;
  return ((rows ?? []) as QuoteRow[]).map((row) => toDraft(row, (items ?? []) as ItemRow[]));
}

export async function saveQuotation(draft: QuoteDraft): Promise<QuoteDraft> {
  const name = draft.customer_name.trim();
  if (!name) throw new Error("Customer name is required");
  const lines = draft.lines
    .map((line) => ({
      ...line,
      title: line.title.trim(),
      quantity: Math.max(1, Math.round(quoteAmount(line.quantity) || 1)),
      price_pkr: Math.max(0, quoteAmount(line.price_pkr)),
      image_url: line.image_url?.trim() || null,
    }))
    .filter((line) => line.title);
  if (!lines.length) throw new Error("Add at least one line");

  const header = {
    quote_no: draft.quote_no,
    customer_name: name,
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    address: draft.address.trim(),
    notes: draft.notes.trim(),
    valid_days: Math.min(365, Math.max(1, Math.round(quoteAmount(draft.valid_days) || 7))),
    discount_pkr: Math.max(0, quoteAmount(draft.discount_pkr)),
    extra_pkr: Math.max(0, quoteAmount(draft.extra_pkr)),
    show_watermark: draft.show_watermark !== false,
    updated_at: new Date().toISOString(),
  };

  let id = draft.id;
  if (id) {
    const { error } = await supabase.from("quotations").update(header).eq("id", id);
    if (error) throw error;
    const { error: clearError } = await supabase.from("quotation_items").delete().eq("quotation_id", id);
    if (clearError) throw clearError;
  } else {
    const { data, error } = await supabase
      .from("quotations")
      .insert(header)
      .select("id, created_at")
      .single();
    if (error) throw error;
    id = data.id;
    draft = { ...draft, id, created_at: data.created_at };
  }

  const { error: itemError } = await supabase.from("quotation_items").insert(
    lines.map((line, index) => ({
      quotation_id: id!,
      product_id: line.product_id,
      title: line.title,
      quantity: line.quantity,
      price_pkr: line.price_pkr,
      sort_order: index,
      image_url: line.image_url?.trim() || null,
    })),
  );
  if (itemError) throw itemError;

  return {
    ...draft,
    ...header,
    id,
    lines,
  };
}

export async function deleteQuotation(id: string) {
  const { error } = await supabase.from("quotations").delete().eq("id", id);
  if (error) throw error;
}
