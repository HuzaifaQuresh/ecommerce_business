import { parsePcbRef } from "@/lib/pcb-file-ref";

/**
 * Turns a stored PCB quote (plain text written by recordPcbInboxMessage) into tidy sections for
 * the admin page: contact, request, specifications, notes and every attached file.
 * Works for old and new quotes because it only reads the text.
 */

export type PcbQuoteFile = {
  /** "Gerber", "BOM", "CPL", "Attachment" … */
  label: string;
  name: string;
  /** Storage reference for getPcbFileDownloadUrl (pcb-file://… or legacy link). */
  ref: string;
  size?: string;
};

export type PcbQuoteField = { label: string; value: string };

export type PcbQuoteView = {
  phone?: string;
  city?: string;
  service?: string;
  quantity?: string;
  budget?: string;
  specs: PcbQuoteField[];
  notes?: string;
  files: PcbQuoteFile[];
};

const REF_RE = /pcb-file:\/\/[^\s)]+|https:\/\/[^\s)]+/gi;
const EMPTY_VALUE = /^(none|n\/a|-|not specified|ready to provide)$/i;
const HEADER_KEYS: Record<string, keyof PcbQuoteView> = {
  phone: "phone",
  city: "city",
  solution: "service",
  service: "service",
  quantity: "quantity",
  budget: "budget",
};

function cleanRef(raw: string): string | null {
  const cleaned = raw.replace(/[)>,.\]]+$/, "");
  return parsePcbRef(cleaned) ? cleaned : null;
}

function fileNameFromRef(ref: string): string {
  const last = ref.split("?")[0].split("/").pop() ?? "";
  return (
    decodeURIComponent(last)
      .replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-/i, "")
      .replace(/^\d+-/, "") || "file"
  );
}

function fileLabel(key: string): string {
  const k = key.toLowerCase();
  if (k.includes("gerber")) return "Gerber";
  if (k.includes("bom")) return "BOM";
  if (k.includes("cpl")) return "CPL";
  return "File";
}

function addFile(files: PcbQuoteFile[], file: PcbQuoteFile) {
  const existing = files.find((f) => f.ref === file.ref);
  if (existing) {
    if (existing.label === "File" && file.label !== "File") existing.label = file.label;
    if (!existing.size && file.size) existing.size = file.size;
    return;
  }
  files.push(file);
}

export function parsePcbQuoteBody(body: string): PcbQuoteView {
  const view: PcbQuoteView = { specs: [], files: [] };
  const lines = (body || "").replace(/\r/g, "").split("\n");
  const noteLines: string[] = [];
  let inNotes = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (inNotes) noteLines.push("");
      continue;
    }

    // "Attachment: name (12 KB)" followed by "File: pcb-file://…"
    const att = line.match(/^Attachment:\s*(.+?)(?:\s*\(([^)]+)\))?$/i);
    const next = lines[i + 1]?.trim() ?? "";
    const nextRef = next.match(/^File:\s*(\S+)/i);
    if (att && nextRef) {
      const ref = cleanRef(nextRef[1]);
      if (ref) {
        addFile(view.files, { label: "File", name: att[1].trim(), ref, size: att[2]?.trim() });
        i++;
        continue;
      }
    }
    const fileOnly = line.match(/^File:\s*(\S+)$/i);
    if (fileOnly) {
      const ref = cleanRef(fileOnly[1]);
      if (ref) {
        addFile(view.files, { label: "File", name: fileNameFromRef(ref), ref });
        continue;
      }
    }

    const notes = line.match(/^(?:Customer Notes|Notes):\s*(.*)$/i);
    if (notes) {
      inNotes = true;
      if (notes[1].trim()) noteLines.push(notes[1].trim());
      continue;
    }
    if (inNotes) {
      noteLines.push(line);
      continue;
    }

    const kv = line.match(/^-?\s*([A-Za-z][A-Za-z ./&()-]{0,40}?):\s*(.*)$/);
    if (!kv) {
      // Section titles such as "PCB Fabrication & Assembly Order Specs:" are dropped.
      if (!/:$/.test(line)) noteLines.push(line);
      continue;
    }
    const key = kv[1].trim();
    let value = kv[2].trim();

    // Files written inline: "Gerber File: board.zip (pcb-file://…)".
    const refs = value.match(REF_RE) ?? [];
    let hadFile = false;
    for (const raw of refs) {
      const ref = cleanRef(raw);
      if (!ref) continue;
      hadFile = true;
      const name = value.replace(REF_RE, "").replace(/[()]/g, "").trim() || fileNameFromRef(ref);
      addFile(view.files, { label: fileLabel(key), name, ref });
    }
    if (hadFile) continue;
    value = value.replace(/\s+/g, " ");
    if (!value || EMPTY_VALUE.test(value)) continue;

    const headerKey = HEADER_KEYS[key.toLowerCase()];
    if (!line.startsWith("-") && headerKey) {
      (view as Record<string, unknown>)[headerKey] = value;
      continue;
    }
    if (/file|attachment/i.test(key)) continue;
    view.specs.push({ label: key, value });
  }

  const notesText = noteLines.join("\n").trim();
  if (notesText) view.notes = notesText;
  return view;
}

/** Ready-made WhatsApp text for replying to a PCB quote. */
export function pcbQuoteWhatsAppText(name: string, service?: string): string {
  const first = name.trim().split(/\s+/)[0] || "";
  return [
    `Assalam o Alaikum${first ? ` ${first}` : ""},`,
    `This is SmartZone about your ${service || "PCB"} quote request.`,
    "",
  ].join("\n");
}

/** PCB quote progress (stored in meta.survey_stage, shared with site surveys). */
export const PCB_QUOTE_STAGES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "quote_sent", label: "Quote sent" },
  { value: "won", label: "Order confirmed" },
  { value: "lost", label: "Closed / lost" },
] as const;
