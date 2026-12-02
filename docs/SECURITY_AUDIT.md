# Security audit — SmartZone.pk

Initial inspection by Claude, 2026-12-02, at commit `8959c68`. **Awaiting ChatGPT review.**
Severity: Critical / High / Medium / Low. Status: Open → In progress → Fixed (pending review) → Verified.

"Live-verified" = confirmed against the production Supabase project with harmless calls
(empty input / non-existent code, no data changed).

## Summary

| ID | Severity | Area | Title | Status | Task |
| --- | --- | --- | --- | --- | --- |
| SA-01 | **Critical** | Payments | Stripe PaymentIntent amount comes from the browser | Open | SEC-04 |
| SA-02 | **Critical** | Orders | Order prices and totals are written by the browser | Open | SEC-03 |
| SA-03 | **Critical** | Privacy | Inbox server functions have no auth (read/delete customer PII) | Open | **SEC-01** |
| SA-04 | **High** | Inventory | Anonymous users can decrement/restore any product's stock (live-verified) | Open | SEC-02 |
| SA-05 | **High** | Inventory | Any signed-in customer can set any product's stock (`upsert_inventory`) | Open | SEC-02 |
| SA-06 | **High** | Vouchers | Anonymous users can burn voucher uses (live-verified); voucher validated only client-side | Open | SEC-02 / SEC-03 |
| SA-07 | **High** | Payments | No Stripe webhook — "paid" state is set by the browser (or not at all) | Open | SEC-04 |
| SA-08 | **High** | Orders | Order, items, stock and voucher are 4 non-atomic writes; failure falls back to a fake local order | Open | SEC-03 |
| SA-09 | Medium | Privacy | Customer PCB design files stored in a **public** bucket (`pcb-files`) | Open | SEC-06 |
| SA-10 | Medium | Abuse | Public endpoints (`/api/inbox`, `/api/pcb-upload` 50 MB, `/api/gerber-analyze`, `/api/lcsc-match`) have no rate limiting / bot protection | Open | SEC-07 |
| SA-11 | Medium | Permissions | `savePcbPricingRates` uses the *email-send* permission check instead of an admin check | Open | SEC-01 |
| SA-12 | Low | Info | `getLcscIntegrationStatus`, `fetchTrafficStats`, `fetchOutboundMailHealth` readable without auth | Open | SEC-01 |
| SA-13 | Low | Legacy | `saveServerProductFn` / `deleteServerProductFn` (file-backed product store) have no auth | Open | SEC-01 |
| SA-14 | Low | Auth | Admin/vendor routes are guarded client-side only; data relies on RLS (correct for Supabase, but every server function must self-check) | Open | SEC-05 |

## Findings

### SA-01 — Stripe amount from the client (Critical)
`src/api/stripe.ts:14-27` — `createPaymentIntent` accepts `{ amount_pkr }` from the caller and charges it.
`src/components/checkout/StripePaymentWrapper.tsx:65` passes `pendingOrder.total` (computed in the browser).
No link between the PaymentIntent and an order. **Impact:** customer pays any amount (e.g. Rs 1) for any order.
**Fix:** create the PaymentIntent server-side from an `order_id`, reading `total_pkr` from the DB row
(itself computed server-side, SA-02); store `stripe_payment_intent_id` on the order; metadata `order_id`.

### SA-02 — Client-trusted order prices (Critical)
`src/api/orders.ts:229-327` (`placeOrder`) runs in the browser and inserts `orders.total_pkr`,
`subtotal_pkr`, `discount_pkr`, `shipping_pkr` and `order_items.price_pkr` exactly as sent.
RLS (`supabase/migrations/20260908010000_live_orders_tables.sql:71-74`) only checks `user_id = auth.uid()`.
**Impact:** a signed-in customer can create a COD/card order with arbitrary prices.
**Fix:** server function computes line prices from the server-side catalogue (`src/api/products.ts`
merge of built-in + DB), validates voucher, delivery and payment fee via `src/lib/checkout-totals.ts`,
then calls a transactional DB function. Remove customer INSERT policies on `orders` / `order_items`.

### SA-03 — Unauthenticated inbox server functions (Critical)
`src/api/inbox.ts:162` `fetchInboxMessages`, `:169` `updateInboxStatus`, `:179` `deleteInboxMessageFn`,
`:243` `updateSiteSurveyFn` — no caller verification. Inbox holds contact messages, quotation and
site-survey leads (names, emails, phones, addresses, PCB file links). Any visitor can call
`/_serverFn/...` directly. **Fix (SEC-01):** add a server-side `requireStaff()` guard (based on
`src/lib/staff-email-actor.ts`) to every non-public server function.

### SA-04 / SA-05 — Inventory RPC grants (High, live-verified)
`supabase/migrations/20260911120000_product_inventory_stock.sql:145-146` grant
`decrement_inventory` / `restore_inventory` (SECURITY DEFINER) to `anon`; `:144` grants
`upsert_inventory` (no role check) to every `authenticated` user. **Impact:** anyone can zero or
inflate stock for all products. **Fix:** revoke from `anon`/`authenticated`; call only from the
server-side order transaction (service role) and admin path with a role check.

### SA-06 — Voucher abuse (High, live-verified)
`supabase/migrations/20260602000000_voucher_use_rpc.sql:18` grants `increment_voucher_use` to `anon`.
Vouchers are validated in the browser (`src/api/vouchers.ts`, `src/routes/checkout.tsx:194`).
**Fix:** validate + consume inside the order transaction; revoke the public grant.

### SA-07 — No payment webhook (High)
No `payment_intent.succeeded` handling anywhere (`grep webhook|constructEvent` → none).
`StripePaymentWrapper.tsx:88-91` calls `updateOrderStatus(orderId, "processing")` from the browser;
customers lack UPDATE rights, so this silently fails (paid orders stay "pending") — or, if it
succeeded, would let customers mark orders paid. **Fix:** `/api/stripe-webhook` verifying the Stripe
signature, idempotent update of `payment_status` / `paid_at`.

### SA-08 — Non-atomic order creation (High)
`src/api/orders.ts:281-347`: stock decrement → order insert → items insert → voucher RPC, each a
separate request; compensation is best-effort. `:384-443` falls back to a local-storage "order"
on DB failure (customer sees success, shop never receives it). **Fix:** one Postgres function in a
single transaction; remove the silent fallback when Supabase is configured.

### SA-09 — Public PCB file bucket (Medium)
`src/lib/pcb-upload-api.ts:35-38` creates bucket `pcb-files` with `public: true`. Customer Gerber/BOM
files are their IP. **Fix:** private bucket + short-lived signed URLs for staff.

### SA-10 — No rate limiting on public endpoints (Medium)
`src/server.ts:93-97`. 50 MB uploads (`pcb-upload-api.ts:1`, `gerber-analyze-api.ts:3`) and lead
forms accept unlimited requests. **Fix:** Cloudflare rate-limiting rule or Turnstile on forms/uploads.

### SA-11..SA-14
See table. SA-14 note: client guards (`src/hooks/useRole.ts`) are UX only; RLS on `products`,
`site_settings`, `orders` is correct and remains the source of truth.

## Positive observations
- RLS enabled on core tables; `has_role()` handles `super_admin` ⊇ `admin`.
- `requireCustomerEmailActor()` is a correct server-side pattern (verifies JWT with service role, checks `user_roles`).
- Product/settings writes are RLS-protected (verified: anon upsert → `42501`).
- No secrets in the repository (`.env.example` has empty placeholders).
