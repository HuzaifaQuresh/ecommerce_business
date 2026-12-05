/**
 * Per-visitor rate limiting for public endpoints (SEC-07 / SA-10).
 *
 * Uses Cloudflare Workers Rate Limiting bindings declared in wrangler.jsonc ("ratelimits").
 * Each limiter counts requests per visitor IP inside a 60-second window at the Cloudflare edge.
 * Fails open: if the binding is missing (local dev) or errors, the request is allowed, so real
 * customers are never blocked by an infrastructure problem.
 */

export type RateLimiter = {
  limit(options: { key: string }): Promise<{ success: boolean }>;
};

/** Binding names in wrangler.jsonc → limit per visitor per minute. */
export const RATE_LIMITS = {
  RL_INBOX: 5,
  RL_PCB_UPLOAD: 20,
  RL_GERBER_ANALYZE: 15,
  RL_LCSC_MATCH: 20,
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

/** Visitor identity: Cloudflare's client IP header, else the first forwarded address. */
export function rateLimitKey(request: Request): string {
  const cf = request.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf;
  const fwd = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || "unknown";
}

export function tooManyRequestsResponse(): Response {
  return new Response(
    JSON.stringify({
      ok: false,
      error: "Too many requests from your connection. Please wait a minute and try again.",
    }),
    {
      status: 429,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "retry-after": "60",
      },
    },
  );
}

/** Returns a 429 response when the visitor is over the limit, otherwise null. */
export async function checkRateLimitWith(
  limiter: RateLimiter | undefined,
  request: Request,
): Promise<Response | null> {
  if (!limiter || typeof limiter.limit !== "function") return null;
  try {
    const { success } = await limiter.limit({ key: rateLimitKey(request) });
    return success ? null : tooManyRequestsResponse();
  } catch (err) {
    console.warn("rate limit check failed (allowing request):", err);
    return null;
  }
}

/** Rate-limit a request with the named Worker binding. */
export async function checkRateLimit(
  request: Request,
  name: RateLimitName,
): Promise<Response | null> {
  let limiter: RateLimiter | undefined;
  try {
    const { env } = await import("cloudflare:workers");
    limiter = (env as unknown as Record<string, RateLimiter | undefined>)[name];
  } catch {
    return null; // not running on Workers (local Node)
  }
  return checkRateLimitWith(limiter, request);
}

/** Run a public POST handler only if the visitor is within the named limit. */
export async function withRateLimit(
  request: Request,
  name: RateLimitName,
  handler: (request: Request) => Promise<Response>,
): Promise<Response> {
  if (request.method === "POST") {
    const limited = await checkRateLimit(request, name);
    if (limited) return limited;
  }
  return handler(request);
}
