import { useEffect } from "react";
import { NavigationProgress } from "@/components/site/NavigationProgress";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useRouterState,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";
import { CartProvider } from "@/contexts/CartContext";
import { WishlistProvider } from "@/contexts/WishlistContext";
import { AuthProvider } from "@/hooks/useAuth";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { CartDrawer } from "@/components/site/CartDrawer";
import { WishlistDrawer } from "@/components/site/WishlistDrawer";
import { MobileStoreNav } from "@/components/site/MobileStoreNav";
import { WhatsAppWidget } from "@/components/site/WhatsAppWidget";
import { TrafficBeacon } from "@/components/site/TrafficBeacon";
import { GoogleAnalytics } from "@/components/site/GoogleAnalytics";
import { ScrollReset, SCROLL_RESET_BOOT_SCRIPT } from "@/components/site/ScrollReset";
import { AUTH_BOOT_SCRIPT } from "@/lib/auth-url-snapshot";
import { CATALOG_BOOT_SCRIPT } from "@/lib/catalog-version";
import { Toaster } from "@/components/ui/sonner";
import { ensureTuyaCatalogLoaded, initializeMockProductsOnClient } from "@/lib/mock-products";
import { fetchSiteSettings, SITE_SETTINGS_QUERY_KEY, SITE_SETTINGS_STALE_MS } from "@/api/settings";
import {
  DEFAULT_META,
  DEFAULT_OG_IMAGE,
  absoluteUrl,
  ldJsonScript,
  organizationJsonLd,
} from "@/lib/seo";
import {
  contactEmailFromSettings,
  contactPhoneFromSettings,
  officeAddressFromSettings,
  socialLinksFromSettings,
  visibleSocials,
} from "@/lib/storefront-contact";
import { isChunkLoadError, reloadForStaleDeploy } from "@/lib/stale-deploy";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  const detail = error?.message?.trim() || (error ? String(error) : "");
  const chunkMiss = isChunkLoadError(error);

  useEffect(() => {
    if (!chunkMiss) return;
    reloadForStaleDeploy();
  }, [chunkMiss]);

  if (chunkMiss) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Updating SmartZone…
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            A newer version just went live. Refreshing this page automatically.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <button
              onClick={() => {
                if (!reloadForStaleDeploy()) window.location.reload();
              }}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Refresh now
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        {detail ? (
          <pre className="mt-3 max-h-32 overflow-auto rounded-md border bg-muted/60 px-3 py-2 text-left text-[11px] leading-snug text-muted-foreground whitespace-pre-wrap">
            {detail}
          </pre>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: ({ context: { queryClient } }) =>
    queryClient.ensureQueryData({
      queryKey: SITE_SETTINGS_QUERY_KEY,
      staleTime: SITE_SETTINGS_STALE_MS,
      queryFn: fetchSiteSettings,
    }),
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#FF7A00" },
      { name: "robots", content: "index,follow,max-image-preview:large" },
      { title: DEFAULT_META.title },
      { name: "description", content: DEFAULT_META.description },
      { name: "keywords", content: DEFAULT_META.keywords },
      { name: "author", content: "SmartZone" },
      { name: "geo.region", content: "PK-IS" },
      { name: "geo.placename", content: "Islamabad" },
      { property: "og:site_name", content: "SmartZone" },
      { property: "og:locale", content: "en_PK" },
      { property: "og:title", content: DEFAULT_META.ogTitle },
      { property: "og:description", content: DEFAULT_META.ogDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: absoluteUrl("/") },
      { name: "geo.position", content: "33.7294;73.0931" },
      { name: "ICBM", content: "33.7294, 73.0931" },
      { property: "og:image", content: DEFAULT_OG_IMAGE },
      { property: "og:image:alt", content: DEFAULT_META.ogTitle },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: DEFAULT_META.ogTitle },
      { name: "twitter:description", content: DEFAULT_META.ogDescription },
      { name: "twitter:image", content: DEFAULT_OG_IMAGE },
      { name: "twitter:image:alt", content: DEFAULT_META.ogTitle },
    ],
    links: [
      // Canonical is set per-route only — a root "/" canonical duplicated every page
      // and triggered GSC "Duplicate without user-selected canonical".
      { rel: "preconnect", href: "https://wsrv.nl", crossOrigin: "anonymous" },
      { rel: "dns-prefetch", href: "https://wsrv.nl" },
      { rel: "preconnect", href: "https://sperknmkbyrbmebipnfq.supabase.co" },
      { rel: "dns-prefetch", href: "https://www.googletagmanager.com" },
      // favicon.ico first (no query) — Detailed SEO / crawlers expect a plain /favicon.ico link.
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { rel: "icon", href: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      // Preload CSS then apply — reduces render-blocking time without FOUC.
      { rel: "preload", href: appCss, as: "style" },
      { rel: "stylesheet", href: appCss },
    ],
    scripts: [
      ldJsonScript(
        organizationJsonLd({
          email: contactEmailFromSettings(loaderData),
          telephone: contactPhoneFromSettings(loaderData),
          address: officeAddressFromSettings(loaderData),
          sameAs: visibleSocials(socialLinksFromSettings(loaderData)).map((item) => item.href),
        }),
      ),
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PK">
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: AUTH_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: CATALOG_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SCROLL_RESET_BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const vendorPublic = path === "/vendor/auth" || path === "/vendor/apply";
  const isDashboard = path.startsWith("/admin") || (path.startsWith("/vendor") && !vendorPublic);
  const hideStoreChrome = isDashboard || vendorPublic;

  useEffect(() => {
    const loadCatalog = () => {
      void ensureTuyaCatalogLoaded().then(() => initializeMockProductsOnClient());
    };
    const idle =
      typeof requestIdleCallback === "function"
        ? requestIdleCallback(loadCatalog, { timeout: 2000 })
        : window.setTimeout(loadCatalog, 400);
    return () => {
      if (typeof cancelIdleCallback === "function") cancelIdleCallback(idle as number);
      else clearTimeout(idle as number);
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WishlistProvider>
          <CartProvider>
            {!hideStoreChrome && <Header />}
            {!hideStoreChrome && (
              <div
                className="shrink-0"
                style={{ height: "var(--sz-header-height, 7.5rem)" }}
                aria-hidden
              />
            )}
            <NavigationProgress />
            <ScrollReset />
            <main className={hideStoreChrome ? "min-h-screen" : "min-h-[60vh] storefront-main"}>
              <Outlet />
            </main>
            {!hideStoreChrome && <Footer />}
            {!hideStoreChrome && <MobileStoreNav />}
            {!hideStoreChrome && <WhatsAppWidget />}
            <CartDrawer />
            <WishlistDrawer />
            <TrafficBeacon />
            <GoogleAnalytics />
            <Toaster richColors position="top-right" />
          </CartProvider>
        </WishlistProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
