import { useMemo } from "react";
import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell, type NavItem } from "@/components/dashboard/DashboardShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAuth } from "@/hooks/useAuth";
import { useSeenCount } from "@/hooks/useSeenCount";
import { fetchInboxMessages } from "@/api/inbox";
import { fetchPendingOrderCreatedAt } from "@/api/orders";
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Settings,
  Ticket,
  BarChart3,
  Users,
  Inbox,
  ClipboardList,
  ScrollText,
  FileText,
  CircuitBoard,
} from "lucide-react";
export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const { user, roles, isSuperAdmin: isSuper } = useAuth();
  const email = user?.email;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const onOrders = pathname === "/admin/orders" || pathname.startsWith("/admin/orders/");
  const onInbox = pathname === "/admin/inbox" || pathname.startsWith("/admin/inbox/");

  const inbox = useQuery({
    queryKey: ["admin-inbox"],
    queryFn: () => fetchInboxMessages({ data: { fresh: Date.now() } }),
    refetchInterval: 20_000,
    staleTime: 15_000,
  });
  const pendingOrders = useQuery({
    queryKey: ["admin-pending-orders"],
    queryFn: () => fetchPendingOrderCreatedAt(),
    refetchInterval: 20_000,
    staleTime: 15_000,
  });
  const pendingTimes = useMemo(() => pendingOrders.data ?? [], [pendingOrders.data]);
  const unreadTimes = useMemo(
    () => (inbox.data ?? []).filter((row) => row.status === "unread").map((row) => row.created_at),
    [inbox.data],
  );
  const orderBadge = useSeenCount(onOrders, "sz-nav-seen:orders", pendingTimes);
  const inboxBadge = useSeenCount(onInbox, "sz-nav-seen:inbox", unreadTimes);

  const nav: NavItem[] = [
    { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true, group: "Overview" },
    { to: "/admin/products", label: "Products", icon: Package, group: "Commerce" },
    {
      to: "/admin/orders",
      label: "Orders",
      icon: ShoppingBag,
      group: "Commerce",
      badge: orderBadge,
    },
    {
      to: "/admin/inbox",
      label: "Inbox",
      icon: Inbox,
      group: "Commerce",
      badge: inboxBadge,
    },
    { to: "/admin/quotations", label: "Quotations", icon: FileText, group: "Commerce" },
    { to: "/admin/site-survey", label: "Site Survey", icon: ClipboardList, group: "Commerce" },
    { to: "/admin/pcb", label: "PCB page", icon: CircuitBoard, group: "Commerce" },
    { to: "/admin/vouchers", label: "Vouchers", icon: Ticket, group: "Commerce" },
    { to: "/admin/analytics", label: "Analytics", icon: BarChart3, group: "Insights" },
    { to: "/admin/audit", label: "Audit trail", icon: ScrollText, group: "Insights" },
    { to: "/admin/settings", label: "Settings", icon: Settings, group: "Platform" },
  ];
  if (isSuper) {
    nav.push({ to: "/admin/users", label: "Users & Roles", icon: Users, group: "Platform" });
  }

  return (
    <RequireAuth roles={["admin", "super_admin"]}>
      <DashboardShell
        title={isSuper ? "Command Center" : "Admin Console"}
        subtitle={isSuper ? "Super admin · full platform access" : "Catalog, orders & storefront ops"}
        variant={isSuper ? "super_admin" : "admin"}
        nav={nav}
        userEmail={email}
        userRoles={roles}
      >
        <Outlet />
      </DashboardShell>
    </RequireAuth>
  );
}
