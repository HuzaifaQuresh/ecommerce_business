# Security audit — SmartZone.pk

Initial inspection by Claude, 2026-12-02, at commit `8959c68`; Phase 1 fixes in
`76d7a6c`, `f6bc076`, `82484ca`. **Awaiting ChatGPT review.**
Severity: Critical / High / Medium / Low.
Status: Open → Fixed in code (migration pending) → Fixed (pending review) → Verified.

"Live-verified" = confirmed against the production Supabase project with harmless calls
(empty input / non-existent code, no data changed).

> **Nothing below is live yet.** Code is on `feature/smartzone-improvements` (not deployed) and the two
> migrations have not been run. Until the owner runs them and approves a deploy, production still has
> every issue marked "migration pending".

## Summary

| ID | Severity | Area | Title | Status | Fix |
| --- | --- | --- | --- | --- | --- |
| SA-01 | **Critical** | Payments | Stripe PaymentIntent amount came from the browser | Fixed (pending review) | `76d7a6c` |
| SA-02 | **Critical** | Orders | Order prices and totals written by the browser | Fixed in code — migration pending | `76d7a6c` + M1 |
| SA-03 | **Critical** | Privacy | Inbox server functions had no auth (read/delete customer PII) | Fixed (pending review) | `f6bc076` |
| SA-04 | **High** | Inventory | Anonymous users could decrement/restore any stock (live-verified) | Fixed in code — migration pending | M1 |
| SA-05 | **High** | Inventory | Any signed-in customer could set any stock (`upsert_inventory`) | Fixed in code — migration pending | M1 |
| SA-06 | **High** | Vouchers | Anonymous voucher burning (live-verified); client-only validation | Fixed in code — migration pending | `76d7a6c` + M1 |
| SA-07 | **High** | Payments | No webhook — "paid" set by the browser (or never) | Fixed (pending review); needs `STRIPE_WEBHOOK_SECRET` | `76d7a6c` |
| SA-08 | **High** | Orders | Non-atomic order creation + silent fake local order | Fixed in code — migration pending | `76d7a6c` + M1 |
| SA-09 | Medium | Privacy | Customer PCB files in a public bucket (+ public product-images fallback) | Fixed in code — migration + file move pending | `f6bc076` + M2 |
| SA-10 | Medium | Abuse | No rate limiting / bot protection on public endpoints | **Fixed** (per-IP limits; deployed `e0afbf96`) | SEC-07 |
| SA-11 | Medium | Permissions | PCB pricing save used the email-send permission | Fixed (pending review) | `f6bc076` |
| SA-12 | Low | Info | LCSC status, traffic stats, mail health readable without auth | Fixed (pending review) | `f6bc076` |
| SA-13 | Low | Legacy | File-backed product store save/delete without auth | Fixed (pending review) | `f6bc076` |
| SA-14 | Low | Auth | Client-only route guards; every server fn must self-check | Fixed in code — review complete in SEC-05 | SEC-05 |
| SA-15 | **High** | Storage | Any signed-in customer could upload/overwrite/delete product images | Fixed in code — migration pending | M2 |
| SA-16 | Medium | Phishing | Public quote form accepted any URL as an "attachment" (shown as Download button + in staff email) | Fixed (pending review) | `f6bc076` |
| SA-17 | Medium | DoS | Gerber ZIP extraction unbounded (zip bomb, recursive nesting) | Fixed (pending review) | `f6bc076` |
| SA-18 | Low | Info | Active voucher codes readable by anyone (`vouchers` SELECT policy) | Fixed in code — migration pending | SEC-05 |
| SA-19 | Low | SSRF | Admin "copy photos" downloads URLs stored on products | Mitigated by design (staff-only, public hosts only, redirects re-checked, images ≤ 8 MB) | STORE-IMPROVEMENTS |

M1 = `supabase/migrations/20261202010000_secure_checkout_payments_inventory.sql`
M2 = `supabase/migrations/20261202020000_private_pcb_files.sql`

## What changed (Phase 1)

### Payments (SA-01, SA-07)
- `src/api/stripe.ts` `createPaymentIntent({ order_id })`: caller from bearer token
  (`src/lib/server-auth.ts`), order loaded with service role **and** `user_id = caller`; must be a
  card order, PKR, not paid, not cancelled; amount = `orders.total_pkr × 100`.
- Duplicate prevention: one intent per order (`orders.stripe_payment_intent_id`, unique index),
  reuse of a pending intent, Stripe `idempotencyKey = smartzone-order-<id>-<amount>`, first-writer-wins
  update; a losing concurrent intent is cancelled.
- `POST /api/stripe-webhook` (`src/lib/stripe-webhook-api.ts`): `constructEventAsync` signature check;
  `decideIntentSucceeded()` (`src/lib/payment-verification.ts`) requires matching order id, recorded
  intent id, card method, PKR, `amount_received == total×100`; conditional update makes duplicate
  deliveries no-ops. Mismatches are logged to `admin_notes`, never marked paid. Full refunds → `refunded`.
- Browser no longer changes order status after payment.

### Orders, stock, vouchers (SA-02, SA-04..06, SA-08)
- `placeOrderSecure` (`src/api/checkout.ts`): browser sends slugs + quantities only. Prices from the
  server catalogue (`fetchProducts`), unknown/obsolete/coming-soon/price-on-request rejected, quantities
  1–99, ≤ 50 lines, voucher from DB only (demo vouchers ignored), delivery/payment must be enabled,
  totals via `computeServerTotals` (`src/lib/checkout-pricing.ts`).
- `public.create_order_secure()` (M1, service role only): idempotency key per user, re-checks arithmetic,
  locks voucher row (max uses), seeds + locks inventory rows in slug order (no deadlock), never oversells
  (`INSUFFICIENT_STOCK`), sold-out = on-demand (no reservation), records `reserved_qty` per line; all in
  one transaction. `CHECK (stock >= 0)`.
- `public.release_order_stock()` (staff/service only, idempotent) for cancel/delete.
- Revoked `anon`/`authenticated` EXECUTE on `decrement_inventory`, `restore_inventory`,
  `ensure_inventory_row`, `increment_voucher_use`; `upsert_inventory` now checks admin role; dropped
  customer INSERT policies on `orders` / `order_items`.

### Permissions (SA-03, SA-11..13)
`requireStaff()` / `requireUser()` (`src/lib/server-auth.ts`) on: inbox list/update/delete, site-survey
update, mail health, LCSC status, traffic stats, PCB pricing save, file-backed product store.

### PCB files (SA-09, SA-16, SA-17)
- Upload (`src/lib/pcb-upload-api.ts`): private bucket only (no fallback), random UUID paths, extension
  allow-list + magic-byte check (`sniffMatchesExtension`), 50 MB; response is a `pcb-file://` reference.
- Inbox form keeps only our own references (`sanitizeAttachmentRef`); legacy public URLs to our buckets
  are converted; anything else is dropped. Staff email links to Admin → PCB quotes, not to the file.
- Staff download: `getPcbFileDownloadUrl` (`src/api/pcb-files.ts`, `requireStaff`, 10-minute signed URL)
  via `SecurePcbDownload` in Admin → PCB quotes and Inbox.
- ZIP limits (`src/lib/zip-archive.ts`): depth 2, 400 entries, 20 MB per file, 120 MB total.

### Migration strategy for existing PCB files
1. Run M2 → `pcb-files` becomes private; old public links stop working immediately.
2. Old inbox messages keep working: the admin parser turns their public URLs into references and
   staff get signed URLs.
3. `node scripts/migrate-pcb-files.mjs` (dry run) then `--apply` → copies uploads that fell back to the
   public `product-images/pcb-quotes/` into the private bucket (same path), verifies size, deletes the
   public copy. The signed-URL function checks the private bucket first.

## Remaining / follow-ups
- SA-10 (SEC-07) done for `/api/inbox` (5/min), `/api/pcb-upload` (20/min), `/api/gerber-analyze` (15/min),
  `/api/lcsc-match` (20/min) via Workers Rate Limiting bindings (fail open). Still open: Turnstile on forms;
  limits on recovery/signup email server functions.
- SA-14 / SA-18 (SEC-05): full server-function + RLS review incl. vendor scope; hide voucher list.
- Concurrency is enforced by row locks (`FOR UPDATE`) — verify once on the real database with two
  parallel checkouts of the last unit (PGlite tests are single-connection).
- `quotations`, `vouchers`, `reviews` RLS not re-audited in this pass.

## Positive observations
- RLS enabled on core tables; `has_role()` handles `super_admin` ⊇ `admin`.
- No secrets in the repository (`.env.example` placeholders only).
