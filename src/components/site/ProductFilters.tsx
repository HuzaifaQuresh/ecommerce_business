import type { Dispatch, SetStateAction } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, FilterX, LayoutGrid, SlidersHorizontal } from "lucide-react";
import { AVAILABILITY_LABEL } from "@/lib/format";
import { STORE_NAV, getStoreNavGroup, storeNavLabel } from "@/lib/categories";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type ProductFilterState = {
  price: [number, number];
  avail: string;
  manufacturers: string[];
};

type ProductFiltersProps = {
  category?: string;
  q?: string;
  filters: ProductFilterState;
  setPrice: (v: [number, number]) => void;
  setAvail: (v: string) => void;
  setManufacturers: Dispatch<SetStateAction<string[]>>;
  allManufacturers: string[];
  onReset: () => void;
  onCategorySelect?: () => void;
  /** Mobile sheet open state */
  sheetOpen?: boolean;
  onSheetOpenChange?: (open: boolean) => void;
  className?: string;
};

function countActiveFilters({ price, avail, manufacturers }: ProductFilterState) {
  let n = 0;
  if (price[0] > 0 || price[1] < 1_500_000) n++;
  if (avail !== "all") n++;
  if (manufacturers.length) n += manufacturers.length;
  return n;
}

function chipCls(active: boolean) {
  return cn(
    "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition",
    active
      ? "border-[#0052B4] bg-[#0052B4] text-white"
      : "border-slate-200 bg-white text-slate-700 hover:border-[#0052B4]/40",
  );
}

/** Mobile: group chips, then sub-category chips of the chosen group. */
export function ProductCategoryChips({
  category,
  q,
  className,
}: {
  category?: string;
  q?: string;
  className?: string;
}) {
  const navigate = useNavigate();
  const setCategory = (c?: string) =>
    navigate({ to: "/products", search: { ...(q ? { q } : {}), category: c, sort: undefined } });
  const groupName = getStoreNavGroup(category);
  const group = STORE_NAV.find((g) => g.name === groupName);

  return (
    <div className={cn("lg:hidden -mx-4 space-y-2 px-4", className)}>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button type="button" onClick={() => setCategory(undefined)} className={chipCls(!category)}>
          All
        </button>
        {STORE_NAV.map((g) => (
          <button
            key={g.name}
            type="button"
            onClick={() => setCategory(g.name)}
            className={chipCls(groupName === g.name)}
          >
            {g.name}
          </button>
        ))}
      </div>
      {group ? (
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {group.children.map((child) => (
            <button
              key={child}
              type="button"
              onClick={() => setCategory(child)}
              className={cn(
                "shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition",
                category === child
                  ? "bg-[#F0F7FF] text-[#0052B4] ring-1 ring-[#0052B4]/30"
                  : "bg-slate-100 text-slate-600",
              )}
            >
              {storeNavLabel(child)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Sidebar category list: groups open to show their sub-categories. */
function ShopCategoryList({
  category,
  q,
  onSelect,
}: {
  category?: string;
  q?: string;
  onSelect?: () => void;
}) {
  const navigate = useNavigate();
  const setCategory = (c?: string) => {
    navigate({ to: "/products", search: { ...(q ? { q } : {}), category: c, sort: undefined } });
    onSelect?.();
  };
  const activeGroup = getStoreNavGroup(category);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <h3 className="mb-2 flex items-center gap-2 px-2 text-sm font-bold text-[#0B192C]">
        <LayoutGrid className="h-4 w-4 text-[#0052B4]" /> Categories
      </h3>
      <button
        type="button"
        onClick={() => setCategory(undefined)}
        className={cn(
          "w-full rounded-lg px-2.5 py-2 text-left text-sm font-medium transition",
          !category ? "bg-[#F0F7FF] text-[#0052B4]" : "text-slate-700 hover:bg-slate-50",
        )}
      >
        All products
      </button>
      {STORE_NAV.map((g) => {
        const open = activeGroup === g.name;
        return (
          <div key={g.name}>
            <button
              type="button"
              onClick={() => setCategory(g.name)}
              className={cn(
                "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-medium transition",
                category === g.name
                  ? "bg-[#F0F7FF] text-[#0052B4]"
                  : open
                    ? "text-[#0052B4]"
                    : "text-slate-700 hover:bg-slate-50",
              )}
            >
              {g.name}
              <ChevronRight
                className={cn("h-4 w-4 text-slate-400 transition-transform", open && "rotate-90")}
              />
            </button>
            {open ? (
              <ul className="mb-1 ml-3 border-l border-slate-200 pl-2">
                {g.children.map((child) => (
                  <li key={child}>
                    <button
                      type="button"
                      onClick={() => setCategory(child)}
                      className={cn(
                        "w-full rounded-md px-2.5 py-1.5 text-left text-[13px] transition",
                        category === child
                          ? "bg-[#F0F7FF] font-semibold text-[#0052B4]"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#0052B4]",
                      )}
                    >
                      {storeNavLabel(child)}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export function ProductFiltersPanel({
  category,
  q,
  filters,
  setPrice,
  setAvail,
  setManufacturers,
  allManufacturers,
  onReset,
  className,
  onCategorySelect,
}: Omit<ProductFiltersProps, "sheetOpen" | "onSheetOpenChange">) {
  const { price, avail, manufacturers } = filters;

  return (
    <div className={cn("space-y-4", className)}>
      <ShopCategoryList category={category} q={q} onSelect={onCategorySelect} />
      <div className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-3">Price Range (PKR)</h3>
        <Slider
          value={price}
          onValueChange={(v) => setPrice([v[0], v[1]] as [number, number])}
          min={0}
          max={1500000}
          step={500}
        />
        <div className="mt-3 flex justify-between text-xs text-muted-foreground tabular-nums">
          <span>{price[0].toLocaleString()}</span>
          <span>{price[1].toLocaleString()}+</span>
        </div>
      </div>

      <div className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-3">Availability</h3>
        <RadioGroup
          value={avail}
          onValueChange={setAvail}
          className="grid grid-cols-2 gap-2 sm:grid-cols-1"
        >
          {[["all", "All"], ...Object.entries(AVAILABILITY_LABEL)].map(([v, l]) => (
            <div key={v} className="flex items-center gap-2">
              <RadioGroupItem value={v} id={`panel-av-${v}`} />
              <Label htmlFor={`panel-av-${v}`} className="text-sm font-normal cursor-pointer">
                {l}
              </Label>
            </div>
          ))}
        </RadioGroup>
      </div>

      {allManufacturers.length > 0 && (
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold mb-3">Manufacturer</h3>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {allManufacturers.map((m) => (
              <div key={m} className="flex items-center gap-2">
                <Checkbox
                  id={`panel-mf-${m}`}
                  checked={manufacturers.includes(m)}
                  onCheckedChange={(v) =>
                    setManufacturers((prev) => (v ? [...prev, m] : prev.filter((x) => x !== m)))
                  }
                />
                <Label
                  htmlFor={`panel-mf-${m}`}
                  className="text-sm font-normal cursor-pointer truncate"
                >
                  {m}
                </Label>
              </div>
            ))}
          </div>
        </div>
      )}

      <Button variant="outline" className="w-full" onClick={onReset}>
        <FilterX className="h-4 w-4 mr-1" /> Reset Filters
      </Button>
    </div>
  );
}

export function ProductFiltersMobileSheet({
  category,
  q,
  filters,
  setPrice,
  setAvail,
  setManufacturers,
  allManufacturers,
  onReset,
  open,
  onOpenChange,
}: ProductFiltersProps & { open: boolean; onOpenChange: (open: boolean) => void }) {
  const active = countActiveFilters(filters);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="lg:hidden shrink-0 gap-1.5">
          <SlidersHorizontal className="h-4 w-4" />
          <span>Filters</span>
          {active > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
              {active}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-full max-w-sm flex flex-col gap-0 p-0">
        <SheetHeader className="border-b px-4 py-4 text-left">
          <SheetTitle>Filters</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <ProductFiltersPanel
            category={category}
            q={q}
            filters={filters}
            setPrice={setPrice}
            setAvail={setAvail}
            setManufacturers={setManufacturers}
            allManufacturers={allManufacturers}
            onReset={() => {
              onReset();
              onOpenChange(false);
            }}
            onCategorySelect={() => onOpenChange(false)}
          />
        </div>
        <div className="border-t p-4">
          <Button className="w-full" onClick={() => onOpenChange(false)}>
            Show results
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
