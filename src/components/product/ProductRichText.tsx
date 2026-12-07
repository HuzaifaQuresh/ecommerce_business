import { Fragment, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  isInternalHref,
  isSafeHref,
  parseProductContent,
  type ContentBlock,
} from "@/lib/product-editorial";
import { cn } from "@/lib/utils";

const INLINE_RE =
  /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|~~([^~]+)~~|`([^`]+)`|(?<![*\w])\*([^*\s][^*]*?)\*(?!\*)|(?<!\w)_([^_\s][^_]*?)_(?!\w)/g;

/**
 * Inline Markdown-lite: [links](/path), **bold**, *italic*, ~~strike~~ and `code`.
 * Everything else stays plain text (no HTML injection).
 */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const match of text.matchAll(INLINE_RE)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const key = `${keyPrefix}-${i++}`;
    if (match[3]) {
      out.push(
        <strong key={key} className="font-semibold text-foreground">
          {match[3]}
        </strong>,
      );
    } else if (match[4]) {
      out.push(<s key={key}>{match[4]}</s>);
    } else if (match[5]) {
      out.push(
        <code
          key={key}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.9em] text-foreground"
        >
          {match[5]}
        </code>,
      );
    } else if (match[6] || match[7]) {
      out.push(<em key={key}>{match[6] || match[7]}</em>);
    } else {
      const [label, href] = [match[1], match[2]];
      if (!isSafeHref(href)) {
        out.push(label);
      } else if (href.startsWith("/") && !href.startsWith("//")) {
        out.push(
          <Link
            key={key}
            to={href}
            className="text-primary font-medium underline underline-offset-2"
          >
            {label}
          </Link>,
        );
      } else {
        const internal = isInternalHref(href);
        out.push(
          <a
            key={key}
            href={href}
            className="text-primary font-medium underline underline-offset-2"
            {...(internal ? {} : { target: "_blank", rel: "noopener noreferrer" })}
          >
            {label}
          </a>,
        );
      }
    }
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Block({ block, index }: { block: ContentBlock; index: number }) {
  const key = `b${index}`;
  switch (block.type) {
    case "h2":
      return (
        <h2 id={block.id} className="scroll-mt-24 text-xl font-bold text-foreground mt-8 mb-3">
          {renderInline(block.text, key)}
        </h2>
      );
    case "h3":
      return (
        <h3 id={block.id} className="scroll-mt-24 text-lg font-semibold text-foreground mt-6 mb-2">
          {renderInline(block.text, key)}
        </h3>
      );
    case "ul":
    case "ol": {
      const List = block.type;
      return (
        <List
          className={cn(
            "my-3 space-y-1.5 pl-5",
            block.type === "ul" ? "list-disc" : "list-decimal",
          )}
        >
          {block.items.map((item, j) => (
            <li key={j}>{renderInline(item, `${key}-${j}`)}</li>
          ))}
        </List>
      );
    }
    case "img":
      return isSafeHref(block.src) ? (
        <figure className="my-5">
          <img
            src={block.src}
            alt={block.alt}
            loading="lazy"
            decoding="async"
            className="mx-auto max-h-[420px] w-auto rounded-lg border bg-white object-contain"
          />
          {block.alt ? (
            <figcaption className="mt-2 text-center text-xs text-muted-foreground">
              {block.alt}
            </figcaption>
          ) : null}
        </figure>
      ) : null;
    case "quote":
      return (
        <blockquote className="my-4 border-l-4 border-primary/40 bg-muted/40 py-2 pl-4 pr-3 italic text-foreground/80">
          {renderInline(block.text, key)}
        </blockquote>
      );
    case "code":
      return (
        <pre className="my-4 overflow-x-auto rounded-lg border bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-100">
          {block.text}
        </pre>
      );
    case "hr":
      return <hr className="my-6 border-border" />;
    case "table":
      return (
        <div className="my-4 overflow-x-auto rounded-lg border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60 text-foreground">
              <tr>
                {block.head.map((cell, j) => (
                  <th key={j} className="px-3 py-2 font-semibold">
                    {renderInline(cell, `${key}-h${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-t">
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2 align-top">
                      {renderInline(cell, `${key}-${r}-${j}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p className="my-3 leading-relaxed">{renderInline(block.text, key)}</p>;
  }
}

export function ProductRichText({
  content,
  showTableOfContents = false,
  className,
}: {
  content: string;
  showTableOfContents?: boolean;
  className?: string;
}) {
  const blocks = parseProductContent(content);
  const toc = blocks.filter(
    (b): b is Extract<ContentBlock, { type: "h2" | "h3" }> => b.type === "h2",
  );

  return (
    <div className={cn("text-[15px] text-muted-foreground", className)}>
      {showTableOfContents && toc.length >= 2 ? (
        <nav aria-label="Table of contents" className="mb-6 rounded-lg border bg-muted/40 p-4">
          <p className="mb-2 text-sm font-semibold text-foreground">On this page</p>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            {toc.map((h) => (
              <li key={h.id}>
                <a href={`#${h.id}`} className="text-primary hover:underline">
                  {h.text}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {blocks.map((block, i) => (
        <Fragment key={i}>
          <Block block={block} index={i} />
        </Fragment>
      ))}
    </div>
  );
}
