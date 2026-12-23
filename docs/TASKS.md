# Tasks

Status: Planned · In progress · Ready for review · Changes requested · Awaiting owner · Done
Lifecycle and rules: `AGENTS.md`. Findings: `docs/SECURITY_AUDIT.md`.

## Phase 0 — Coordination

| ID | Task | Status |
| --- | --- | --- |
| COORD-01 | Inspect repository; create coordination files | Ready for review (`c0e56e8`) |

## Phase 1 — Payment security, transactions, auth & permissions

| ID | Task | Fixes | Commit | Status |
| --- | --- | --- | --- | --- |
| SEC-03 | Server-priced, atomic order creation + stock reservation | SA-02, SA-06, SA-08 | `76d7a6c` | Ready for review → **Awaiting owner: run M1** |
| SEC-02 | Revoke public inventory/voucher RPCs; staff-only stock edits | SA-04, SA-05, SA-06 | `76d7a6c` (M1) | Ready for review → **Awaiting owner: run M1** |
| SEC-04 | Stripe intent from order + signed webhook, no duplicate charges | SA-01, SA-07 | `76d7a6c` | Ready for review → **Awaiting owner: webhook secret** |
| SEC-01 | Staff guard on private server functions | SA-03, SA-11..13 | `f6bc076` | Ready for review |
| SEC-06 | Private PCB files, signed URLs, upload validation, zip limits | SA-09, SA-15..17 | `f6bc076` (M2) | Ready for review → **Awaiting owner: run M2 + file move** |
| PCB-VAL | BOM/CPL validation fixes (duplicates, DNP, coords, rotation, side, units) | — | `82484ca` | Ready for review |
| PCB-BOMCPL | BOM/CPL upload step: EasyEDA UTF-16/TSV, KiCad .pos, parse before upload, no page jump, clearer labels | — | `4169998` | Ready for review (deployed `e0afbf96`) |
| PCB-CARDS | /pcb service cards open the right quote form; professional card design | — | `d0be984` | Ready for review (deployed `38467d33`) |
| PCB-SVC-QUOTES | Design / sourcing / equipment quotes with photo, steps, summary panel, validation; PDF/image + .pos uploads | — | `4700446` | Ready for review (deployed `511b1762`) |
| PRODUCT-EDITOR | Product editor like owner's reference CMS: writing toolbar, lead paragraph, media library + hero image, multi-category, order, advance-payment-only (COD blocked server-side), JSON-LD preview | — | `587b26d` | Ready for review (deployed `59cc3c9d`) |
| TYSH-PHOTOS | Photos for 7 TYSH products with none (incl. tysh-as81 → corrected to TYSH-AS01 Zigbee SOS button) | — | `9c2678d` | Ready for review (deployed `7c35485d`) |
| SHOP-CATEGORIES | Shop By Categories tiles from the menu; all imported categories mapped; GA landing page views | — | `9a6ada3` | Ready for review (deployed `d219a794`; owner to run manual SQL) |
| ZERO-STOCK | Hide "In stock" products with 0 left from the shop; On demand stays visible; Out of stock on direct links; checkout refuses; admin "Hidden · 0 stock" hint | — | `9fd8769` | Ready for review (deployed `b2dabbda`) |
| INBOX-ATTACHMENTS | Email attachments saved and shown in Admin Inbox (Open / Download, staff-only) | — | `addf94d` | Ready for review (deployed: site `432352fc`, inbox worker `25d6161c`) |
| SHOP-16 | Shop menu = owner's 16 categories; everything else hidden (not deleted, stock untouched); admin "Hidden · not in menu" hint | — | `ee5b73a` | Ready for review (deployed `432352fc`) |
| ADMIN-MESSAGES | Admin PCB quotes: tidy sections, all files downloadable, progress, private note; fixed broken email subjects; checkout sign-in return address | — | (this commit) | Ready for review (deployed `1b39c808`, inbox `a77a4893`) |
| ADMIN-PAGER | Admin Products page arrows centred; WhatsApp bubble never on admin / seller pages | — | (this commit) | Ready for review (deployed `13c48182`→`1b39c808`) |
| STORE-IMPROVEMENTS | New home banners / promos / solutions; brands with products only; fake ratings removed; Order on WhatsApp; Zigbee gateway hint; Google Shopping feed; new-order + low-stock email; copy outside photos to our storage | SA-19 | (this commit) | Ready for review — **not deployed** |
| INCIDENT-OLD-MAIN | Old `main` auto-deployed by Cloudflare on 2026-12-11; rolled back to `432352fc` | — | — | Fixed — **owner: change Cloudflare build branch / disconnect GitHub** |
| HOME-MIX | Home page shows a mix of all product types, rotates every 3 hours, adds New Arrivals | — | `cca37be` | Ready for review (deployed `d219a794`) |
| MENU-PHOTOS | Photos for the new menu categories | — | `ca2605f` | Ready for review (deployed `133ecba9`) |
| PRODUCT-VIEWS | Views / people / from-Google per product + top 20/30 products page | — | `ca2605f` | Ready for review (deployed `133ecba9`) |
| QUICK-EDIT | Change price, stock and stock status directly in the product list | — | `ca2605f` | Ready for review (deployed `133ecba9`) |
| CATEGORY-FIX | 31 products with off-menu categories moved into menu categories; new CCTV / NVR / Arduino / sensor-module / timer menu items | — | this commit | Ready for review (deployed `a9867e94`; owner to run manual SQL) |
| SEO-SCORE | Admin SEO score reacts properly to the product title (short/generic titles, long-name shortening, auto counters) | — | this commit | Ready for review (deployed `125ce29f`) |
| PRODUCT-AUTOPRICE | "Source & automatic price" (supplier URL + margin, daily refresh) | — | — | Awaiting owner decision |
| SEC-05 | Permission matrix review incl. vendor scope; hide voucher list | SA-14, SA-18 | — | Ready for review |
| SEC-07 | Per-visitor rate limiting on public POST endpoints (Turnstile later) | SA-10 | `ca2605f` | Ready for review (deployed `133ecba9`) |
| SEC-08 | Two-session concurrency test of last-unit checkout on staging DB | — | — | Planned |

M1 = `supabase/migrations/20261202010000_secure_checkout_payments_inventory.sql`
M2 = `supabase/migrations/20261202020000_private_pcb_files.sql`

### Release checklist for Phase 1 (owner)
1. Supabase → SQL Editor: run **M1**, then **M2** (both idempotent).
2. Cloudflare Worker secrets: confirm `SUPABASE_SERVICE_ROLE_KEY`; add `STRIPE_WEBHOOK_SECRET`
   (only if card payments are enabled).
3. Stripe Dashboard → Webhooks → `https://smartzone.pk/api/stripe-webhook`, events
   `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`.
4. `node scripts/migrate-pcb-files.mjs` (dry run) → `--apply`.
5. Approve deploy. **Deploy the code and run M1 together**: the new checkout needs M1, and the old
   live checkout breaks once M1 revokes the browser's stock/voucher functions.
6. Smoke test: COD order, card order (test mode), cancel → stock restored, PCB upload → admin download.

Phases 2–10: see `docs/IMPLEMENTATION_PLAN.md`.
