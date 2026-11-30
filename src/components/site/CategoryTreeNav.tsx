import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { STORE_NAV, STORE_NAV_LINKS, getStoreNavGroup, storeNavLabel } from "@/lib/categories";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/** Shop categories as collapsible groups (mobile menu). Only categories with products. */
export function CategoryTreeNav({
  category,
  q,
  className,
  onSelect,
}: {
  category?: string;
  q?: string;
  className?: string;
  onSelect?: () => void;
}) {
  const navigate = useNavigate();
  const setCategory = (c?: string) => {
    navigate({ to: "/products", search: { ...(q ? { q } : {}), category: c, sort: undefined } });
    onSelect?.();
  };
  const openGroup = getStoreNavGroup(category);

  return (
    <div className={cn("space-y-0.5 text-sm", className)}>

      {STORE_NAV.map((group) => {
        const groupActive = openGroup === group.name;
        return (
          <Collapsible key={group.name} defaultOpen={groupActive}>
            <CollapsibleTrigger
              className={cn(
                "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left font-semibold hover:bg-slate-50",
                groupActive ? "text-[#0052B4]" : "text-slate-800",
              )}
            >
              <span className="truncate">{group.name}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 [[data-state=open]_&]:rotate-90" />
            </CollapsibleTrigger>
            <CollapsibleContent className="ml-3 space-y-0.5 border-l border-slate-200 pb-1 pl-2">
              <button
                type="button"
                onClick={() => setCategory(group.name)}
                className={cn(
                  "block w-full rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-[#0052B4] hover:bg-[#F0F7FF]",
                  category === group.name && "bg-[#F0F7FF]",
                )}
              >
                Shop all {group.name}
              </button>
              {group.children.map((child) => (
                <button
                  key={child}
                  type="button"
                  onClick={() => setCategory(child)}
                  className={cn(
                    "block w-full truncate rounded-md px-2.5 py-2 text-left text-[13px] text-slate-600 hover:bg-slate-50",
                    category === child && "bg-[#F0F7FF] font-medium text-[#0052B4]",
                  )}
                >
                  {storeNavLabel(child)}
                </button>
              ))}
            </CollapsibleContent>
          </Collapsible>
        );
      })}

      {STORE_NAV_LINKS.map((l) => (
        <Link
          key={l.to}
          to={l.to}
          onClick={() => onSelect?.()}
          className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 font-semibold text-slate-800 hover:bg-slate-50"
        >
          {l.label}
          <ChevronRight className="h-4 w-4 text-slate-300" />
        </Link>
      ))}
    </div>
  );
}
