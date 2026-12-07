import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ALL_CATEGORY_LABELS, CATEGORY_CATALOG } from "@/lib/categories";
import { cn } from "@/lib/utils";

/**
 * Tick one or more shop categories. The first ticked one is the main category (breadcrumbs,
 * related products); the others make the product show up in those shop lists too.
 */
export function ProductCategoriesPanel({
  main,
  extra,
  onChange,
  customOptions = [],
}: {
  main: string;
  extra: string[];
  onChange: (main: string, extra: string[]) => void;
  /** Categories used on other products that are not in the built-in list. */
  customOptions?: string[];
}) {
  const [added, setAdded] = useState<string[]>([]);
  const [newName, setNewName] = useState("");
  const [filter, setFilter] = useState("");
  const ticked = useMemo(() => new Set([main, ...extra].filter(Boolean)), [main, extra]);

  const custom = useMemo(() => {
    const known = new Set(ALL_CATEGORY_LABELS.map((c) => c.toLowerCase()));
    const out = new Set<string>();
    for (const c of [...customOptions, ...added, main, ...extra]) {
      const v = c?.trim();
      if (v && !known.has(v.toLowerCase())) out.add(v);
    }
    return [...out].sort((a, b) => a.localeCompare(b));
  }, [customOptions, added, main, extra]);

  const toggle = (name: string, on: boolean) => {
    if (on) {
      if (ticked.has(name)) return;
      if (!main) onChange(name, extra);
      else onChange(main, [...extra, name]);
      return;
    }
    if (name === main) {
      if (!extra.length) {
        toast.message("A product needs at least one category.");
        return;
      }
      onChange(extra[0], extra.slice(1));
      return;
    }
    onChange(
      main,
      extra.filter((c) => c !== name),
    );
  };

  const makeMain = (name: string) => {
    if (name === main) return;
    onChange(name, [main, ...extra.filter((c) => c !== name)].filter(Boolean));
  };

  const addNew = () => {
    const name = newName.trim().replace(/\s+/g, " ").slice(0, 60);
    if (!name) return;
    const existing = [...ALL_CATEGORY_LABELS, ...custom].find(
      (c) => c.toLowerCase() === name.toLowerCase(),
    );
    const finalName = existing ?? name;
    if (!existing) setAdded((a) => [...a, finalName]);
    toggle(finalName, true);
    setNewName("");
  };

  const q = filter.trim().toLowerCase();
  const matches = (name: string) => !q || name.toLowerCase().includes(q);

  const row = (name: string, child = false) => {
    const on = ticked.has(name);
    const isMain = name === main;
    return (
      <li key={name} className={cn("group flex items-center gap-2 py-1", child && "pl-6")}>
        <Checkbox
          id={`cat-${name}`}
          checked={on}
          onCheckedChange={(v) => toggle(name, v === true)}
        />
        <label htmlFor={`cat-${name}`} className="min-w-0 flex-1 cursor-pointer truncate text-sm">
          {name}
        </label>
        {isMain ? (
          <span className="shrink-0 rounded-full bg-[#FF7A00]/10 px-2 py-0.5 text-[10px] font-semibold text-[#C25E00]">
            Main
          </span>
        ) : on ? (
          <button
            type="button"
            onClick={() => makeMain(name)}
            className="shrink-0 text-[11px] font-medium text-[#0052B4] opacity-0 hover:underline focus:opacity-100 group-hover:opacity-100"
          >
            Make main
          </button>
        ) : null}
      </li>
    );
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find a category"
          className="h-8 pl-8 text-sm"
        />
      </div>
      <ul className="max-h-72 overflow-y-auto pr-1">
        {CATEGORY_CATALOG.map((dept) => {
          const children = (dept.children ?? []).filter(matches);
          if (!matches(dept.name) && !children.length) return null;
          return (
            <li key={dept.name}>
              <ul>
                {row(dept.name)}
                {children.map((c) => row(c, true))}
              </ul>
            </li>
          );
        })}
        {custom.filter(matches).length ? (
          <li className="mt-2 border-t pt-2">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Your own categories
            </p>
            <ul>{custom.filter(matches).map((c) => row(c))}</ul>
          </li>
        ) : null}
      </ul>
      <div>
        <p className="mb-1 text-sm font-medium">Add new category</p>
        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addNew();
              }
            }}
            placeholder="e.g. CCTV cameras"
            className="h-9"
          />
          <Button type="button" variant="outline" size="sm" className="h-9" onClick={addNew}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Ticking a sub-category (e.g. Smart Plugs) also lists the product in its main group. The
          one marked <strong>Main</strong> is used for breadcrumbs and related products.
        </p>
      </div>
    </div>
  );
}
