import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bold,
  Code,
  Eye,
  Image as ImageIcon,
  Italic,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  PencilLine,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  Undo2,
} from "lucide-react";
import { ProductRichText } from "@/components/product/ProductRichText";
import { MediaPickerDialog } from "@/components/admin/MediaLibrary";
import { contentToPlainText } from "@/lib/product-editorial";
import { cn } from "@/lib/utils";

type BlockStyle = "p" | "h2" | "h3";
const BLOCK_PREFIX: Record<BlockStyle, string> = { p: "", h2: "## ", h3: "### " };

function ToolButton({
  label,
  shortcut,
  onClick,
  active,
  children,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={active}
      // Keep the text selection in the editor while clicking the toolbar.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-md text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800",
        active && "bg-slate-200 dark:bg-slate-700",
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />;

/**
 * Writing box for product content with a word-processor style toolbar. Content is stored as
 * Markdown-lite (rendered safely by ProductRichText — no raw HTML reaches the product page).
 */
export function RichContentEditor({
  id,
  value,
  onChange,
  placeholder,
  imageExtraUrls,
}: {
  id?: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  imageExtraUrls?: string[];
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pickImage, setPickImage] = useState(false);
  const [blockStyle, setBlockStyle] = useState<BlockStyle>("p");
  const savedSel = useRef<[number, number]>([0, 0]);

  const words = contentToPlainText(value).split(/\s+/).filter(Boolean).length;
  const chars = value.length;

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFullscreen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  /** Replace [start, end) with text, keeping the browser's own undo history where possible. */
  const replaceRange = (start: number, end: number, text: string, select?: [number, number]) => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(start, end);
    let ok = false;
    try {
      ok = document.execCommand("insertText", false, text);
    } catch {
      ok = false;
    }
    // Fallback for browsers without insertText (loses native undo for this step only).
    if (!ok) onChange(value.slice(0, start) + text + value.slice(end));
    const [a, b] = select ?? [start + text.length, start + text.length];
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a, b);
    });
  };

  const selection = (): [number, number] => {
    const el = ref.current;
    return el ? [el.selectionStart, el.selectionEnd] : [value.length, value.length];
  };

  /** Wrap the selection in markers (toggle off when already wrapped). */
  const wrap = (before: string, after = before, fallback = "text") => {
    const [s, e] = selection();
    const selected = value.slice(s, e);
    if (
      s >= before.length &&
      value.slice(s - before.length, s) === before &&
      value.slice(e, e + after.length) === after
    ) {
      replaceRange(s - before.length, e + after.length, selected, [
        s - before.length,
        e - before.length,
      ]);
      return;
    }
    const inner = selected || fallback;
    replaceRange(s, e, before + inner + after, [
      s + before.length,
      s + before.length + inner.length,
    ]);
  };

  /** Apply (or remove) a prefix to every line touched by the selection. */
  const prefixLines = (make: (i: number) => string, pattern: RegExp) => {
    const [s, e] = selection();
    const start = value.lastIndexOf("\n", s - 1) + 1;
    let end = value.indexOf("\n", e);
    if (end < 0) end = value.length;
    const lines = value.slice(start, end).split("\n");
    const allHave = lines.every((l) => !l.trim() || pattern.test(l));
    const next = lines
      .map((l, i) => {
        const bare = l.replace(pattern, "");
        if (!l.trim()) return l;
        return allHave ? bare : make(i) + bare;
      })
      .join("\n");
    replaceRange(start, end, next, [start, start + next.length]);
  };

  const setBlock = (style: BlockStyle) => {
    setBlockStyle(style);
    const [s, e] = selection();
    const start = value.lastIndexOf("\n", s - 1) + 1;
    let end = value.indexOf("\n", e);
    if (end < 0) end = value.length;
    const next = value
      .slice(start, end)
      .split("\n")
      .map((l) => (l.trim() ? BLOCK_PREFIX[style] + l.replace(/^#{1,6}\s+/, "") : l))
      .join("\n");
    replaceRange(start, end, next, [start, start + next.length]);
  };

  /** Insert a block on its own lines (blank line before and after). */
  const insertBlock = (block: string) => {
    const [s, e] = selection();
    const before = value.slice(0, s);
    const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const text = `${lead}${block}\n\n`;
    replaceRange(s, e, text);
  };

  const addLink = () => {
    const [s, e] = selection();
    const selected = value.slice(s, e) || "link text";
    const href = window.prompt(
      "Link address — a page on your site like /products?category=Sensors, or a full https:// link",
      "/products",
    );
    if (!href?.trim()) return;
    const clean = href.trim();
    if (!/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(clean)) {
      window.alert("Use a link that starts with /, https://, mailto: or tel:");
      return;
    }
    const text = `[${selected}](${clean})`;
    replaceRange(s, e, text, [s + 1, s + 1 + selected.length]);
  };

  const removeLink = () => {
    const [s, e] = selection();
    // Expand to the whole [text](url) around the cursor when nothing is selected.
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    let lineEnd = value.indexOf("\n", e);
    if (lineEnd < 0) lineEnd = value.length;
    const from = s === e ? lineStart : s;
    const to = s === e ? lineEnd : e;
    const next = value.slice(from, to).replace(/(?<!!)\[([^\]]+)\]\([^)]*\)/g, "$1");
    replaceRange(from, to, next);
  };

  const clearFormatting = () => {
    const [s, e] = selection();
    if (s === e) return;
    const next = value
      .slice(s, e)
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/~~([^~]+)~~/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/(?<![*\w])\*([^*]+)\*(?!\*)/g, "$1")
      .replace(/^(#{1,6}\s+|>\s?|[-*•]\s+|\d+[.)]\s+)/gm, "");
    replaceRange(s, e, next, [s, s + next.length]);
  };

  const history = (cmd: "undo" | "redo") => {
    ref.current?.focus();
    try {
      document.execCommand(cmd);
    } catch {
      /* browser without execCommand history */
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const k = e.key.toLowerCase();
    if (k === "b") {
      e.preventDefault();
      wrap("**");
    } else if (k === "i") {
      e.preventDefault();
      wrap("*");
    } else if (k === "k") {
      e.preventDefault();
      addLink();
    }
  };

  const syncBlockStyle = () => {
    const el = ref.current;
    if (!el) return;
    const start = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
    const line = value.slice(
      start,
      value.indexOf("\n", start) < 0 ? undefined : value.indexOf("\n", start),
    );
    setBlockStyle(/^###\s/.test(line) ? "h3" : /^##?\s/.test(line) ? "h2" : "p");
  };

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border bg-background",
        fullscreen && "fixed inset-3 z-[100] shadow-2xl sm:inset-6",
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5 border-b bg-muted/40 px-2 py-1.5">
        <select
          aria-label="Text style"
          value={blockStyle}
          disabled={preview}
          onChange={(e) => setBlock(e.target.value as BlockStyle)}
          className="mr-1 h-8 rounded-md border bg-background px-2 text-sm"
        >
          <option value="p">Paragraph</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>
        <Divider />
        <fieldset disabled={preview} className="contents">
          <ToolButton label="Bold" shortcut="Ctrl+B" onClick={() => wrap("**")}>
            <Bold className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Italic" shortcut="Ctrl+I" onClick={() => wrap("*")}>
            <Italic className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Strikethrough" onClick={() => wrap("~~")}>
            <Strikethrough className="h-4 w-4" />
          </ToolButton>
          <Divider />
          <ToolButton label="Bullet list" onClick={() => prefixLines(() => "- ", /^[-*•]\s+/)}>
            <List className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Numbered list"
            onClick={() => prefixLines((i) => `${i + 1}. `, /^\d+[.)]\s+/)}
          >
            <ListOrdered className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Quote" onClick={() => prefixLines(() => "> ", /^>\s?/)}>
            <Quote className="h-4 w-4" />
          </ToolButton>
          <Divider />
          <ToolButton label="Add link" shortcut="Ctrl+K" onClick={addLink}>
            <Link2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Remove link" onClick={removeLink}>
            <Link2Off className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Insert image"
            onClick={() => {
              savedSel.current = selection();
              setPickImage(true);
            }}
          >
            <ImageIcon className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Insert table"
            onClick={() =>
              insertBlock(
                "| Feature | Detail |\n| --- | --- |\n| Power | 12 V DC |\n| Range | 20 m |",
              )
            }
          >
            <Table className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Horizontal line" onClick={() => insertBlock("---")}>
            <Minus className="h-4 w-4" />
          </ToolButton>
          <ToolButton
            label="Code"
            onClick={() => {
              const [s, e] = selection();
              if (value.slice(s, e).includes("\n"))
                insertBlock("```\n" + value.slice(s, e) + "\n```");
              else wrap("`", "`", "code");
            }}
          >
            <Code className="h-4 w-4" />
          </ToolButton>
          <Divider />
          <ToolButton label="Clear formatting" onClick={clearFormatting}>
            <RemoveFormatting className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={() => history("undo")}>
            <Undo2 className="h-4 w-4" />
          </ToolButton>
          <ToolButton label="Redo" shortcut="Ctrl+Y" onClick={() => history("redo")}>
            <Redo2 className="h-4 w-4" />
          </ToolButton>
        </fieldset>
        <div className="ml-auto flex items-center gap-0.5">
          <ToolButton
            label={preview ? "Back to writing" : "Preview"}
            active={preview}
            onClick={() => setPreview((p) => !p)}
          >
            {preview ? <PencilLine className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </ToolButton>
          <ToolButton
            label={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={() => setFullscreen((f) => !f)}
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </ToolButton>
        </div>
      </div>

      {preview ? (
        <div
          className={cn(
            "overflow-y-auto px-5 py-4",
            fullscreen ? "flex-1" : "min-h-[320px] max-h-[60vh]",
          )}
        >
          {value.trim() ? (
            <ProductRichText content={value} />
          ) : (
            <p className="text-sm text-muted-foreground">Nothing written yet.</p>
          )}
        </div>
      ) : (
        <textarea
          id={id}
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          onKeyUp={syncBlockStyle}
          onClick={syncBlockStyle}
          placeholder={placeholder}
          spellCheck
          className={cn(
            "w-full resize-y bg-transparent px-4 py-3 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground",
            fullscreen ? "flex-1 resize-none" : "min-h-[320px]",
          )}
        />
      )}

      <div className="border-t bg-muted/30 px-4 py-1.5 text-xs text-muted-foreground">
        {words} words · {chars} characters
      </div>

      <MediaPickerDialog
        open={pickImage}
        onOpenChange={setPickImage}
        title="Insert image"
        extraUrls={imageExtraUrls}
        onPick={(url) => {
          const [s, e] = savedSel.current;
          const alt =
            value
              .slice(s, e)
              .replace(/[[\]\n]/g, " ")
              .trim() || "Product photo";
          requestAnimationFrame(() => {
            ref.current?.setSelectionRange(s, e);
            insertBlock(`![${alt}](${url})`);
          });
        }}
      />
    </div>
  );
}
