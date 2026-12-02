# CLAUDE.md — SmartZone.pk implementation guide

Claude is the **implementation engineer**. ChatGPT is the **architect, security auditor and code
reviewer** (see `AGENTS.md`). GitHub is the shared source of truth.

## Hard rules

1. Work only on branch **`feature/smartzone-improvements`**. Never push to or merge into `main`.
2. **Never deploy** (`npm run deploy`, `wrangler deploy`) without explicit approval from the owner in
   the current conversation. Approval for one deploy does not carry over to the next.
3. Never commit secrets (`.env`, service-role keys, Stripe secret keys, tokens). `.env.example`
   holds empty placeholders only.
4. Extend existing modules; do not create parallel duplicates (check `src/lib`, `src/api`,
   `src/components/*` first).
5. Database changes go in a new file under `supabase/migrations/` (timestamped, idempotent:
   `IF NOT EXISTS`, `DROP POLICY IF EXISTS`). One-off data fixes go in `supabase/manual/`.
   The anon key cannot write to the live DB — the owner runs migrations in the Supabase SQL editor.
6. After every task: run the relevant checks, update `docs/PROGRESS.md`, `docs/TASKS.md`,
   `docs/TEST_REPORT.md` (and `docs/SECURITY_AUDIT.md` for security work), list changed files and
   open issues in `docs/CODE_REVIEW.md`, then commit and push to the development branch.

## Stack

| Layer | Tech |
| --- | --- |
| App | TanStack Start (SSR) + TanStack Router file routes (`src/routes`), React 19 |
| Styling | Tailwind CSS 4, shadcn/ui (`src/components/ui`), lucide-react |
| Hosting | Cloudflare Workers (`wrangler.jsonc`), separate inbox worker (`workers/inbox.ts`) |
| Data | Supabase Postgres + Auth + RLS + Storage; Cloudflare KV for the inbox |
| Payments | Stripe (`src/api/stripe.ts`, `src/components/checkout/StripePaymentWrapper.tsx`), COD |

`src/routeTree.gen.ts` is generated — never edit by hand. Do not export non-route values from route
files; shared components live in `src/components`.

## Where things are

- **Catalogue:** built-in TYSH/Tuya list `src/lib/tuya-catalog-data.ts` + hardware `src/lib/mock-catalog.ts`,
  merged with DB `products` in `src/api/products.ts` (DB wins by slug). Images: `src/lib/product-image.ts`,
  clean catalogue photos in `public/product-images/tysh-v2/`.
- **Shop menu taxonomy:** `STORE_NAV` in `src/lib/categories.ts` (only stocked categories);
  `CATEGORY_CATALOG` is the full admin taxonomy.
- **Orders / checkout:** `src/api/orders.ts`, `src/routes/checkout.tsx`, `src/lib/checkout-totals.ts`,
  inventory RPCs in `src/lib/inventory.ts`.
- **Auth / roles:** `src/hooks/useAuth.ts`, `src/hooks/useRole.ts`, `user_roles` table + `has_role()`.
  Server-side staff check: `requireCustomerEmailActor()` in `src/lib/staff-email-actor.ts`;
  bearer token is attached to server-function calls by `src/integrations/supabase/auth-attacher.ts`.
- **Server endpoints:** `src/server.ts` (`/api/inbox`, `/api/pcb-upload`, `/api/gerber-analyze`,
  `/api/lcsc-match`, `/api/inbox-notify`) and `createServerFn` functions in `src/api/*`.
- **PCB:** `src/routes/pcb.tsx`, `src/routes/quote.tsx`, `src/components/pcb/*`, `src/lib/gerber-*`,
  `bom-parse.ts`, `cpl-parse.ts`, `bom-cpl-validate.ts`, `pcb-pricing.ts`, `lcsc-*`. See `docs/PCB_WORKFLOW.md`.
- **Checkout (Phase 1):** browser → `placeOrder` (`src/api/orders.ts`) → server fn `placeOrderSecure`
  (`src/api/checkout.ts`, pricing in `src/lib/checkout-pricing.ts`) → SQL `create_order_secure()`
  (service role only). Card: `createPaymentIntent({ order_id })` → Stripe → `/api/stripe-webhook`.
  Never let the browser send prices or mark orders paid.
- **Server auth:** `requireUser()` / `requireStaff()` in `src/lib/server-auth.ts` for every non-public
  server function or `/api` route.
- **PCB files:** private bucket `pcb-files`; store `pcb-file://` refs (`src/lib/pcb-file-ref.ts`); staff
  download via `getPcbFileDownloadUrl` (signed, 10 min).
- **HTTP caching:** `src/lib/http-cache.ts` (public HTML: 20 s edge TTL; admin/account: no-store).

## Commands

```bash
npm run dev                 # local dev server (Vite)
npx tsc --noEmit -p .       # type-check (baseline: 258 pre-existing errors — compare, don't regress)
npm run lint
npm test                    # unit + SQL (PGlite) tests in tests/*.test.ts
npm run test:gerber         # Gerber analysis smoke test
npm run test:pcb-samples    # BOM / CPL parsing + cross-check
npm run build               # production build (also regenerates sitemap)
```

Type-check rule: the baseline has pre-existing errors. A change is acceptable only if it adds **no
new** errors in the files it touches (compare against `docs/TEST_REPORT.md`).

## Conventions

- Plain, customer-friendly wording in UI (owner is non-technical; avoid "SKU", "CRUD" in admin copy).
- Money is integer PKR (`price_pkr`). Never trust prices or totals sent from the browser.
- Every server function that reads or changes private data must verify the caller server-side.
- Windows dev machine; Git Bash quirks: leading `/` args become Windows paths; `sleep` is blocked.

## Environment (server secrets — set in Cloudflare, never commit)
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (orders, PCB files, staff checks),
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (card payments), Resend / LCSC keys as in `.env.example`.
