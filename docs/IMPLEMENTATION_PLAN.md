# Implementation plan — SmartZone.pk

Owner of this file: ChatGPT (architect). Initial draft by Claude, 2026-12-02 — **awaiting architect review**.
Branch: `feature/smartzone-improvements`. No merge to `main` / deploy without owner approval.

Guiding rules: preserve existing behaviour, extend existing modules, security first, every money /
stock / permission decision made on the server.

## Phase 1 — Payment security, transactions, auth & permissions  ← current
Goal: close Critical/High findings in `docs/SECURITY_AUDIT.md`.
Status 2026-12-02: SEC-01/02/03/04/06 + PCB-VAL implemented and tested (ready for review; migrations
M1/M2 and deploy await owner). Remaining: SEC-05, SEC-07, SEC-08.
- SEC-01 Server-side staff guard on all private server functions (SA-03, SA-11..13).
- SEC-02 Lock down inventory and voucher RPC grants (SA-04..06) — after SEC-03 ships.
- SEC-03 Server-side order creation in one DB transaction (SA-02, SA-06, SA-08).
- SEC-04 Stripe: PaymentIntent from order id + signed webhook (SA-01, SA-07).
- SEC-05 Permission matrix review: admin vs super_admin vs vendor, server + RLS (SA-14).
- SEC-06 Private PCB file storage with signed URLs (SA-09).
- SEC-07 Rate limiting / Turnstile on public endpoints (SA-10).
Exit: all Critical/High fixed and verified by ChatGPT; checkout regression test passes.

## Phase 2 — UI/UX
Consistent design system across storefront, checkout, account, admin, vendor; accessibility
(contrast, focus, labels); mobile checkout; empty/error/loading states; admin copy in plain language.
Builds on work already shipped (product cards, mega-menu, shop sidebar, admin actions).

## Phase 3 — E-commerce & multi-vendor
Vendor onboarding → product approval → vendor-scoped orders/payouts; order lifecycle & returns;
invoices (GST); stock reservations; customer accounts (addresses, re-order). Existing:
`vendor.*` routes, `vendor_provisioning` migrations.

## Phase 4 — AI shopping assistant & intelligent search
Server-side search index (title/specs/category synonyms, Urdu/Roman-Urdu terms), recommendations
(also-bought, same ecosystem), compatibility checks (Tuya/Zigbee gateway required, voltage, door
type for locks). AI assistant uses catalogue data only; prices/stock always from the server.

## Phase 5 — Performance, SEO & testing
Core Web Vitals budgets, image pipeline, structured data audit, Search Console/sitemap, automated
test framework (unit: Vitest; e2e: Playwright smoke for home → product → cart → checkout).

## Phase 6 — PCB design services
Schematic + layout design request flow (requirements form, files, revisions, approvals) on top of
`/pcb` and `/quote`.

## Phase 7 — Gerber / BOM / CPL / drill processing
Extend `src/lib/gerber-analyze.ts`, `bom-parse.ts`, `cpl-parse.ts`, `bom-cpl-validate.ts`:
drill (Excellon) parsing, layer-count/outline/min-trace checks, BOM↔CPL↔footprint matching,
validation report persisted with the quote.

## Phase 8 — Quotation engine & sourcing
Server-side pricing from `src/lib/pcb-pricing.ts` (admin-editable rates), LCSC part matching
(`lcsc-*`), supplier abstraction (LCSC first, more later), quote versioning and expiry.

## Phase 9 — PCB production management
Order states (files approved → fabrication → assembly → QC → shipped), QC checklist + photos,
customer tracking page, staff dashboard in `admin.pcb.tsx`.

## Phase 10 — Integration & regression testing
Full regression suite across shop, checkout/payments, admin, vendor, PCB; security re-test of all SA items.

## Dependencies
SEC-03 → SEC-02 (checkout must stop calling stock/voucher RPCs from the browser before revoking).
SEC-03 → SEC-04 (PaymentIntent needs a server-computed order total).
Phase 5 test framework is pulled forward minimally in SEC-03 (unit tests for price computation).
