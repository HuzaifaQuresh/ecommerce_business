import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  checkRateLimitWith,
  RATE_LIMITS,
  rateLimitKey,
  type RateLimiter,
} from "../src/lib/rate-limit";

const req = (headers: Record<string, string> = {}) =>
  new Request("https://smartzone.pk/api/inbox", { method: "POST", headers });

/** Simple in-memory limiter with the same contract as the Cloudflare binding. */
function memoryLimiter(limit: number): RateLimiter & { keys: string[] } {
  const counts = new Map<string, number>();
  const keys: string[] = [];
  return {
    keys,
    async limit({ key }) {
      keys.push(key);
      const n = (counts.get(key) ?? 0) + 1;
      counts.set(key, n);
      return { success: n <= limit };
    },
  };
}

test("visitor key: Cloudflare IP first, then first forwarded address", () => {
  assert.equal(rateLimitKey(req({ "cf-connecting-ip": "203.0.113.7" })), "203.0.113.7");
  assert.equal(rateLimitKey(req({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" })), "198.51.100.1");
  assert.equal(rateLimitKey(req()), "unknown");
});

test("requests over the limit get 429 with Retry-After; other visitors are unaffected", async () => {
  const limiter = memoryLimiter(5);
  const a = req({ "cf-connecting-ip": "1.1.1.1" });
  for (let i = 0; i < 5; i += 1) assert.equal(await checkRateLimitWith(limiter, a), null);
  const blocked = await checkRateLimitWith(limiter, a);
  assert.ok(blocked);
  assert.equal(blocked!.status, 429);
  assert.equal(blocked!.headers.get("retry-after"), "60");
  const body = (await blocked!.json()) as { ok: boolean; error: string };
  assert.equal(body.ok, false);
  assert.match(body.error, /wait a minute/);
  assert.equal(await checkRateLimitWith(limiter, req({ "cf-connecting-ip": "2.2.2.2" })), null);
});

test("fails open when the limiter is missing or errors", async () => {
  assert.equal(await checkRateLimitWith(undefined, req()), null);
  const broken: RateLimiter = {
    limit: async () => {
      throw new Error("binding unavailable");
    },
  };
  assert.equal(await checkRateLimitWith(broken, req()), null);
});

test("wrangler.jsonc limits match RATE_LIMITS (60-second windows)", () => {
  const config = readFileSync("wrangler.jsonc", "utf8");
  for (const [name, limit] of Object.entries(RATE_LIMITS)) {
    const re = new RegExp(
      `"name":\\s*"${name}"[^}]*"simple":\\s*\\{\\s*"limit":\\s*(\\d+),\\s*"period":\\s*(\\d+)`,
    );
    const m = config.match(re);
    assert.ok(m, `${name} missing from wrangler.jsonc`);
    assert.equal(Number(m![1]), limit, `${name} limit`);
    assert.equal(Number(m![2]), 60, `${name} period`);
  }
});
