# Progress log

Newest first. Each entry: date · task · author · summary · commits · open issues.

## 2026-12-23 · ADMIN-MESSAGES + FLOW-CHECK · Claude
- Owner: PCB quotes / messages / files "not coming" to admin. Checked live end to end: Gerber
  upload, quote submit and Contact Us all save correctly (3 labelled TEST entries left for the owner
  to see and delete). Last real PCB quote was 2026-11-10; nothing is lost in storage (index = 32/32).
- Admin → PCB rebuilt: quotes first (price / LCSC settings folded at the bottom); each quote shows
  Customer, Request, all files (Gerber + BOM + CPL each downloadable — before only the first file),
  Specifications, customer message; Progress (New → Contacted → Quote sent → Order confirmed /
  Closed); private staff note; WhatsApp button opens with a greeting.
- Email subjects / sender names with broken characters ("Weâre") repaired — inbox worker now decodes
  =?charset?…?= properly, and old stored messages are fixed when read.
- Full customer journey checked on live (home, search, 6 categories, product, add to cart, cart,
  checkout, auth, PCB pages, 40 site-wide links). Bug fixed: signed-out checkout sent customers to
  /auth?redirect=/auth, so after signing in they lost checkout — now returns to /checkout (same for
  admin pages).

## 2026-12-15 · ADMIN-PAGER · Claude
- Owner: page arrows on Admin → Products sat bottom-right under the WhatsApp bubble.
- Arrows now centred with "Page X of Y" between them (44 px buttons, extra bottom space on
  mobile); WhatsApp bubble also checks the path itself and never shows on /admin or /vendor.

## 2026-12-15 · STORE-IMPROVEMENTS · Claude
- Owner request: "sab karo / also update the home banners etc" (12-point improvement list).
- Home page: new hero slides (smart home, door locks, sensors, gateway), promo pair (plugs &
  breakers, switches, cameras, sensors) and solutions (whole-home automation, security packages,
  lock installation, gate automation). Saved content that is still the untouched old industrial
  set is replaced automatically; anything the owner edited is kept. Top Brands only lists brands
  that have products in the shop. Footer text matches the shop.
- Fake ratings removed: catalogue placeholder stars and the /pcb 4.9 (42) rating. Product page
  stars come only from real customer reviews.
- Product page: green "Order on WhatsApp" button (site WhatsApp number, message with product,
  quantity, price and link). Zigbee device pages suggest a Zigbee gateway.
- Google Shopping feed at /google-shopping.xml (in-stock products with price and photo; 405 items
  in preview) for Google Merchant Center.
- New-order email to admins with customer WhatsApp link, items and LOW STOCK / SOLD OUT lines
  (3 or fewer left). Never blocks the order.
- Admin → Products: "Copy photos to our storage" card copies product photos hosted on other
  websites (Daraz, digilog.pk, …) into our product-images bucket (staff only; public websites only,
  every redirect re-checked; 8 MB limit; images only).
- Open: owner adds the feed in Merchant Center; owner presses the photo-copy button after deploy.

## 2026-12-15 · INCIDENT-OLD-MAIN · Claude
- Owner report: sign-in not working and products not showing.
- Cause: on 2026-12-11 06:03 UTC a README commit on GitHub `main` triggered a Cloudflare
  auto-deploy (Workers Builds) of `main` — the September 2026 code — as version `d088cd79`.
  Live site lost the new menu / categories / sign-in fixes. Supabase itself was healthy.
- Fix (owner approved): `wrangler rollback 432352fc` (the verified 2026-12-10 build; only docs
  changed on the branch since). Checked live: new menu, Door Sensors 10 products, product page,
  sign-in reaches Supabase (wrong password rejected), 0 page errors.
- Open — owner action: in Cloudflare → Workers → ecommerce-business → Settings → Build, disconnect
  GitHub or set the branch to `feature/smartzone-improvements`; avoid editing `main` on GitHub
  until then, or the old site goes live again.

## 2026-12-10 · SHOP-16 · Claude
- Owner request: keep only these shop categories and hide everything else — Gateways, Smart
  Switches, Smart Door Locks, WiFi / Smart Cameras, Door Sensors, mmWave Presence, Zigbee IR (AC),
  Temperature & Humidity, PIR Motion, Smoke, Gas, Water Tank Level, Smart Circuit Breakers,
  Vibration, Water Leak, Smart Plugs.
- `STORE_NAV` is now these 16 categories in 3 groups (Smart Home, Smart Sensors, Smart Cameras);
  the old menu is kept as `CATALOG_GROUPS` (what `normalizeProductCategory` returns).
- New `shopCategoryOf(category, title)` files each product under a shop category (sensors split
  by name; IR remotes out of Gateways; plugs / power strips out of Sockets) or `null` = hidden.
  `isStorefrontListedProduct` hides `null` products everywhere (shop, home, search, related,
  product page 404, checkout, sitemap). Stock numbers are NOT changed — hiding is reversible.
- Result on live data: 407 products shown in the 16 categories, 249 hidden (wall sockets,
  thermostats, curtains, control panels, video doorbells, CCTV/NVR, Arduino/Raspberry Pi/parts,
  tools, alarm kits, sirens, soil/rain/air-quality monitors, …).
- Admin product list marks hidden ones "Hidden · not in menu"; picking a shop category in the
  editor brings a product back. New menu photos: gas, temperature, vibration.
- Build sitemap now runs with tsx and skips hidden built-in products (466 → 332 URLs); live
  sitemap category links follow the new menu.
- Deployed with owner approval (REL-17): site `432352fc`, inbox worker `25d6161c` (also ships INBOX-ATTACHMENTS).

## 2026-12-09 · INBOX-ATTACHMENTS · Claude
- Owner report: files customers attach to emails sent to info@ do not show in Admin Inbox.
- Cause: the email worker (`workers/inbox.ts`) kept only the message text and dropped every file.
- Now each attached file (PDF, photo, Excel, ZIP, ...) is saved privately in inbox storage and listed
  on the message with Open (photos / PDF) and Download buttons; the thread list shows "File attached".
- Files over 20 MB are listed but not kept ("open the Gmail copy"); the Gmail forward still gets everything.
- Download is staff-only (`fetchInboxAttachment`); deleting a message also deletes its files.
- Emails received before this change cannot get their files back (open the Gmail copy).
- Needs two deploys when approved: site (`npm run deploy`) and email worker (`npm run deploy:inbox`).

## 2026-12-08 · ZERO-STOCK · Claude
- Owner request: products with zero stock should not show on the site; "On demand" products should still show.
- "In stock" products with 0 left are now hidden from the shop list, categories, home page, search and
  related products (new `isSoldOutInStock` in `src/lib/storefront-visibility.ts`). Before, they were
  silently turned into "on demand" and stayed visible and orderable.
- "On demand" / "Coming soon" products stay visible whatever their stock.
- Old direct links still open and show "Out of stock" with the cart buttons disabled.
- Checkout refuses sold-out items with "… is out of stock" (browser check and server check).
- Admin product list shows "Hidden · 0 stock" so the owner knows why an item is not on the site.
- Live data at the time: 2 products affected (creality-ender-3-v3, tysh-cm06).
- Deployed with owner approval: version `b2dabbda` (REL-16).

## 2026-12-08 · SHOP-CATEGORIES · Claude
- Owner report: "Shop By Categories" tiles do not show matching products.
- Causes: (1) saved tiles were 15 smart-home only, some pointing at the wrong products ("Timer Switches" →
  smart wall switches) or duplicating each other (Wireless CCTV = Smart Security Cameras, Lights & Sensors =
  Tuya Smart Sensors); (2) a new import added ~50 category names that are not in the menu — 147 of 254
  database products were in no menu category (e.g. CCTV Cameras page was empty).
- Fix: tiles are built from the shop menu (`buildShopCategoryTiles`): menu names and photos, only
  categories with products, groups interleaved, duplicates dropped. `CATEGORY_FIXES` covers every
  imported name; sensors are split by product name (smart vs. Arduino module); unknown future names
  fall back to keywords. New menu items: Smart Lighting, Water Level Controllers, Components &
  Prototyping, Industrial Controls, Tools & Soldering (with photos); labels Sensors & Alarms, Timers &
  Electrical, Meters & Testers, Power Supplies & Adapters. All 254 DB products now in a menu category.
- Google Analytics: the saved GA4 ID was loaded after the first page view fired, so landing pages
  were never counted; the landing page view is now sent once gtag loads.
- `supabase/manual/2026-12-08_fix_product_categories.sql` (173 products, replaces the 12-07 file).
- Deployed with owner approval (version `d219a794`).

## 2026-12-08 · HOME-MIX · Claude
- Owner report: the home page always shows the same type of products and does not update.
- Cause: `pickHomeFeaturedProducts` always took the first item of 9 smart-home categories (16 cards, all
  Tuya); hot selling / brands were picked from those same 16.
- Fix (`src/lib/home-featured.ts`, `fetchHomeProducts`, `src/routes/index.tsx`): sections built by
  `buildHomeSections` — Featured (admin-featured first, then a mix across Smart Home / Cameras /
  Electronics / Industrial), new **New Arrivals** (8 newest admin-added products), Just For You (another
  mix), no repeats; order reshuffles every 3 hours (Pakistan time, same on server and browser); hot
  selling / brands / category tiles use a larger pool.
- Deployed with owner approval (version `d219a794`).

## 2026-12-08 · MENU-PHOTOS / PRODUCT-VIEWS / QUICK-EDIT · Claude
- Menu photos: small self-hosted tiles in `public/product-images/menu/` for CCTV Cameras, NVR / DVR
  Recorders, Arduino, Sensor Modules, Power Module and Timers & Protectors (`STORE_NAV_IMAGES`).
  Motors has no tile: the NEMA 17 product's own photo is a building (Unsplash) — needs a real photo.
- Product views: the existing KV visit tracker now also counts, per product page, views (per day and
  all time), different people (long-lived browser id, `traffic:pv:<slug>:<id>`, 1-year TTL) and visits
  that landed straight from a Google search (referrer). New staff page `/admin/top-products`
  ("Product views", Reports): last 7 / 30 days / all time, sort by views / people / from Google / sold,
  top 20 / 30 / 50 / all, search any product; sales from `order_items` (cancelled orders excluded).
  Views from the last 30 days include visits recorded before this change (from page paths).
- Quick edit: price, stock quantity and stock status are edited directly in the admin product list
  (Enter or click away saves, Esc undoes; built-in items get a database row on first change).
- Google: Search Console is already verified (`public/google3ecabf862b86af6c.html`); Google Analytics is
  not installed — needs the owner's Measurement ID.
- Deployed with owner approval (version `133ecba9`).

## 2026-12-07 · CATEGORY-FIX · Claude
- Owner request: fix product categorisation.
- Audit of all 445 built-in + 98 database products: every built-in product's title matches its category;
  31 database products used 20 category names that are not in the shop menu (e.g. "Motion Sensor", "NVR",
  "Timers", "Development Boards"), so no menu category showed them.
- `CATEGORY_FIXES` + `normalizeProductCategory()` in `src/lib/categories.ts`, applied in
  `normalizeDbProduct`: smart sensors → Sensors; Arduino sensor modules (HC-SR501, DHT11, MQ2) → Sensor
  Modules; NVR/DVR → new "NVR / DVR Recorders"; Dahua/Hikvision cameras → new "CCTV Cameras" menu item;
  Arduino boards/kits → Arduino; IR remote → Gateways; timers + voltage protector → "Timers & Protectors".
- Menu: Cameras & Doorbells + CCTV Cameras, NVR / DVR Recorders; Electronics + Arduino Boards & Kits, Sensor
  Modules, Power & Battery Modules, Motors; Industrial & Tools + Timers & Protectors. "Electrical Parts" no
  longer pulls in all circuit breakers.
- `supabase/manual/2026-12-07_fix_product_categories.sql` for the owner to run so the admin list shows the
  same names.
- Deployed with owner approval (version `a9867e94`).

## 2026-12-07 · SEO-SCORE · Claude
- Owner report: the SEO score "doesn't work properly" when typing a product title.
- Cause: the auto SEO title pads any name with "Price in Pakistan | SmartZone", so even a one-letter title
  got full title points; the auto meta description ("Buy X online in Pakistan…") also counted as a good
  summary; long names were cut with "…" and lost the shop name; the counters showed "0 / 60" while an
  auto title was in use.
- Fix (`src/lib/product-editorial.ts`, `src/components/admin/ProductSeoPanel.tsx`): auto titles are judged
  on the product name (under 15 characters → "Product title is too short", half points); a meta built
  from the title alone → "Meta description is generic" (half points); long names shortened at a whole
  word with "| SmartZone" kept, no "…"; counters show the auto length with "(auto)".
- Deployed with owner approval (version `125ce29f`).

## 2026-12-07 · REL-13 · Claude
- Deployed TYSH-PHOTOS with owner approval (version `7c35485d`). Live: tysh-as81 shows the SOS button photo and
  "TYSH-AS01 SOS Alarm Button - Zigbee"; LWB1, S1, S4 and EU05F photos load; / and /products 200.

## 2026-12-07 · TYSH-PHOTOS · Claude
- Owner report: smartzone.pk/products/tysh-as81 "has no product". The page loaded (title, price, cart) but
  had no photo: 7 TYSH catalogue products had neither a clean photo nor a storage packshot
  (AS81, LWB1, EU05F/EU04F/EU03F, S1–S4).
- Cut clean photos from the TYSH 2026 catalogue PDF (pages 13, 38, 40, 54) into
  `public/product-images/tysh-v2/` and added the SKUs to `TYSH_CLEAN_IMAGE_SKUS`.
- "AS81" was a catalogue-reading typo: page 54 shows **TYSH-AS01 SOS Alarm Button, Zigbee $4.3**. Title,
  model, protocol (Zigbee) and description fixed; slug `tysh-as81` kept so existing links still work.
- Deployed in REL-13.

## 2026-12-07 · REL-12 · Claude
- Deployed PRODUCT-EDITOR with owner approval (version `59cc3c9d`). Live: /, /products, product page,
  /products?category=Sensors, /admin/media, /checkout → 200, 0 page errors.

## 2026-12-07 · PRODUCT-EDITOR · Claude
- Admin product editor brought up to the owner's reference layout (WordPress-style CMS):
  - Content tab: "Lead paragraph / summary" box + writing toolbar (Paragraph/Heading 2/3, bold, italic,
    strike, bullet/numbered list, quote, link/unlink, image from media library, table, line, code, clear
    formatting, undo/redo, preview, full screen, word · character count). Stored as Markdown-lite; the
    product page now also renders italic, strike, code, quotes, tables and lines (no raw HTML).
  - Product tab: "Price & availability" (how-the-buy-button-works note, price, old price, stock status,
    stock qty, badge, SKU, brand, **Advance payment only** switch), "More photos" (Photo 2–4 pickers +
    bulk uploader), "Specifications".
  - Side column: Publish box, **Images** (Featured + new **Hero image**), **Product categories**
    (tick several, "Main" marker, add your own category), **Product attributes → Order**.
  - SEO tab: share image picker + "Advanced: structured data (JSON-LD)" preview (same builder the
    product page uses: `productPageStructuredData` in `src/lib/seo.ts`).
  - New admin page **Media library** (`/admin/media`): all uploaded photos, search, upload (WebP), copy link.
- Storefront effects: extra categories list the product in those shop categories; Order sorts shop lists
  (lower first); hero image is the large photo on the product page; advance-only products hide cash on
  delivery at checkout and `placeOrderSecure` refuses COD for them server-side.
- No database migration: new settings live in the existing `products.editorial` JSON.
- Not done (needs owner decision): "Source & automatic price" (daily supplier-price fetch + margin).
- Deployed in REL-12.

## 2026-12-05 · REL-11 · Claude
- Deployed PCB-SVC-QUOTES with owner approval (version `511b1762`). Live: 3 service quote flows pass
  (uploads/inbox intercepted); `/api/pcb-upload` refuses a PDF sent as a BOM (new rule live).
- Open: one run right after deploy logged React error #520 twice; three repeat runs and plain page loads
  were clean — watch for it.

## 2026-12-05 · PCB-SVC-QUOTES · Claude
- /quote for Project Design, Component Sourcing and Equipment Supply now matches the Fabrication quote:
  card photo banner (admin image), numbered step bar, step sections, and a "Request summary" panel with
  submit + WhatsApp, files attached and privacy note (`src/components/pcb/ServiceQuoteLayout.tsx`).
- Required steps are checked before the contact form opens (design: requirements; sourcing: BOM file;
  equipment: quantity). Equipment request can attach a photo / spec sheet.
- Bug fixes: design sketch upload (PDF/PNG/JPG) and KiCad `.pos` CPL uploads were rejected by
  `/api/pcb-upload`. Now accepted, with content checks; PDF/images only as `project_docs`.
- Browser-tested on the production build with uploads and inbox intercepted. Deployed in REL-11.

## 2026-12-05 · REL-10 · Claude
- Deployed PCB-CARDS with owner approval (version `38467d33`). Live check: 4 large cards open the right
  quote forms; 8 service pages 200; 0 page errors.

## 2026-12-05 · PCB-CARDS · Claude
- Bug: all four large /pcb service cards opened the Fabrication quote. Each card is now a real link to its
  own quote form (/quote?service=project_design | fabrication | component_sourcing | equipment_supply).
- Cleaner card design: solid accent strip, even corners, check-mark feature list, clear button, corner labels
  that match the action. Design-service cards: equal heights, icon/badge/title stacked, short tag line,
  "View service" footer, keyboard focus ring.
- Browser-tested on the production build (all 4 clicks land on the right form; 8 service pages 200; 0 errors). Deployed in REL-10.

## 2026-12-05 · REL-09 · Claude
- Deployed SEC-07 with owner approval (version `e0afbf96`). Live check: pages 200; `/api/gerber-analyze`
  returns 429 after the limit.

## 2026-12-05 · SEC-07 · Rate limiting · Claude
- `src/lib/rate-limit.ts`: per-visitor (Cloudflare client IP) limits using Workers Rate Limiting bindings
  declared in `wrangler.jsonc` (`ratelimits`): RL_INBOX 5/min, RL_PCB_UPLOAD 20/min, RL_GERBER_ANALYZE 15/min,
  RL_LCSC_MATCH 20/min. Over the limit → 429 JSON with a plain message and `Retry-After: 60`.
- Applied to POST on `/api/inbox`, `/api/pcb-upload`, `/api/gerber-analyze`, `/api/lcsc-match` in both
  `src/server.ts` and `src/start.ts`. Fails open if the binding is missing or errors (local dev).
- Open: Turnstile on forms; limits on recovery/signup email functions. Deployed in REL-09.

## 2026-12-04 · PCB-DESIGN-SVC · Claude
- New "PCB Design & Engineering Services" section on /pcb with 8 cards (layout, schematic & footprints, SMD selection & BOM, high-speed routing, reverse engineering, Gerber/BOM/CPL files, 3D & 2D drawings, DRC/ERC review), content from the owner.
- Each card opens /pcb-services/<slug> (data in src/lib/pcb-design-services.ts): intro, what we do, process, FAQ, deliverables, tools, design-quote + WhatsApp CTA, link to the Fabrication & Assembly quote; Service/FAQ/Breadcrumb JSON-LD; added to sitemap.
- Browser-tested on the production build; unknown slug returns 404. Not deployed.

## 2026-12-04 · PCB-PARTS-BTN · Claude
- Board preview always shows a "Parts" button (Front & back · Parts · BOM · 3D). Without files it offers Upload BOM / Upload CPL (switches Assembly on and opens the file picker); with a CPL it shows the parts on the board.
- Browser-tested on the production build with owner files. Not deployed.

## 2026-12-04 · PERF-01 · Faster page clicks · Claude
- Router preloads route code + data on link hover / touch (`defaultPreload: "intent"`).
- Product page: product row, stock and built-in catalogue load in parallel; shop/home: catalogue and stock in parallel (stock table read whole instead of a 400-slug URL filter).
- Product gallery no longer calls page-level `scrollIntoView` on open (was ~100 ms forced layout).
- Thin top loading bar (`NavigationProgress`) when a page takes >120 ms.
- Measured (headless Chrome, production build): home→product 550–970 ms → 160–480 ms; product→shop 650–770 ms → 175–370 ms.

## 2026-12-04 · PCB-VIEWS · BOM / CPL / 3D views · Claude
- New `BomPreview` (BOM view: designator, value, footprint, qty, on-board status) under the BOM box, in Component Sourcing, and as a "BOM (N)" tab in the top board preview.
- Top preview tabs: Front & back · BOM · Components · 3D with parts; switches to BOM after a BOM upload and to Components after a CPL upload.
- Empty LCSC price table hidden until live prices are configured.
- Verified in headless Chrome on /quote with owner files: tabs switch correctly, 26/26 placed, 3D shows parts, no console errors.

## 2026-12-03 · PCB-PLACE-3D · Claude
- Main board preview gets a "Components (N)" tab (opens automatically after a CPL upload).
- 3D view shows the parts as bodies sized from footprints (IPC names, 0402–2512 chip codes, SOT/SOD/SOIC, pin headers), top and bottom, rotated per CPL; DNP parts left off.
- Tests 66/66; tsc 259 = baseline; build OK. Not deployed.

## 2026-12-03 · PCB-PLACE · Component placement preview · Claude
- New `CplPlacementPreview` (Top / Bottom tabs, names toggle, tap for details) draws every CPL part on the Gerber board preview with rotation mark; colours: in BOM, not in BOM / off board, do-not-place.
- Pure mapping `src/lib/cpl-placement.ts`: pcb-stackup viewBox + mm/in units, Y flip, bottom mirror, auto-shift when CPL is measured from the board corner.
- Verified on owner files (oledpcbupdateV1): 24 top + 2 bottom parts land on their pads; 0 off board.
- Tests 64/64; tsc 259 = baseline; build OK. Not deployed.

## 2026-12-03 · PCB-BOMCPL-2 · Claude
- Owner file test (Part ID header, "IR SEN" designator): BOM showed LINE2…, CPL had no designators.
- Added "Part ID" / "Ref Des" aliases; designator column guessed from cell contents when the header is unknown.
- Names with a space that are not a designator list ("IR SEN") stay one part.
- Wrong-box guard: a CPL in the BOM box (or a BOM in the CPL box) is refused with a clear message.
- Owner files now: 26 BOM parts, 26 placements, cross-check PASS. Tests 60/60. Not deployed.

## 2026-12-03 · HOME-03 · Claude
- Removed the visible home intro ("SmartZone — Smart Home, CCTV & Electronics in Pakistan" + PCB line) at the owner's request; heading kept as screen-reader / SEO-only `sr-only` H1.
- Lint clean; `npm test` 57/57. Not deployed.

## 2026-12-03 · PCB-BOMCPL · BOM / CPL upload step · Claude
- BOM (Bill of Materials) and CPL (Component Placement List, X/Y) files from EasyEDA/JLCPCB (UTF-16,
  tab-separated), Excel "CSV UTF-8", European semicolon CSV and KiCad `.pos` are now read correctly.
- New shared reader `src/lib/text-table.ts`; BOM column matching fixed ("Manufacturer Part" = part number).
- Upload accepts UTF-16 text and `.pos` (HTML / binary still rejected).
- Files are checked in the browser before upload, so the BOM↔CPL cross-check works even if the cloud copy fails.
- Page no longer jumps back to the Gerber preview after each BOM/CPL upload; progress bar now moves
  Gerber → BOM → CPL → Quote; same file can be re-selected after removing it.
- Labels spell out "Bill of Materials" and "Component placement (X, Y)"; short read summary shown.
- Not deployed — awaiting owner approval.

## 2026-12-02 · GEO brand authority · Claude
- Added a dedicated `/smartzone` SmartZone Pakistan brand page.
- Deployed to Cloudflare at 16:21 UTC and verified `/smartzone`, `/sitemap.xml`, and `/llms-full.txt` with HTTP 200.
- Added exact brand, Islamabad, Pakistan, IoT, and PCB entity facts with Organization, FAQ, and breadcrumb JSON-LD.
- Added `/smartzone` to sitemap and AI discovery files.
- Verification: full suite 50/50; focused SEO suite 6/6; production build passed.

## 2026-12-02 · SEO hardening · Claude
- Pushed commit `cdfe68f` and deployed successfully at 14:36 UTC; live routes include `/sitemap.xml`, `/robots.txt`, and `/llms-full.txt`.
- Added `noindex,nofollow` metadata to Admin, Vendor, Account, Setup, 403, and auth callback routes.
- Removed redirecting category query URLs from the build-time sitemap.
- Fixed quote-only and obsolete product JSON-LD so it does not emit invalid zero-price offers.
- Normalized canonical URLs to the production origin.
- Added `llms-full.txt` discovery file and kept private paths out of crawler discovery.
- Verification: 6 SEO tests pass; full suite is 50/50; production build succeeds.

## 2026-12-02 · Production release preparation · Claude
- GitHub push completed after browser/account credential authorization.
- Deployed the verified build to Cloudflare Workers for `smartzone.pk`; homepage and `/admin` return HTTP 200.
- Supabase owner session ran M1, M2, and M3 in the SQL Editor.
- M1 applied secure checkout, atomic order creation, stock reservation, and public RPC lockdown.
- M2 created private `pcb-files` storage with a 50 MB limit and restricted product-image writes.
- M3 applied staff voucher management and vendor-scoped order/product RLS.
- Verification confirmed `pcb-files.public = false` and all SEC-05 policies exist.
- GitHub push remains blocked by missing Git credential authentication.

## 2026-12-02 · Dashboard UX polish · Claude
- Added shared loading placeholders for dashboard KPI cards and data tables.
- Added clear no-voucher state and loading state to Admin → Vouchers.
- Added loading state to Admin → Orders while preserving mobile cards and desktop table views.
- Preserved the existing dashboard navigation and route structure while making loading feedback consistent.
- Verification: changed dashboard files lint clean; production build succeeds; `npm test` is 44/44.
- Deployment not started. Push and migration/deploy actions still require owner approval.

## 2026-12-02 · SEC-05 · Claude
- Added migration `20261202180000_sec05_permission_matrix.sql` to remove public voucher SELECT access,
  retain staff voucher management, and add vendor-scoped products, orders, and order-item RLS.
- Removed public voucher listing from the product route and moved checkout voucher lookup behind a
  server function backed by the service role.
- Focused migration test passes twice; full suite is 44/44.
- Not deployed or migrated; owner release approval is still required.
- Open: SEC-07 and SEC-08.

## 2026-12-02 · Phase 1 tasks 1–5 · Claude
Commits on `feature/smartzone-improvements`: `76d7a6c`, `f6bc076`, `82484ca`, plus this docs commit.
Nothing deployed; no production migration run.

**Task 1 — Stripe (SEC-04).** Payment amount from the server-priced order; ownership, currency, status
checks; one intent per order (DB + Stripe idempotency key); signed webhook is the only path to "paid".
Files: `src/api/stripe.ts`, `src/lib/stripe-webhook-api.ts`, `src/lib/payment-verification.ts`,
`src/components/checkout/StripePaymentWrapper.tsx`, `StripeCheckoutForm.tsx`, `src/server.ts`, `src/start.ts`.

**Task 2 — Orders & inventory (SEC-03/SEC-02).** `placeOrderSecure` re-prices on the server;
`create_order_secure()` writes order + items + stock + voucher in one transaction with row locks,
non-negative stock, idempotency; `release_order_stock()` for cancel/delete; public RPC grants revoked;
customer insert policies dropped. Files: `src/api/checkout.ts`, `src/lib/checkout-pricing.ts`,
`src/lib/server-auth.ts`, `src/api/orders.ts`, `src/routes/checkout.tsx`, `src/lib/inventory.ts`,
`src/integrations/supabase/types.ts`, migration M1.

**Task 3 — PCB file security (SEC-06 + SEC-01).** Private bucket, no public fallback, random paths,
magic-byte checks, signed staff downloads, legacy-link compatibility, migration script, zip limits,
staff guard on admin server functions, product-images writes limited to admin/vendor.
Files: `src/lib/pcb-upload-api.ts`, `src/lib/pcb-file-ref.ts`, `src/api/pcb-files.ts`,
`src/components/admin/SecurePcbDownload.tsx`, `src/lib/inbox.ts`, `src/lib/inbox-submit-api.ts`,
`src/lib/pcb-inbox-record.ts`, `src/routes/admin.pcb.tsx`, `src/routes/admin.inbox.tsx`,
`src/lib/zip-archive.ts`, `src/api/{inbox,lcsc-admin,traffic,server-products}.ts`,
`src/lib/pcb-pricing-store.ts`, `scripts/migrate-pcb-files.mjs`, migration M2.

**Task 4 — PCB validation (PCB-VAL).** Duplicate BOM refs fail; DNP / non-placement handling;
invalid coordinates, rotation, side; unit conversion; qty vs refs. Files: `src/lib/bom-parse.ts`,
`src/lib/cpl-parse.ts`, `src/lib/bom-cpl-validate.ts`, `src/lib/pcba-markers.ts`,
`src/components/pcb/CplValidationReport.tsx`, `src/lib/lcsc-analyze-api.ts`.

**Tests.** New `npm test` (Node test runner via `tsx`): 43 tests incl. the SQL migration on PGlite.
Dev dependencies added: `tsx`, `@electric-sql/pglite`.

**Open issues.** SEC-05, SEC-07, SEC-08 (see `docs/TASKS.md`); owner release checklist; repository is
public — security docs not pushed until it is private.

## 2026-12-02 · COORD-01 · Claude
- Synced `feature/smartzone-improvements` with the latest site work (fast-forward to `8959c68`, pushed).
  This branch now matches the code currently deployed to smartzone.pk (deploy `27c92530`).
- Inspected repository: routes (56), server functions (22), `src/server.ts` API endpoints (5),
  Supabase migrations (40), PCB modules, checkout/payment path.
- Created coordination files: `CLAUDE.md`, `AGENTS.md`, `docs/IMPLEMENTATION_PLAN.md`, `docs/TASKS.md`,
  `docs/PROGRESS.md`, `docs/SECURITY_AUDIT.md`, `docs/PCB_WORKFLOW.md`, `docs/CODE_REVIEW.md`,
  `docs/TEST_REPORT.md`.
- Security inspection: 14 findings (3 Critical, 5 High, 3 Medium, 3 Low); SA-04 and SA-06 verified on
  the live database with no-op calls.
- Prepared SEC-01 (staff guard on private server functions) — awaiting architect review before coding.
- Open: owner still needs to run `supabase/manual/2026-11-30_fix_title_and_market_prices.sql`.

## Before 2026-12-02 (summary of shipped work, branch history `20b1071..8959c68`)
- PCB page/quote overhaul (front/back + 3D Gerber preview), admin Pages section, CDN cache fixes.
- Admin saves: login refresh before writes, empty stock saves as 0, 20 s edge cache.
- Tuya catalogue repriced (factory × 280 × 1.45 × 1.5), 411 clean catalogue photos, customer-friendly
  descriptions, product card redesign.
- Store navigation: stocked-only categories, mega-menu with photo tiles, shop sidebar, footer,
  IoT Solutions page fixes, friendlier admin wording/actions, brand-first SEO title.
