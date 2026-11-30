import { useCallback, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  ChevronDown,
  CircuitBoard,
  Cpu,
  Factory,
  Home,
  LayoutGrid,
  Wifi,
} from "lucide-react";
import {
  STORE_NAV,
  STORE_NAV_IMAGES,
  STORE_NAV_LINKS,
  getStoreNavGroup,
  storeNavLabel,
  type StoreNavGroup,
} from "@/lib/categories";
import { cn } from "@/lib/utils";
import { optimizeProductImageUrl } from "@/lib/product-image";

const CLOSE_MS = 120;

const GROUP_ICON: Record<string, typeof Home> = {
  "Smart Home": Home,
  "Cameras & Doorbells": Camera,
  Electronics: Cpu,
  "Industrial & Tools": Factory,
};

const LINK_ICON: Record<string, typeof Home> = {
  "/pcb": CircuitBoard,
  "/iot-solutions": Wifi,
};

/** Hover dropdown rendered in a portal so it is never clipped by the scrolling bar. */
function useHoverPanel(align: "left" | "right" = "left") {
  const triggerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, top: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    const el = triggerRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      setPos({ x: align === "left" ? r.left : window.innerWidth - r.right, top: r.bottom });
    }
    setOpen(true);
  }, [align]);
  const hide = useCallback(() => {
    timer.current = setTimeout(() => setOpen(false), CLOSE_MS);
  }, []);
  const keep = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  const panel = (children: ReactNode) =>
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            className="fixed z-[100] pt-1.5"
            style={align === "left" ? { left: pos.x, top: pos.top } : { right: pos.x, top: pos.top }}
            onMouseEnter={keep}
            onMouseLeave={hide}
          >
            <div className="animate-in fade-in-0 slide-in-from-top-1 duration-150 rounded-xl border border-slate-200 bg-white shadow-[0_18px_40px_-12px_rgba(11,25,44,0.28)]">
              {children}
            </div>
          </div>,
          document.body,
        )
      : null;

  return { triggerRef, open, show, hide, close, panel };
}

function GroupDropdown({ group, active }: { group: StoreNavGroup; active: boolean }) {
  const { triggerRef, open, show, hide, close, panel } = useHoverPanel();
  const Icon = GROUP_ICON[group.name] ?? LayoutGrid;
  const wide = group.children.length > 6;

  return (
    <>
      <div ref={triggerRef} className="relative shrink-0" onMouseEnter={show} onMouseLeave={hide}>
        <Link
          to="/products"
          search={{ category: group.name } as never}
          onClick={close}
          className={cn(
            "relative inline-flex h-11 items-center gap-1.5 px-3 text-[13px] font-semibold whitespace-nowrap transition",
            open || active ? "text-[#0052B4]" : "text-slate-700 hover:text-[#0052B4]",
          )}
        >
          {group.name}
          <ChevronDown
            className={cn("h-3.5 w-3.5 opacity-60 transition-transform", open && "rotate-180")}
          />
          <span
            className={cn(
              "absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-[#0052B4] transition-opacity",
              open || active ? "opacity-100" : "opacity-0",
            )}
          />
        </Link>
      </div>
      {panel(
        <div className={cn("p-2", wide ? "w-[480px]" : "w-[280px]")}>
          <div className="flex items-center gap-2.5 border-b border-slate-100 px-3 pb-2.5 pt-1.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0F7FF] text-[#0052B4]">
              <Icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#0B192C]">{group.name}</p>
              <p className="text-[11px] text-slate-500">{group.blurb}</p>
            </div>
          </div>
          <ul className={cn("grid gap-0.5 py-1.5", wide ? "grid-cols-2" : "grid-cols-1")}>
            {group.children.map((child) => (
              <li key={child}>
                <Link
                  to="/products"
                  search={{ category: child } as never}
                  onClick={close}
                  className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-slate-600 transition hover:bg-[#F0F7FF] hover:text-[#0052B4]"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white ring-1 ring-slate-100">
                    {STORE_NAV_IMAGES[child] ? (
                      <img
                        src={optimizeProductImageUrl(STORE_NAV_IMAGES[child], "card")}
                        alt=""
                        loading="lazy"
                        className="h-7 w-7 object-contain"
                      />
                    ) : (
                      <LayoutGrid className="h-4 w-4 text-slate-300" />
                    )}
                  </span>
                  {storeNavLabel(child)}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            to="/products"
            search={{ category: group.name } as never}
            onClick={close}
            className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0052B4] hover:bg-[#F0F7FF]"
          >
            Shop all {group.name}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>,
      )}
    </>
  );
}

function CategoryTile({ value, onPick }: { value: string; onPick: () => void }) {
  const img = STORE_NAV_IMAGES[value];
  return (
    <Link
      to="/products"
      search={{ category: value } as never}
      onClick={onPick}
      className="group/t flex flex-col items-center gap-2 rounded-xl border border-transparent p-2.5 text-center transition hover:border-slate-200 hover:bg-white hover:shadow-sm"
    >
      <span className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-xl bg-white ring-1 ring-slate-100">
        {img ? (
          <img
            src={optimizeProductImageUrl(img, "card")}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-[60px] w-[60px] object-contain transition duration-300 group-hover/t:scale-110"
          />
        ) : (
          <LayoutGrid className="h-6 w-6 text-slate-300" />
        )}
      </span>
      <span className="text-[12.5px] font-medium leading-tight text-slate-700 group-hover/t:text-[#0052B4]">
        {storeNavLabel(value)}
      </span>
    </Link>
  );
}

function AllCategoriesMenu() {
  const { triggerRef, open, show, hide, close, panel } = useHoverPanel();
  const [activeName, setActiveName] = useState(STORE_NAV[0]?.name ?? "");
  const active = STORE_NAV.find((g) => g.name === activeName) ?? STORE_NAV[0];

  return (
    <>
      <div ref={triggerRef} className="relative shrink-0 py-1.5" onMouseEnter={show} onMouseLeave={hide}>
        <Link
          to="/products"
          search={{}}
          onClick={close}
          className={cn(
            "inline-flex h-8 items-center gap-2 rounded-lg px-3.5 text-[13px] font-bold text-white shadow-sm transition",
            open ? "bg-[#004192]" : "bg-[#0052B4] hover:bg-[#004192]",
          )}
        >
          <LayoutGrid className="h-4 w-4" />
          All Categories
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        </Link>
      </div>
      {panel(
        <div className="flex w-[min(940px,calc(100vw-32px))] overflow-hidden rounded-xl">
          {/* Left: groups */}
          <div className="w-[250px] shrink-0 border-r border-slate-100 bg-white p-2">
            {STORE_NAV.map((group) => {
              const Icon = GROUP_ICON[group.name] ?? LayoutGrid;
              const on = group.name === active?.name;
              return (
                <Link
                  key={group.name}
                  to="/products"
                  search={{ category: group.name } as never}
                  onClick={close}
                  onMouseEnter={() => setActiveName(group.name)}
                  onFocus={() => setActiveName(group.name)}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 transition",
                    on ? "bg-[#F0F7FF] text-[#0052B4]" : "text-slate-700 hover:bg-slate-50",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      on ? "bg-[#0052B4] text-white" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold">{group.name}</span>
                    <span className="block truncate text-[11px] text-slate-500">{group.blurb}</span>
                  </span>
                  <ChevronDown className={cn("h-3.5 w-3.5 -rotate-90", on ? "opacity-80" : "opacity-30")} />
                </Link>
              );
            })}
            <div className="mx-3 my-2 h-px bg-slate-100" />
            {STORE_NAV_LINKS.map((l) => {
              const Icon = LINK_ICON[l.to] ?? LayoutGrid;
              return (
                <Link
                  key={l.to}
                  to={l.to}
                  onClick={close}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-slate-700 transition hover:bg-orange-50 hover:text-[#FF7A00]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF7A00]/10 text-[#FF7A00]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[13.5px] font-semibold">{l.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right: sub-categories of the hovered group */}
          {active ? (
            <div className="flex min-h-[380px] flex-1 flex-col bg-slate-50/70 p-5">
              <div className="mb-3 flex items-end justify-between gap-4">
                <div>
                  <p className="text-base font-bold text-[#0B192C]">{active.name}</p>
                  <p className="text-xs text-slate-500">{active.blurb}</p>
                </div>
                <Link
                  to="/products"
                  search={{ category: active.name } as never}
                  onClick={close}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#0052B4] hover:underline"
                >
                  Shop all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {active.children.map((child) => (
                  <CategoryTile key={child} value={child} onPick={close} />
                ))}
              </div>
            </div>
          ) : null}
        </div>,
      )}
    </>
  );
}

export function CategoryNavBar() {
  const search = useRouterState({ select: (s) => s.location.search as { category?: string } });
  const path = useRouterState({ select: (s) => s.location.pathname });
  const activeGroup = path.startsWith("/products") ? getStoreNavGroup(search?.category) : undefined;

  return (
    <div className="hidden md:block border-t border-slate-100 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <nav aria-label="Shop categories" className="flex h-11 items-center gap-1 overflow-x-auto scrollbar-none">
          <AllCategoriesMenu />
          <span className="mx-1.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden />
          {STORE_NAV.map((group) => (
            <GroupDropdown key={group.name} group={group} active={activeGroup === group.name} />
          ))}
          <span className="mx-1.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden />
          {STORE_NAV_LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className={cn(
                "inline-flex h-11 shrink-0 items-center px-3 text-[13px] font-semibold whitespace-nowrap transition",
                path.startsWith(l.to) ? "text-[#FF7A00]" : "text-slate-700 hover:text-[#FF7A00]",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
