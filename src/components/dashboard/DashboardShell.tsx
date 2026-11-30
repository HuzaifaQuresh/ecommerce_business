import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, LogOut, Menu, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { DashboardUserPanel } from "@/components/dashboard/DashboardUserPanel";
import { DASHBOARD_THEME, type DashboardVariant } from "@/lib/dashboard-theme";
import type { AppRole } from "@/types/commerce";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { SmartZoneLogo } from "@/components/site/SmartZoneLogo";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  group?: string;
  badge?: number;
  /** One-line plain description shown in the page location bar and as a tooltip. */
  hint?: string;
};

function isActive(n: NavItem, path: string) {
  return n.exact ? path === n.to : path === n.to || path.startsWith(`${n.to}/`);
}

function NavBadge({ count }: { count?: number }) {
  if (!count || count < 1) return null;
  const label = count > 99 ? "99+" : String(count);
  return (
    <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white">
      {label}
    </span>
  );
}

function NavLinks({
  nav,
  path,
  onNavigate,
  vertical,
  activeNavClass,
}: {
  nav: NavItem[];
  path: string;
  onNavigate?: () => void;
  vertical?: boolean;
  activeNavClass: string;
}) {
  const groups = [...new Set(nav.map((n) => n.group ?? "Menu"))];

  if (!vertical) {
    return (
      <nav className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
        {nav.map((n) => {
          const active = isActive(n, path);
          return (
            <Link
              key={n.to}
              to={n.to}
              title={n.hint}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-2 px-3 py-2.5 rounded-md text-sm font-medium transition-colors min-h-[44px] whitespace-nowrap shrink-0",
                active ? activeNavClass : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <n.icon className="h-4 w-4 shrink-0" />
              {n.label}
              <NavBadge count={n.badge} />
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group}>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-3 mb-1.5">
            {group}
          </p>
          <div className="flex flex-col gap-0.5">
            {nav
              .filter((n) => (n.group ?? "Menu") === group)
              .map((n) => {
                const active = isActive(n, path);
                return (
                  <Link
                    key={n.to}
                    to={n.to}
                    title={n.hint}
                    onClick={onNavigate}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all min-h-[44px]",
                      active
                        ? activeNavClass
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <n.icon className="h-4 w-4 shrink-0 opacity-90" />
                    {n.label}
                    <NavBadge count={n.badge} />
                  </Link>
                );
              })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export function DashboardShell({
  title,
  subtitle,
  variant = "admin",
  nav,
  backTo = "/",
  backLabel = "Back to storefront",
  userEmail,
  userRoles = [],
  children,
}: {
  title: string;
  subtitle?: string;
  variant?: DashboardVariant;
  nav: NavItem[];
  backTo?: string;
  backLabel?: string;
  userEmail?: string | null;
  userRoles?: AppRole[];
  children: React.ReactNode;
}) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const theme = DASHBOARD_THEME[variant];
  // Most specific match wins (e.g. /admin/orders/123 → Orders, not Dashboard).
  const current = [...nav]
    .filter((n) => isActive(n, path))
    .sort((a, b) => b.to.length - a.to.length)[0];

  const onSignOut = async () => {
    await signOut();
    navigate({ to: variant === "vendor" ? "/vendor/auth" : "/auth" });
  };

  const sidebar = (
    <>
      <Link
        to={backTo}
        onClick={() => setOpen(false)}
        className="flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-5"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" />
        <span className="truncate">{backLabel}</span>
      </Link>

      <div className="flex items-center gap-3 mb-6 pb-5 border-b border-slate-200">
        <Link to="/" aria-label="SmartZone Home">
          <SmartZoneLogo size="sm" showTagline={false} />
        </Link>
        <div className="min-w-0">
          <div
            className={cn("text-[10px] font-semibold uppercase tracking-wider", theme.accentText)}
          >
            {theme.label}
          </div>
        </div>
      </div>

      <div className="mb-5">
        <div className="font-semibold text-slate-900 truncate">{title}</div>
        {(subtitle || theme.tagline) && (
          <p className="text-xs text-slate-500 mt-1 leading-relaxed">{subtitle ?? theme.tagline}</p>
        )}
      </div>

      <NavLinks
        nav={nav}
        path={path}
        onNavigate={() => setOpen(false)}
        vertical
        activeNavClass={theme.activeNavClass}
      />

      <DashboardUserPanel
        email={userEmail}
        roles={userRoles}
        onSignOut={onSignOut}
        className="px-0"
      />

    </>
  );

  return (
    <div className="min-h-screen flex flex-col lg:grid lg:grid-cols-[minmax(0,260px)_1fr] bg-slate-50">
      <header className="lg:hidden sticky top-0 z-40 flex items-center gap-3 border-b bg-white border-slate-200 text-slate-800 px-4 h-14 shrink-0">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="text-slate-700 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className={cn(
              "w-full max-w-[280px] text-slate-800 border-slate-200 p-0",
              theme.sidebarClass,
            )}
          >
            <SheetHeader className="border-b border-slate-200 px-4 py-4 text-left">
              <SheetTitle className="text-slate-800 text-base">{title}</SheetTitle>
            </SheetHeader>
            <div className="p-4 flex flex-col h-[calc(100%-4rem)] overflow-y-auto">{sidebar}</div>
          </SheetContent>
        </Sheet>
        <span className="font-semibold truncate flex-1">{title}</span>
        <Button
          variant="ghost"
          size="sm"
          className="text-slate-500 hover:text-slate-900 shrink-0"
          onClick={onSignOut}
        >
          <LogOut className="h-4 w-4" />
        </Button>
      </header>

      <aside
        className={cn(
          "hidden lg:flex flex-col sticky top-0 h-screen shrink-0 overflow-y-auto p-5",
          theme.sidebarClass,
        )}
      >
        {sidebar}
      </aside>

      <div className="hidden md:flex lg:hidden bg-slate-50 text-slate-800 px-4 py-2 border-b border-slate-200 shrink-0">
        <NavLinks nav={nav} path={path} activeNavClass={theme.activeNavClass} />
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 overflow-x-hidden">
        <div className="mx-auto max-w-7xl">
          {current ? (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">
                  {title}
                  {current.group ? ` › ${current.group}` : ""} ›{" "}
                  <span className="font-semibold text-slate-800">{current.label}</span>
                </p>
                {current.hint ? <p className="text-xs text-slate-500">{current.hint}</p> : null}
              </div>
              <Link
                to="/"
                className="shrink-0 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900"
              >
                View website ↗
              </Link>
            </div>
          ) : null}
          {children}
        </div>
      </main>
    </div>
  );
}
