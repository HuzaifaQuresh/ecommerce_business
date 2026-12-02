# Tasks

Status: Planned · In progress · Ready for review · Changes requested · Awaiting owner · Done
Lifecycle and rules: `AGENTS.md`. Findings: `docs/SECURITY_AUDIT.md`.

## Phase 0 — Coordination

| ID | Task | Status |
| --- | --- | --- |
| COORD-01 | Inspect repository; create coordination files (CLAUDE.md, AGENTS.md, docs/*) | Ready for review |

## Phase 1 — Payment security, transactions, auth & permissions

| ID | Task | Fixes | Depends on | Status |
| --- | --- | --- | --- | --- |
| **SEC-01** | Server-side staff guard on all private server functions | SA-03, SA-11, SA-12, SA-13 | — | **Planned — next** |
| SEC-03 | Server-side order creation in one DB transaction | SA-02, SA-06, SA-08 | SEC-01 | Planned |
| SEC-02 | Revoke public inventory/voucher RPC grants | SA-04, SA-05, SA-06 | SEC-03 | Planned |
| SEC-04 | Stripe PaymentIntent from order id + signed webhook | SA-01, SA-07 | SEC-03 | Planned |
| SEC-05 | Permission matrix review (admin / super_admin / vendor; server + RLS) | SA-14 | SEC-01 | Planned |
| SEC-06 | Private PCB file bucket + signed URLs for staff | SA-09 | SEC-01 | Planned |
| SEC-07 | Rate limiting / Turnstile on public endpoints | SA-10 | — | Planned |

Phases 2–10: see `docs/IMPLEMENTATION_PLAN.md`; tasks are broken down when Phase 1 exits.

---

## SEC-01 — Server-side staff guard on private server functions (prepared)

**Problem.** Several `createServerFn` functions return or change private data without checking the
caller. The browser attaches the Supabase bearer token to every server-function call
(`src/integrations/supabase/auth-attacher.ts`, registered in `src/start.ts:74`), but most handlers
never verify it. Most serious: anyone can list, update or delete inbox messages (customer PII).

**Approach.** Generalise the existing, correct pattern in `src/lib/staff-email-actor.ts` instead of
adding a new auth module:

1. In `src/lib/staff-email-actor.ts` extract the token/role lookup into
   `requireStaff(opts?: { superAdminOnly?: boolean }): Promise<StaffActor>`
   - read `Authorization: Bearer …` via `getRequest()`;
   - `supabaseAdmin.auth.getUser(token)` → reject if invalid/expired;
   - load `user_roles`; allow `admin` or `super_admin` (or only `super_admin` when `superAdminOnly`);
   - throw a typed error with a generic message (`"Not authorised"`) — no role/user details leaked.
   Keep `requireCustomerEmailActor()` as `requireStaff()` + the existing `can_send_customer_email` check.
2. Apply the guard:

| Function | File | Guard |
| --- | --- | --- |
| `fetchInboxMessages` | `src/api/inbox.ts:162` | `requireStaff()` |
| `updateInboxStatus` | `src/api/inbox.ts:169` | `requireStaff()` |
| `deleteInboxMessageFn` | `src/api/inbox.ts:179` | `requireStaff()` |
| `updateSiteSurveyFn` | `src/api/inbox.ts:243` | `requireStaff()` |
| `fetchOutboundMailHealth` | `src/api/inbox.ts:157` | `requireStaff()` |
| `getLcscIntegrationStatus` | `src/api/lcsc-admin.ts:12` | `requireStaff()` |
| `fetchTrafficStats` | `src/api/traffic.ts:19` | `requireStaff()` |
| `savePcbPricingRates` | `src/lib/pcb-pricing-store.ts:18` | `requireStaff()` (was email permission — SA-11) |
| `saveServerProductFn` / `deleteServerProductFn` | `src/api/server-products.ts:42,58` | `requireStaff()` |

   Stay public (by design): `submitInboxLead`, `recordVisit`, `getServerProductsFn`,
   `fetchSiteSettingsFn`, `getPcbPricingRates`, `sendSmartZoneRecoveryEmail`, `sendSmartZoneSignupEmail`
   (rate-limited in SEC-07). `createPaymentIntent` is replaced in SEC-04.
   Already guarded: `replyInboxMessageFn`, `forwardSiteSurveyFn`, `sendLcsc*Email`.
3. Admin UI: on "Not authorised" show "Your login expired — sign in again" instead of an empty list
   (`src/routes/admin.inbox.tsx`, `admin.site-survey.tsx`, `admin.analytics.tsx`, `admin.pcb.tsx`,
   `admin.index.tsx`, `src/components/admin/LcscIntegrationCard.tsx`).

**Out of scope.** RLS changes, orders/payments (SEC-03/04), rate limiting (SEC-07).

**Risks.**
- Server-rendered calls carry no bearer token. Confirm none of the guarded functions run in an SSR
  loader (admin routes are client-rendered; HTML for `/admin/*` is `no-store`).
- Requires `SUPABASE_SERVICE_ROLE_KEY` on the Worker (already needed by `replyInboxMessageFn`).

**Acceptance criteria.**
1. Calling each guarded function with no token, an invalid token, or a customer token → rejected.
2. Admin and super_admin can still use Inbox, Site surveys, Analytics, PCB pricing, LCSC card.
3. `submitInboxLead` (contact form, quote form, PCB quote) still works for anonymous visitors.
4. No new TypeScript errors in touched files; `npm run test:gerber` and `test:pcb-samples` pass.

**Tests.**
- New script `scripts/test-server-fn-auth.mjs`: POST/GET each `/_serverFn/<id>` without a token and
  with the anon key as bearer → expect error responses (run against local dev).
- Manual (Playwright with a test admin session): inbox list loads, status change, delete, site
  survey update, analytics traffic card, PCB pricing save.

**Files expected to change.** `src/lib/staff-email-actor.ts`, `src/api/inbox.ts`,
`src/api/lcsc-admin.ts`, `src/api/traffic.ts`, `src/lib/pcb-pricing-store.ts`,
`src/api/server-products.ts`, the admin pages listed in step 3, `scripts/test-server-fn-auth.mjs`, docs.

**Deploy note.** Code-only change, no migration. Needs owner approval to deploy.
