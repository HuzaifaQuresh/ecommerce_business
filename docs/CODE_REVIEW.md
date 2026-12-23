# Code review queue

Protocol: `AGENTS.md`. Claude adds an entry when a task is *Ready for review*; ChatGPT writes findings
below it as **[blocking]** or **[non-blocking]**; Claude replies under each finding with the fix commit.

Entry template:

```
## <TASK-ID> — <title>
- Commits: <from>..<to> on feature/smartzone-improvements
- Changed files: …
- What to review: …
- Tests run: … (see docs/TEST_REPORT.md)
- Known gaps / questions: …

### Review (ChatGPT, <date>)
- [blocking] …
- [non-blocking] …

### Response (Claude, <date>)
- …
```

---

## COORD-01 — Repository inspection and coordination files
- Commits: the commit that adds this file (see `git log -- docs/CODE_REVIEW.md`).
- Changed files: `CLAUDE.md`, `AGENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/TASKS.md`,
  `docs/PROGRESS.md`, `docs/SECURITY_AUDIT.md`, `docs/PCB_WORKFLOW.md`, `docs/CODE_REVIEW.md`,
  `docs/TEST_REPORT.md`. No application code changed.
- What to review:
  1. Severity and correctness of SA-01…SA-14 in `docs/SECURITY_AUDIT.md`.
  2. Phase 1 task order and dependencies (`docs/TASKS.md`, `docs/IMPLEMENTATION_PLAN.md`):
     SEC-01 → SEC-03 → SEC-02 / SEC-04.
  3. SEC-01 design: generalise `requireCustomerEmailActor()` into `requireStaff()`; list of guarded vs
     intentionally public server functions.
- Questions for the architect:
  - SEC-03: price source of truth is the merged catalogue (built-in TS list + DB). Should we first move
    the built-in TYSH catalogue into the `products` table so a pure Postgres transaction can price
    orders, or compute prices in the Worker and pass verified lines to a service-role-only
    `create_order` function?
  - SEC-04: Stripe account currency — confirm PKR card payments are actually enabled on the account.

---

## Phase 1 — Tasks 1–4 (SEC-04, SEC-03, SEC-02, SEC-01, SEC-06, PCB-VAL)
- Commits: `c0e56e8..82484ca` (+ docs commit) on `feature/smartzone-improvements`.
- Migrations (not run): M1 `20261202010000_secure_checkout_payments_inventory.sql`,
  M2 `20261202020000_private_pcb_files.sql`.
- Tests: `npm test` 43/43, `test:gerber`, `test:pcb-samples`, build OK, lint clean on changed files
  (details `docs/TEST_REPORT.md`).
- Architect question from COORD-01 answered by implementation: prices are computed in the Worker
  (catalogue = built-in TS list + DB) and passed to a **service-role-only** SQL function that re-checks
  arithmetic, locks rows and writes atomically. Moving the built-in catalogue into Postgres is a
  later option, not required for integrity.

**Please review in particular**
1. `create_order_secure()` (M1): lock order (voucher row, then inventory rows sorted by slug), the
   on-demand rule (stock 0 → order accepted without reservation; 0 < stock < qty → reject), idempotency
   lookup before locks, `SECURITY DEFINER` + `search_path`, grants.
2. Trust boundary in `src/api/checkout.ts`: catalogue lookup via `fetchProducts()` (storefront-visible
   products only), DB-only vouchers, totals via `computeServerTotals`. Is re-checking totals in SQL
   sufficient given the function is service-role only?
3. Stripe (`src/api/stripe.ts`): intent reuse rules, idempotency key includes amount, cancel of a losing
   concurrent intent; webhook decision table (`src/lib/payment-verification.ts`). Should `amount_received`
   vs `amount` matter for partial captures? (We only use automatic capture.)
4. `requireStaff()` vs `requireCustomerEmailActor()` — two similar helpers; OK to keep both for now?
5. PCB refs (`src/lib/pcb-file-ref.ts`): accepting legacy `…/object/public/<bucket>/pcb-quotes/…`
   URLs from the public form (converted to refs) — acceptable, or reject outright?
6. Validation semantics (PCB-VAL): qty ≠ designator count now fails; missing side column = warning
   (assume top); `NC` treated as DNP value.

**Known gaps / risks**
- Deploy + M1 must happen together (old checkout breaks after M1; new checkout needs M1).
- `release_order_stock()` uses `auth.role()`; verify on Supabase that service-role calls report `service_role`.
- No rate limiting yet (SEC-07); vouchers list still public (SA-18, SEC-05).
- Concurrency verified by design only (single-connection PGlite) — SEC-08.

---

## SEC-05 — Permission matrix and voucher privacy
- Changed files: `src/api/vouchers.ts`, `src/routes/products.$slug.tsx`,
  `supabase/migrations/20261202180000_sec05_permission_matrix.sql`,
  `tests/sec05-permissions.sql.test.ts`, `docs/*`.
- What to review:
  1. Public voucher enumeration is removed; checkout validation is a server function.
  2. Migration removes public voucher table privileges and replaces public/staff policies.
  3. Vendor RLS limits product, order, and order-item access to the vendor's own shop.
- Tests: `npm test` 44/44; focused SEC-05 migration test passes twice; changed TypeScript lint passes.
- Known gaps: migration and deployment await owner approval; SEC-07 and SEC-08 remain open.

---

## Dashboard UX polish
- Changed files: `src/components/dashboard/StatCard.tsx`, `src/components/site/PageLayout.tsx`,
  `src/routes/admin.index.tsx`, `src/routes/admin.orders.index.tsx`,
  `src/routes/admin.vouchers.tsx`, `src/routes/vendor.index.tsx`, `docs/*`.
- What to review:
  1. KPI cards show explicit loading placeholders instead of zero values.
  2. Voucher and order views provide loading and empty states.
  3. Existing mobile card and desktop table patterns remain intact.
- Tests: changed dashboard lint passes; `npm run build` passes; `npm test` 44/44.

---

## PCB-BOMCPL — BOM / CPL upload step
- Changed files: `src/lib/text-table.ts` (new), `src/lib/bom-parse.ts`, `src/lib/cpl-parse.ts`,
  `src/lib/pcb-file-ref.ts`, `src/lib/pcb-upload-api.ts`, `src/components/pcb/PcbInstantCalculator.tsx`,
  `src/components/pcb/PcbOrderWizard.tsx`, `tests/bom-cpl-formats.test.ts`, docs.
- What to review: UTF-16 detection in `sniffMatchesExtension` (still rejects HTML/binary); upload head
  read grew 8 → 64 bytes; delimiter detection (tab wins so "C1,C2" cells stay intact); KiCad .pos parsing.
- Known gaps: comma decimal ("12,5") in semicolon CPL files is not converted; not deployed.

---

## SEO hardening
- Changed public SEO metadata, private-route indexing, sitemap generation, discovery files, and tests.
- Review: private routes must remain `noindex,nofollow`; canonical links must remain on `smartzone.pk`;
  quote-only products must not emit `Offer` JSON-LD; sitemap must exclude filter-only redirect URLs.
- Tests: 6 SEO tests pass; full suite 50/50; production build passes.

---

## SEC-07 — Rate limiting on public endpoints
- Changed files: `src/lib/rate-limit.ts` (new), `wrangler.jsonc`, `src/server.ts`, `src/start.ts`,
  `tests/rate-limit.test.ts` (new), docs.
- What to review: key is `cf-connecting-ip` (then first `x-forwarded-for`); fail-open on missing/erroring
  binding is deliberate; only POST is limited; limits are per Cloudflare location (binding semantics), so
  they are approximate, not exact global counts.
- Known gaps: no Turnstile; recovery/signup email server functions not limited; not deployed.

---

## PCB-CARDS — /pcb service cards
- Changed files: `src/routes/pcb.tsx`, `src/components/pcb/PcbDesignServiceCards.tsx`, docs.
- What to review: large cards changed from `<article role="button">` + navigate("fabrication") to
  `<Link to="/quote" search={{ service }}>` (correct form, hover preload, open-in-new-tab works);
  removed the unused `handleServiceCardClick`; `CARD_ACCENT` now a background colour for the top strip.
- Known gaps: not deployed.

---

## PCB-SVC-QUOTES — service quote pages
- Changed files: `src/components/pcb/ServiceQuoteLayout.tsx` (new), `src/components/pcb/PcbInstantCalculator.tsx`,
  `src/components/pcb/PcbOrderWizard.tsx` (optional `steps` prop), `src/lib/pcb-file-ref.ts`,
  `src/lib/pcb-upload-api.ts`, `tests/pcb-upload-types.test.ts` (new), docs.
- What to review: upload allow-list now includes `pos`, `pdf`, `png`, `jpg/jpeg` with magic-byte checks;
  PDF/images are refused unless `upload_type=project_docs`; files stay in the private bucket.
  `projectDocsFile` is shared by the design and equipment forms.
- Known gaps: not deployed; real upload to storage not exercised in the test (intercepted).

## PRODUCT-EDITOR — admin product editor sections
- Changed files: `src/routes/admin.products.tsx`, `src/components/admin/RichContentEditor.tsx` (new),
  `src/components/admin/MediaLibrary.tsx` (new), `src/components/admin/ProductCategoriesPanel.tsx` (new),
  `src/routes/admin.media.tsx` (new), `src/routes/admin.tsx` (menu), `src/components/admin/ProductSeoPanel.tsx`,
  `src/components/admin/ProductDetailsFaqPanel.tsx`, `src/lib/product-editorial.ts` (media/commerce fields,
  parser: quote/code/hr/table), `src/components/product/ProductRichText.tsx`, `src/lib/seo.ts`
  (`productPageStructuredData`), `src/routes/products.$slug.tsx`, `src/api/products.ts`
  (extra categories, sort order, `advance_only`), `src/api/checkout.ts` + `src/lib/checkout-pricing.ts`
  (COD refused for advance-only), `src/routes/checkout.tsx`, `tests/product-editor-content.test.ts` (new).
- What to review: COD check uses the server catalogue (`fetchProducts` → `advance_only`), not the browser;
  rich text stays Markdown-lite rendered as React text (links still pass `isSafeHref`); media library
  lists the public `product-images` bucket (existing public SELECT policy) and uploads through
  `uploadImageBlob` (authenticated insert policy).
- Known gaps: not deployed; "Source & automatic price" not built; the writing box shows formatting marks
  while typing (Preview shows the final look); media library lists the 8 newest folders × 200 files.

## SEO-SCORE — admin SEO score follows the product title
- Changed files: `src/lib/product-editorial.ts` (`analyzeProductSeo` gets `productTitle`; short-name and
  generic-meta checks; `suggestSeoTitle` shortens long names with `clipWords`),
  `src/components/admin/ProductSeoPanel.tsx` (passes the product title; counters show auto length),
  `tests/product-seo-score.test.ts` (new).
- What to review: storefront `<title>` for products with names over ~48 characters now ends at a whole
  word + "| SmartZone" instead of "…" (same `resolveProductSeo` path); custom SEO titles are scored as before.
- Known gaps: saving in the signed-in admin editor not re-tested live (needs owner login).

## CATEGORY-FIX — products in off-menu categories
- Changed files: `src/lib/categories.ts` (menu items, labels, `CATEGORY_FIXES`, `normalizeProductCategory`,
  removed Electrical Parts → breakers filter), `src/api/products.ts` (`normalizeDbProduct` uses it),
  `supabase/manual/2026-12-07_fix_product_categories.sql` (new), `tests/product-categories.test.ts` (new).
- What to review: mapping is display-only until the manual SQL runs; admin list still shows old names
  until then. Sensor rows with "module/arduino/HC-SR/DHT/MQ" in the title go to Sensor Modules.
- Known gaps: new menu tiles (CCTV, NVR, Arduino, etc.) show a generic icon until photos are picked.

## MENU-PHOTOS / PRODUCT-VIEWS / QUICK-EDIT — 2026-12-08
- Changed files: `src/lib/categories.ts` (menu tile images), `public/product-images/menu/*.webp` (new),
  `src/lib/traffic-store.ts` (per-product counts, `productSlugFromPath`, `loadProductViewStats`),
  `src/api/traffic.ts` (`fetchProductViewStats`, staff only; `recordVisit` validator),
  `src/components/site/TrafficBeacon.tsx` (browser id, Google referrer on landing page),
  `src/lib/top-products.ts` (new, ranking), `src/routes/admin.top-products.tsx` (new),
  `src/routes/admin.tsx` (menu), `src/components/admin/ProductQuickEdit.tsx` (new),
  `src/routes/admin.products.tsx` (`quickUpdate`, list cells), `src/env.d.ts` (KV put options),
  `tests/product-views.test.ts` (new).
- What to review: view stats are read only through `requireStaff()`; product slugs are validated and
  capped at 3000 distinct; KV counters are read-modify-write (same as the existing tracker, so rare
  simultaneous visits can lose a count); quick edit writes through the signed-in admin's Supabase
  session (RLS), same path as the editor.
- Known gaps: Google Analytics not installed (needs Measurement ID); Search Console data is
  not shown in admin; NEMA 17 product photo is wrong.

## HOME-MIX — home page product mix
- Changed files: `src/lib/home-featured.ts` (seeded rotation, group mix, `buildHomeSections`),
  `src/api/products.ts` (`fetchHomeProducts` returns sections), `src/routes/index.tsx` (New Arrivals section,
  seed in query key), `tests/home-sections.test.ts` (new).
- What to review: seed comes from a 3-hour Pakistan-time window, computed in the loader and reused by the
  client query key, so SSR and hydration agree; built-in items saved in admin are not treated as new.
- Known gaps: rotation is time-based, not per visitor.

## SHOP-CATEGORIES — tiles, imported categories, GA landing view
- Changed files: `src/lib/categories.ts` (menu items/labels/photos, `CATEGORY_FIXES`, sensor split,
  keyword fallback, admin taxonomy), `src/lib/home-showcase.ts` (`buildShopCategoryTiles`),
  `src/components/site/HomeShowcases.tsx`, `src/components/site/GoogleAnalytics.tsx`,
  `public/product-images/menu/*` (5 new), `supabase/manual/2026-12-08_fix_product_categories.sql` (new;
  12-07 file removed), tests.
- What to review: admin-saved tile labels for menu categories are replaced by menu labels (consistency);
  admin photos are kept only when the tile label equals its category. Keyword fallback only applies to
  names not in `CATEGORY_FIXES`.
- Known gaps: Motors has no menu photo (NEMA 17 photo is wrong); the Water Level Indicator 4 Level
  product photo shows another seller phone number.

## ZERO-STOCK — hide sold-out "In stock" products
- Changed files: `src/lib/storefront-visibility.ts` (`isSoldOutInStock`), `src/api/products.ts`
  (fetchProducts / fetchHomeProducts / fetchRelatedProducts filter after live stock is applied;
  fetchProductBySlug no longer turns 0-stock into on demand), `src/components/product/ProductPurchasePanel.tsx`
  ("Out of stock"), `src/routes/checkout.tsx` and `src/lib/checkout-pricing.ts` (refuse sold-out),
  `src/routes/admin.products.tsx` ("Hidden · 0 stock"), `tests/zero-stock-hidden.test.ts`.
- What to review: the filter runs only when `storefrontOnly !== false`, so admin lists are unaffected;
  checkout's server catalogue is the storefront list, so a sold-out item is refused server-side.
- Known gaps: carts saved before the change still hold sold-out items until checkout tells the customer.

## INBOX-ATTACHMENTS — files attached to inbound email
- Changed files: `src/lib/email-text.ts` (`extractEmailAttachments`, `safeAttachmentName`; attachment
  parts no longer picked as the message text), `src/lib/inbox-attachments.ts` (new, alias-free: types,
  limits, storage keys, preview rule), `src/lib/inbox.ts` (re-export, `attachments` on InboxMessage),
  `src/lib/inbox-store.ts` (delete removes files), `workers/inbox.ts` (store files, list on message,
  names in admin notify mail), `src/api/inbox.ts` (`fetchInboxAttachment`, requireStaff),
  `src/components/admin/InboxAttachments.tsx` (new), `src/routes/admin.inbox.tsx`, `src/env.d.ts`
  (KV binary get/put, list options), `tests/email-attachments.test.ts`.
- Security: bytes only via a staff-checked server function; only PNG/JPEG/GIF/WebP/BMP/PDF can be
  opened in a tab — all other types (HTML, SVG, scripts) are saved as octet-stream so they never run on
  the admin origin. File names are stripped of folders and control characters.
- What to review: KV value limit is 25 MiB (we keep at most 20 MB); downloads go as base64 through the
  server function (about 27 MB response at the limit).
- Known gaps: emails received before deploy have no stored files; files are kept until the message
  is deleted (no expiry).

## SHOP-16 — owner's 16 shop categories, everything else hidden
- Changed files: `src/lib/categories.ts` (`CATALOG_GROUPS`, new `STORE_NAV`, labels, photos,
  `shopCategoryOf`, old-link filters, admin picker values), `src/lib/storefront-visibility.ts`
  (`isInShopCategories` in `isStorefrontListedProduct`), `src/api/products.ts` (`withShopCategory`
  in the merged catalogue and product page), `src/routes/admin.products.tsx` (hint),
  `src/lib/seo-documents.ts` (sitemap categories), `scripts/generate-sitemap.mjs` + `package.json`
  (tsx, skip hidden), `public/product-images/menu/menu-{gas,temp,vibration}.webp`, tests.
- What to review: sensor rules in `SENSOR_SHOP_RULES` are order-dependent (gas before leak,
  leak before water level); `withShopCategory` changes the category shown in storefront data
  (admin editor saving such a product stores the shop category — intended).
- Known gaps: hidden product URLs now return 404 (Google will drop them); old saved home tiles
  for hidden categories are skipped automatically; carts holding hidden items get the
  "out of stock or no longer available" checkout message.

## STORE-IMPROVEMENTS — home content, trust, WhatsApp, feed, alerts, photo copy
- Changed files: `src/lib/home-banners.ts`, `src/lib/home-rotators.ts` (new defaults + legacy
  detection), `src/lib/home-showcase.ts` + `src/components/site/HomeShowcases.tsx` (brands with
  products), `src/components/site/Footer.tsx`, `src/api/products.ts` (rating null),
  `src/routes/products.$slug.tsx` (real review average, gateway hint), `src/routes/pcb.tsx` (fake
  aggregateRating removed), `src/components/product/ProductPurchasePanel.tsx` (Order on WhatsApp),
  new `src/lib/merchant-feed.ts` + `serveMerchantFeed` in `src/lib/seo-documents.ts`, route in
  `src/start.ts` (live entry) and `src/server.ts`, new `src/lib/order-alert.ts`,
  `src/lib/send-admin-email.ts` (`notifyAdmins`), `src/api/checkout.ts` (alert after new order),
  new `src/lib/zigbee-gateway.ts` + `src/components/site/ZigbeeGatewayHint.tsx`, new
  `src/lib/photo-rehost.ts` + `src/api/product-photos.ts` + `src/components/admin/RehostPhotosCard.tsx`
  (on `src/routes/admin.products.tsx`), tests.
- What to review: legacy-content detection only replaces saved home content that exactly matches
  the old defaults; the order alert runs only for a newly created order and is wrapped in
  try/catch; `fetchPublicPhoto` blocks localhost / raw IPs / single-label and .local/.internal
  hosts and re-checks every redirect (DNS names that resolve to private IPs are not checked —
  Workers cannot reach private networks anyway).
- Known gaps: Merchant feed uses slug as id and "identifier_exists no"; WhatsApp alerts to the
  owner need the WhatsApp Business API (email with wa.me links instead).

## ADMIN-PAGER — centred page arrows
- Changed files: `src/routes/admin.products.tsx` (pager layout), `src/components/site/WhatsAppWidget.tsx`
  (returns null on /admin and /vendor paths, in addition to the root layout rule).
- Known gaps: could not reproduce the bubble on a signed-in admin page (no admin login here); the
  widget-level check makes it impossible either way.

## ADMIN-MESSAGES — PCB quote view, header repair, sign-in return address
- Changed files: new `src/lib/pcb-quote-view.ts` (text → sections, all `pcb-file://` refs; customer-typed links ignored), `src/routes/admin.pcb.tsx`, `src/lib/email-text.ts` (`decodeHeaderWords` exported, `repairMojibake`, `readableHeader`), `workers/inbox.ts`, `src/api/inbox.ts` (headers repaired on read), `src/components/auth/RequireAuth.tsx`, `src/hooks/useRole.ts`, `tests/admin-messages.test.ts`.
- What to review: progress + note reuse `updateSiteSurveyFn` (staff-only meta patch); repair only rewrites valid UTF-8 byte runs.
- Known gaps: inbox worker change needs `npm run deploy:inbox` as well as the site deploy.
