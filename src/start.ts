import { createStart, createMiddleware } from "@tanstack/react-start";
import { withRateLimit } from "@/lib/rate-limit";

import { attachSupabaseAuth } from "./integrations/supabase/auth-attacher";
import { renderErrorPage } from "./lib/error-page";
import { applyHttpCachePolicy } from "./lib/http-cache";
import { canonicalRedirect } from "./lib/canonical";
import { handleInboxNotify } from "./lib/inbox-notify-api";
import { handleInboxSubmit } from "./lib/inbox-submit-api";
import { handleGerberAnalyze } from "./lib/gerber-analyze-api";
import { handleLcscMatch } from "./lib/lcsc-analyze-api";
import { handlePcbUpload } from "./lib/pcb-upload-api";
import { handleStripeWebhook } from "./lib/stripe-webhook-api";
import { legacySeoRedirect } from "./lib/legacy-seo";
import { serveMerchantFeed, serveSitemap, tryServeSeoDocument } from "./lib/seo-documents";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    const legacy = legacySeoRedirect(request);
    if (legacy) return applyHttpCachePolicy(request, legacy);

    const redirect = canonicalRedirect(request);
    if (redirect) return applyHttpCachePolicy(request, redirect);

    const seoSync = tryServeSeoDocument(request);
    if (seoSync) return applyHttpCachePolicy(request, seoSync);

    const pathname = new URL(request.url).pathname;
    if (pathname === "/api/inbox-notify") {
      return applyHttpCachePolicy(request, await handleInboxNotify(request));
    }
    if (pathname === "/api/inbox") {
      return applyHttpCachePolicy(
        request,
        await withRateLimit(request, "RL_INBOX", handleInboxSubmit),
      );
    }
    if (pathname === "/api/pcb-upload") {
      return applyHttpCachePolicy(
        request,
        await withRateLimit(request, "RL_PCB_UPLOAD", handlePcbUpload),
      );
    }
    if (pathname === "/api/gerber-analyze") {
      return applyHttpCachePolicy(
        request,
        await withRateLimit(request, "RL_GERBER_ANALYZE", handleGerberAnalyze),
      );
    }
    if (pathname === "/api/lcsc-match") {
      return applyHttpCachePolicy(
        request,
        await withRateLimit(request, "RL_LCSC_MATCH", handleLcscMatch),
      );
    }
    if (pathname === "/api/stripe-webhook") {
      return applyHttpCachePolicy(request, await handleStripeWebhook(request));
    }
    if (pathname === "/sitemap.xml" || pathname === "/sitemap.xml/") {
      return applyHttpCachePolicy(request, await serveSitemap());
    }
    if (pathname === "/google-shopping.xml") {
      return applyHttpCachePolicy(request, await serveMerchantFeed());
    }

    const result = await next();
    if (result instanceof Response) {
      return applyHttpCachePolicy(request, result);
    }
    if (!result || !("response" in result) || !result.response) {
      return result;
    }
    return {
      ...result,
      response: applyHttpCachePolicy(request, result.response),
    };
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return applyHttpCachePolicy(
      request,
      new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
  }
});

export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware],
  functionMiddleware: [attachSupabaseAuth],
}));
