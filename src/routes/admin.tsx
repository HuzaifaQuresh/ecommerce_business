import { useMemo } from "react";
import { createFileRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { DashboardShell, type NavItem } from "@/components/dashboard/DashboardShell";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { useAuth } from "@/hooks/useAuth";
import { useSeenCount } from "@/hooks/useSeenCount";
import { fetchInboxMessages } from "@/api/inbox";
import { isPcbQuoteMessage } from "@/lib/inbox";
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
  PanelsTopLeft,
  Images,
  TrendingUp,
} from "lucide-react";
import { buildPageHead } from "@/lib/seo";
export const Route = createFileRoute("/admin")({
  head: () =>
    buildPageHead({
      title: "Admin Dashboard — SmartZone",
      description: "SmartZone staff administration dashboard.",
      path: "/admin",
      noindex: true,
      nofollow: true,
    }),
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
    () =>
      (inbox.data ?? [])
        .filter((row) => row.status === "unread" && !isPcbQuoteMessage(row))
        .map((row) => row.created_at),
    [inbox.data],
  );
  const orderBadge = useSeenCount(onOrders, "sz-nav-seen:orders", pendingTimes);
  const inboxBadge = useSeenCount(onInbox, "sz-nav-seen:inbox", unreadTimes);

  // Grouped by what the admin is trying to do, in plain words.
  const nav: NavItem[] = [
    {
      to: "/admin",
      label: "Dashboard",
      icon: LayoutDashboard,
      exact: true,
      group: "Home",
      hint: "Today's sales, new orders and requests at a glance",
    },
    {
      to: "/admin/products",
      label: "Products",
      icon: Package,
      group: "Store",
      hint: "Add, edit, price and publish products",
    },
    {
      to: "/admin/orders",
      label: "Orders",
      icon: ShoppingBag,
      group: "Store",
      badge: orderBadge,
      hint: "Confirm, pack and deliver customer orders",
    },
    {
      to: "/admin/vouchers",
      label: "Discount vouchers",
      icon: Ticket,
      group: "Store",
      hint: "Create discount codes for customers",
    },
    {
      to: "/admin/pages",
      label: "Pages",
      icon: PanelsTopLeft,
      group: "Website",
      hint: "Edit the Home, IoT Solutions and PCB pages — banners, text and images",
    },
    {
      to: "/admin/media",
      label: "Media library",
      icon: Images,
      group: "Website",
      hint: "All uploaded photos — upload new ones or copy a photo's link",
    },
    {
      to: "/admin/settings",
      label: "Settings",
      icon: Settings,
      group: "Website",
      hint: "Store name, contact, logo, WhatsApp, tax, payment and delivery",
    },
    {
      to: "/admin/pcb",
      label: "PCB quotes",
      icon: CircuitBoard,
      group: "PCB",
      hint: "Gerber / BOM quote requests, PCB pricing rates and LCSC parts",
    },
    {
      to: "/admin/inbox",
      label: "Messages",
      icon: Inbox,
      group: "Customer requests",
      badge: inboxBadge,
      hint: "Contact-form messages and product enquiries",
    },
    {
      to: "/admin/quotations",
      label: "Quotations",
      icon: FileText,
      group: "Customer requests",
      hint: "Prepare and send price quotations",
    },
    {
      to: "/admin/site-survey",
      label: "Site surveys",
      icon: ClipboardList,
      group: "Customer requests",
      hint: "On-site survey bookings",
    },
    {
      to: "/admin/analytics",
      label: "Analytics",
      icon: BarChart3,
      group: "Reports",
      hint: "Revenue, best sellers and traffic",
    },
    {
      to: "/admin/top-products",
      label: "Product views",
      icon: TrendingUp,
      group: "Reports",
      hint: "Views per product and top 20 / 30 products",
    },
    {
      to: "/admin/audit",
      label: "Activity log",
      icon: ScrollText,
      group: "Reports",
      hint: "Who changed what, and when",
    },
  ];
  if (isSuper) {
    nav.push({
      to: "/admin/users",
      label: "Users & roles",
      icon: Users,
      group: "Team",
      hint: "Staff accounts and their access",
    });
  }

  return (
    <RequireAuth roles={["admin", "super_admin"]}>
      <DashboardShell
        title="SmartZone Admin"
        subtitle={isSuper ? "Super admin · full access" : "Admin"}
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
