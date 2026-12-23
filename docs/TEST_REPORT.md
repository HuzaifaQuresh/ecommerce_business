# Test report

Newest first. Record command, result and commit for every task.

## Release — 2026-12-23 (STORE-IMPROVEMENTS follow-ups + ADMIN-PAGER + ADMIN-MESSAGES)

| Check | Command | Result |
| --- | --- | --- |
| Deploy site | `npm run deploy` | PASS — version `1b39c808` (owner approved) |
| Deploy email worker | `npm run deploy:inbox` | PASS — version `a77a4893` |
| Sign-in return | puppeteer on live | /checkout → /auth?redirect=/checkout; /admin, /admin/pcb, /admin/products → own redirect |
| Pages | puppeteer `hyd.cjs` | home, Door Sensors, product, /quote, /cart — 0 page errors; feed 200 |

## ADMIN-MESSAGES — 2026-12-23

| Check | Command | Result |
| --- | --- | --- |
| Live quote flow | puppeteer `pcbform.cjs` on /quote (sample Gerber) | analyse 200, upload 200, /api/inbox 200; saved in KV with file |
| Live contact form | puppeteer `contact.cjs` | saved, toast "Message sent" |
| Inbox storage | wrangler kv (read-only) | 32 msg keys = 32 index entries, none lost |
| Customer journey | puppeteer `flow.cjs` on live | all steps OK except checkout sign-in redirect (fixed) |
| Site links | 40 internal links | all 200 (3 transient 503 from rapid requests, 200 on recheck) |
| Redirect fix | preview | /checkout → /auth?redirect=/checkout; /admin/products → redirect=/admin/products |
| Unit tests | `npm test` (new `admin-messages.test.ts`) | 123/123 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Lint | eslint touched files vs HEAD | no new issues (workers/inbox 4 → 1) |
| Build | `npm run build` | Success |

## ADMIN-PAGER — 2026-12-15

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` | 119/119 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Lint | eslint on touched files | no new issues |
| Build | `npm run build` | Success |

## STORE-IMPROVEMENTS — 2026-12-15

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `store-improvements.test.ts`, `photo-rehost.test.ts`) | 119/119 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 = 262 baseline + lucide-react no-types in the 2 new components; no other new errors |
| Lint | eslint on touched files (CRLF ignored) vs HEAD | no new issues (Footer 35 → 33, admin.products 3 → 3) |
| Build | `npm run build` | Success |
| Preview | puppeteer on `vite preview` / dev server | new hero + solutions on home, no "industrial" text; Zigbee door sensor page: WhatsApp button, gateway hint, no fake stars; /google-shopping.xml 200 XML, 405 items |
| Hydration | dev server, product page | first run showed a hydration error from the WhatsApp button → button now drawn after load; 0 errors after fix |

## Incident — 2026-12-15 (old main auto-deployed)

| Check | Command | Result |
| --- | --- | --- |
| Before | puppeteer `diag.cjs` on smartzone.pk | old menu ("All Departments / Development Boards"), Door Sensors 0 products |
| Rollback | `wrangler rollback 432352fc` | SUCCESS — 100% traffic |
| After | puppeteer `diag.cjs` | /, /products (24), Door Sensors (10), /products/tysh-aw34, /auth — new menu, 0 page errors |
| Sign-in | puppeteer `signin.cjs` (made-up account) | request reaches Supabase, rejected with 400 as expected |

## Release — 2026-12-10 (SHOP-16 + INBOX-ATTACHMENTS)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy (site) | `npm run deploy` | PASS — version `432352fc` |
| Production deploy (email worker) | `npm run deploy:inbox` | PASS — version `25d6161c` |
| Live pages | curl /products/tysh-aw34, tysh-aw61, tysh-uk02; menu-gas.webp; sitemap | 200, 200, 404 (hidden), 200; sitemap 332 URLs |
| Live tiles | puppeteer `tiles.cjs` on smartzone.pk | 16 tiles; Door Sensors / Smart Plugs correct; Arduino empty; 0 page errors |
| Attachments | — | needs a real email with a file to info@ (owner to try) |

## SHOP-16 — 2026-12-10

| Check | Command | Result |
| --- | --- | --- |
| Sorting on live data | tsx over all 656 products (catalogue + DB + stock) | 407 in the 16 categories, 249 hidden; every sensor list reviewed by hand (gas leak ≠ water leak, "No Siren" smoke detector kept) |
| Unit tests | `npm test` (new cases in `product-categories.test.ts`; home tests moved to new menu) | 109/109 PASS |
| Type-check | `npx tsc --noEmit -p .` | 262 (unchanged) |
| Lint | eslint on touched files | no new issues |
| Build | `npm run build` | Success |
| Preview | puppeteer `menu.cjs`, `tiles.cjs` on `vite preview` | 3 menu groups with photos; 16 home tiles; Door Sensors / Gas / Smart Plugs / IR pages correct; Arduino empty; 0 page errors |
| Hidden pages | curl /products/tysh-uk02, creality-ender-3-v3-ke-3d-printer | 404; /products/tysh-aw34 200 |
| Sitemap | `tsx scripts/generate-sitemap.mjs` | 332 URLs (was 466), no hidden products |

## INBOX-ATTACHMENTS — 2026-12-09

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `tests/email-attachments.test.ts`: names incl. RFC 2231 / encoded words, bytes, .txt attachment not used as body, unsafe names) | 107/107 PASS |
| Worker end-to-end | tsx: real `workers/inbox.ts` email() with fake KV — PDF + 300 KB JPG + 21 MB video | body correct; PDF/JPG stored byte-identical; video listed as not stored |
| Worker bundle | `wrangler deploy --dry-run -c wrangler.inbox.jsonc` | OK, 20.6 KiB |
| Type-check | `npx tsc --noEmit -p .` | 262 (was 264 — KV typings fixed 2) |
| Lint | eslint on touched files | no new issues |
| Build | `npm run build` | Success |

## Release — 2026-12-08 (ZERO-STOCK)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `b2dabbda` |
| Live pages | curl smartzone.pk /, /products, /products/creality-ender-3-v3, /products/tysh-cm06 | all 200; sold-out items absent from / and /products; product pages show "Out of stock" |

## ZERO-STOCK — 2026-12-08

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `tests/zero-stock-hidden.test.ts`) | 102/102 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Lint | eslint on touched files | no new issues (CRLF warnings pre-existing) |
| Build | `npm run build` | Success |
| Preview | curl on `vite preview`: /, /products, /products/creality-ender-3-v3, /products/tysh-cm06 | sold-out items absent from / and /products; product pages 200 with "Out of stock" |

## Release — 2026-12-08 (HOME-MIX + SHOP-CATEGORIES)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `d219a794` |
| Live pages | curl /, /products, CCTV Cameras, /admin/top-products, menu tile | all 200 |
| Live home / tiles | puppeteer `home.cjs`, `tiles.cjs` on smartzone.pk | Featured 8, New Arrivals 8, Hot 6, Just For You 8; 32 tiles; Timers / CCTV / Arduino pages correct; 0 page errors |

## SHOP-CATEGORIES — 2026-12-08

| Check | Command | Result |
| --- | --- | --- |
| Mapping | tsx over all 254 DB products | 0 outside the menu; sensor split reviewed by hand |
| Unit tests | `npm test` (new `tests/home-shop-tiles.test.ts`; more cases in `product-categories.test.ts`) | 98/98 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Build | `npm run build` | Success |
| Tiles | puppeteer `tiles.cjs` on `vite preview` | 32 tiles, no duplicates; Timers / CCTV Cameras / Arduino pages show matching products |
| Menu | puppeteer `menu.cjs` screenshots | new items with photos; Motors still without photo |
| Pages | `errs.cjs` /, /products, Smart Lighting, Tool Kits, Water Level Controllers | 0 page errors |

## HOME-MIX — 2026-12-08

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `tests/home-sections.test.ts`: group mix, no repeats, newest first, rotation) | 94/94 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Build | `npm run build` | Success |
| Home page | puppeteer `home.cjs` on `vite preview` | Featured 8, New Arrivals 8, Hot Selling 6, Just For You 8; products from all groups; 0 page errors |

## MENU-PHOTOS / PRODUCT-VIEWS / QUICK-EDIT — 2026-12-08

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `tests/product-views.test.ts`: slug parsing, views/people, Google visits, ranking) | 90/90 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged; `env.d.ts` KV `put` options fixed one old error, new files add the accepted lucide TS7016) |
| Lint | `eslint` on touched files | no new issues |
| Build | `npm run build` | Success |
| Menu tiles | puppeteer `menu.cjs` on `vite preview`: hover each menu group | all 6 new tiles load, 0 page errors |
| New page | GET /admin/top-products on preview | 200 |
| Production deploy | `npm run deploy` | PASS — version `133ecba9` |
| Live checks | curl /, /products, /admin/top-products, /admin/products, menu tile; puppeteer `menu.cjs` on smartzone.pk | all 200; 6 menu tiles load; 0 page errors |
| Not tested | quick edit save and the views page with real data | need the owner's admin login / live KV |

## CATEGORY-FIX — 2026-12-07

| Check | Command | Result |
| --- | --- | --- |
| Catalogue audit | tsx dump of built-in + DB rows, title-vs-category keyword check | built-in clean; 31 DB rows off-menu |
| Mapping | `normalizeProductCategory` over all rows | 31/31 now in a menu category |
| Unit tests | `npm test` (new `tests/product-categories.test.ts`, 4 tests) | 86/86 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged) |
| Build | `npm run build` | Success |
| Production deploy | `npm run deploy` | PASS — version `a9867e94` |
| Live pages | curl /products?category= NVR / DVR Recorders, CCTV Cameras, Arduino, Sensor Modules, Electrical Parts, Tuya Smart Sensors | all 200, expected products present |

## SEO-SCORE — 2026-12-07

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` (new `tests/product-seo-score.test.ts`, 5 tests) | 82/82 PASS |
| Type-check | `npx tsc --noEmit -p .` | 264 (unchanged; only the accepted lucide TS7016 in touched files) |
| Lint | `eslint` on touched files | no new issues (CRLF warnings are from the Windows checkout) |
| Build | `npm run build` | Success |
| Production deploy | `npm run deploy` | PASS — version `125ce29f` |
| Live pages | curl /, /products, /products/tysh-as81, /admin/products | all 200; product page title "Tuya TYSH-AS01 SOS Alarm Button - Zigbee \| SmartZone" |

## Release — 2026-12-07 (TYSH-PHOTOS)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `7c35485d` |
| Live product pages | `pview.cjs` on smartzone.pk: tysh-as81, tysh-lwb1, tysh-s1, tysh-s4, tysh-eu05f… | photos load (ok=true), 0 page errors |
| Live pages | curl / and /products | HTTP 200 |

## TYSH-PHOTOS — 2026-12-07

| Check | Command | Result |
| --- | --- | --- |
| Missing photos found | HEAD each storage packshot for TYSH SKUs without a clean photo | 7 of 18 missing (AS81, LWB1, EU05F…, S1–S4) |
| Product pages | puppeteer `pview.cjs` on `vite preview`: tysh-as81, tysh-lwb1, tysh-s2, tysh-eu05f… | new photos load (ok=true); AS81 title "TYSH-AS01 SOS Alarm Button - Zigbee"; 0 page errors |
| Unit tests / build | `npm test`, `npm run build` | 77/77 PASS / Success |

## Release — 2026-12-07 (PRODUCT-EDITOR)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `59cc3c9d` |
| Live pages | `errs.cjs` on smartzone.pk: /, /products, product page, category, /admin/media, /checkout | all 200, 0 page errors |

## PRODUCT-EDITOR — 2026-12-07

| Check | Command | Result |
| --- | --- | --- |
| Editor components | puppeteer `editor.cjs` on a temporary local harness page (deleted before commit) | toolbar bold/italic (Ctrl+I)/heading/bullet/link/table/line, undo + redo, preview + full screen, word count; categories tick / add / untick-main; media library lists 349 bucket photos and picks one; JSON-LD = Product, BreadcrumbList, FAQPage with SKU; 0 page errors |
| Product page render | same harness | h2 with italic, bold, list link, 2×2 table, line render |
| Unit tests | `npm test` | 77/77 PASS (new `tests/product-editor-content.test.ts`) |
| Type-check | `npx tsc --noEmit -p .` | 264 (vs 262 baseline: only repo-wide lucide-react TS7016 in new files) |
| Lint | eslint changed files (CRLF noise ignored) | 0 errors |
| Build + pages | `npm run build`; `vite preview` → /, /products, product page, /products?category=Sensors, /checkout, /admin/media | Success; 0 page errors; product page JSON-LD has Product + BreadcrumbList |
| Not tested | admin editor save while signed in; checkout with a real advance-only product | needs owner login (anon key cannot write) |

## Release — 2026-12-05 (PCB-SVC-QUOTES)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `511b1762` |
| Live service quotes | puppeteer `svcquote.cjs` on smartzone.pk (upload + inbox intercepted) | 3/3 flows pass, 4 runs; first run logged React #520 ×2, next 3 runs 0 errors |
| Live upload rule | curl PDF with `upload_type=bom` | 400 "PDF and image files can only be attached as a sketch or specification." |
| Live pages | curl `/`, `/pcb`, `/quote`, `/quote?service=project_design` | HTTP 200 |

## PCB-SVC-QUOTES — 2026-12-05

| Check | Command | Result |
| --- | --- | --- |
| Service quote flow | puppeteer `svcquote.cjs` on `vite preview` (upload + inbox intercepted) | Empty submit blocked with step message (3/3); steps advance; modal opens; inbox payload has right service, quantity and attachment (3/3); 0 page errors |
| Layout | screenshots 1366 px and 390 px | photo banner, step bar, summary panel |
| Unit tests | `npm test` | 72/72 PASS (new `tests/pcb-upload-types.test.ts`) |
| Type-check | `npx tsc --noEmit -p .` | 262 (+1 = repo-wide lucide-react TS7016 in new `ServiceQuoteLayout.tsx`); no other new errors |
| Lint / build | eslint changed files + `npm run build` | only pre-existing `no-useless-escape` at pcb-file-ref.ts:17 / Success |

## Release — 2026-12-05 (PCB-CARDS)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `38467d33` |
| Live card clicks | puppeteer `cards.cjs` on smartzone.pk | 4 cards → correct quote forms; 8 service pages 200; 0 errors |

## PCB-CARDS — 2026-12-05

| Check | Command | Result |
| --- | --- | --- |
| Card clicks | puppeteer `cards.cjs` on `vite preview` | 4 large cards → project_design / fabrication / component_sourcing / equipment_supply forms; 8 service pages HTTP 200; 0 page errors |
| Layout | screenshots 1366 px and 390 px | even card heights, no overflow |
| Unit tests | `npm test` | 70/70 PASS |
| Type-check | `npx tsc --noEmit -p .` | 261 (unchanged); only repo-wide lucide-react typing in touched files |
| Lint / build | eslint + `npm run build` | clean / Success |

## Release — 2026-12-05 (SEC-07)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `e0afbf96`, 4 Rate Limit bindings |
| Live pages | curl `/`, `/pcb`, `/quote`, `/products` | HTTP 200 |
| Live rate limit | 22 empty POSTs to `/api/gerber-analyze` | 16 × 400 (normal), then 429 with `Retry-After: 60` and the friendly message |

## SEC-07 — 2026-12-05

| Check | Command | Result |
| --- | --- | --- |
| Unit tests | `npm test` | 70/70 PASS (new `tests/rate-limit.test.ts`: key order, 429 after limit, other IPs unaffected, fail-open, wrangler limits match code) |
| Type-check | `npx tsc --noEmit -p .` | 261 (unchanged from previous commit); no new errors in touched files |
| Lint / Prettier | changed files | clean |
| Production build | `npm run build` | Success |
| Wrangler config | `npx wrangler deploy --dry-run` | 4 Rate Limit bindings listed (5/20/15/20 per 60 s) |

## Release — 2026-12-04 (PCB-PARTS-BTN + PCB-DESIGN-SVC)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `31a98b8a` |
| Live pages | curl `/`, `/pcb`, `/quote`, `/pcb-services/*` | HTTP 200; unknown slug 404; sitemap has 8 service URLs |
| Live browser checks | puppeteer: cards → service page; Parts button → CPL upload | PASS, 0 errors |

## Release — 2026-12-04 (PCB-VIEWS + PERF-01)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `06e30d49` |
| Live pages | curl `/`, `/products`, product, `/pcb`, `/quote` | HTTP 200 |
| Live PCB views (owner files) | puppeteer `/quote` | BOM tab → Components tab, 0 errors |
| Live click timing (warm) | puppeteer nav script | home→product 235–366 ms (was 550–970); product→shop 345–511 ms (was 650–770) |

## PERF-01 — 2026-12-04

| Check | Command | Result |
| --- | --- | --- |
| Click timing live vs new build | puppeteer-core nav script (hover 300 ms / 60 ms) | home→product 550–970 → 160–480 ms; product→shop 650–770 → 175–370 ms |
| Full suite | `npm test` | 66 / 66 PASS |
| Type-check | `npx tsc --noEmit -p .` | 259 = baseline |
| Build | `npm run build` | PASS |

## PCB-VIEWS — 2026-12-04

| Check | Command | Result |
| --- | --- | --- |
| Browser e2e (headless Chrome, dev /quote) | puppeteer-core script with owner Gerber/BOM/CPL | PASS — BOM tab after BOM, Components tab after CPL, 26/26 placed, 3D parts render, 0 console errors |
| Full suite | `npm test` | 66 / 66 PASS |
| Type-check | `npx tsc --noEmit -p .` | 259 = baseline |
| Build | `npm run build` | PASS |

## Release — 2026-12-03 (PCB-PLACE + PCB-PLACE-3D)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `ab660572` |
| Live `/`, `/pcb` | curl | HTTP 200; placement preview code present in live bundle |

## PCB-PLACE — 2026-12-03

| Check | Command | Result |
| --- | --- | --- |
| Placement mapping | `tests/cpl-placement.test.ts` | 4 / 4 PASS |
| Owner board render (sharp PNG) | tsx script | top 24 + bottom 2 parts on pads, 0 outside |
| Full suite | `npm test` | 64 / 64 PASS |
| Type-check | `npx tsc --noEmit -p .` | 259 = baseline |
| Build | `npm run build` | PASS |

## Release — 2026-12-03 (PCB-BOMCPL-2)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `5c1b0a21` |
| Live `/`, `/pcb` | curl | HTTP 200 |
| Live BOM read (owner file) | `POST /api/lcsc-match` | designator = "Part ID"; U1, IR SEN… read correctly |

## PCB-BOMCPL-2 — 2026-12-03

| Check | Command | Result |
| --- | --- | --- |
| Owner BOM + CPL files (Part ID) | tsx script | 26 / 26 rows, validation PASS |
| Full suite | `npm test` | 60 / 60 PASS |
| BOM / CPL samples | `npm run test:pcb-samples` | ALL PASS |
| Type-check | `npx tsc --noEmit -p .` | 259 = baseline, no new errors |

## Release — 2026-12-03 (PCB-BOMCPL + HOME-03)

| Check | Command | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — version `336f9877` |
| Live home / PCB | `curl https://smartzone.pk/`, `/pcb` | HTTP 200; intro text gone, hidden H1 present |

## PCB-BOMCPL — 2026-12-03

| Check | Command | Result |
| --- | --- | --- |
| New format tests | `tests/bom-cpl-formats.test.ts` | 7 / 7 PASS — UTF-16 TSV (EasyEDA), no-BOM UTF-16, UTF-8 BOM, semicolon, KiCad .pos, delimiter detection, upload sniff |
| Full unit + SQL suite | `npm test` | 57 / 57 PASS |
| BOM / CPL samples | `npm run test:pcb-samples` | ALL PASS |
| Gerber analysis | `npm run test:gerber` | PASS |
| Type-check | `npx tsc --noEmit -p .` | 259 before = 259 after; no new errors |
| Lint (changed files) | `npx eslint …` | PASS except pre-existing `no-useless-escape` in `pcb-file-ref.ts:17` |
| Production build | `npm run build` | PASS |

## SEO hardening — 2026-12-02

| Check | Command | Result |
| --- | --- | --- |
| SEO focused tests | `npx tsx --test tests/seo.test.ts` | 6 / 6 PASS |
| Full unit + SQL suite | `npm test` | 50 / 50 PASS |
| Changed SEO lint | `npx eslint ...SEO files...` | PASS |
| Production build | `npm run build` | PASS |
| Sitemap generation | `node scripts/generate-sitemap.mjs` | PASS — 457 URLs, 445 products |
| SEO production deployment | `npm run deploy` | PASS — Cloudflare deployment created at 14:36 UTC |
| Live robots | `curl -I https://smartzone.pk/robots.txt` | PASS — HTTP 200 |
| Live sitemap | `curl -I https://smartzone.pk/sitemap.xml` | PASS — HTTP 200 |
| Live AI discovery | `curl -I https://smartzone.pk/llms-full.txt` | PASS — HTTP 200 |
| GEO brand page | `/smartzone` build + sitemap entry | PASS — sitemap contains 458 URLs, including `/smartzone` |
| GEO production deployment | `npm run deploy` | PASS — live deployment created at 16:21 UTC |

## Production release — 2026-12-02

| Check | Command / action | Result |
| --- | --- | --- |
| Production deploy | `npm run deploy` | PASS — Cloudflare deployment created |
| Homepage | `curl -I https://smartzone.pk/` | PASS — HTTP 200 |
| Admin route | `curl -I https://smartzone.pk/admin` | PASS — HTTP 200 |
| M1 checkout migration | Supabase SQL Editor | PASS — no rows returned |
| M2 PCB storage migration | Supabase SQL Editor | PASS — no rows returned |
| M3 permission migration | Supabase SQL Editor | PASS — no rows returned |
| Private bucket | Supabase verification query | PASS — `pcb-files`, public `false`, 52428800 bytes |
| SEC-05 policies | Supabase verification query | PASS — 5 voucher/vendor/product/order policies found |
| GitHub push | `git push origin feature/smartzone-improvements` | PASS — development branch synchronized |

## Dashboard UX — 2026-12-02

| Check | Command | Result |
| --- | --- | --- |
| Changed dashboard lint | `npx eslint ...dashboard UX files...` | PASS |
| Production build | `npm run build` | PASS |
| Full unit + SQL suite | `npm test` | 44 / 44 PASS |

## SEC-05 — 2026-12-02

| Check | Command | Result |
| --- | --- | --- |
| SEC-05 SQL migration | `npx tsx --test tests/sec05-permissions.sql.test.ts` | PASS — migration ran twice and created voucher/vendor/order policies |
| Full unit + SQL suite | `npm test` | 44 / 44 PASS |
| Changed TypeScript lint | `npx eslint src/api/vouchers.ts tests/sec05-permissions.sql.test.ts` | PASS |
| Type-check | `npx tsc --noEmit -p .` | Repository baseline remains; no separate pass result captured for touched files |

## Phase 1 — 2026-12-02 · commits `76d7a6c`, `f6bc076`, `82484ca`

| Check | Command | Result |
| --- | --- | --- |
| Unit + DB tests | `npm test` | **43 / 43 pass** |
| ↳ checkout pricing | `tests/checkout-pricing.test.ts` | 8 pass — browser prices ignored, merging/limits, unavailable & price-on-request rejected, voucher rules, disabled methods rejected, server totals |
| ↳ payment verification | `tests/payment-verification.test.ts` | 5 pass — paid, duplicate delivery no-op, underpayment / wrong order / wrong intent / currency / method rejected |
| ↳ SQL migration M1 on PGlite (Postgres 16 in-process) | `tests/create-order-secure.sql.test.ts` | 9 pass — migration runs twice (idempotent); atomic create + reservation; idempotency key; oversell → full rollback; on-demand; tampered totals; voucher max uses; release staff-only & idempotent; stock ≥ 0; customer insert policies removed; anon/customer EXECUTE revoked; `upsert_inventory` staff-only |
| ↳ PCB file security | `tests/pcb-file-security.test.ts` | 8 pass — unguessable paths, ref parsing/traversal, legacy URL conversion, foreign links dropped, magic bytes, zip bomb, entry limit, nesting depth |
| ↳ BOM/CPL validation | `tests/bom-cpl-validation.test.ts` | 13 pass — uses `public/pcb-samples` files; duplicates, DNP, non-placement, missing/extra, coordinates, rotation, side, mil/inch, unit hint, qty mismatch |
| Gerber analysis | `npm run test:gerber` | PASS |
| BOM / CPL samples | `npm run test:pcb-samples` | ALL PASS |
| Type-check | `npx tsc --noEmit -p .` | 257 errors vs 258 baseline; no new errors in touched files (only the repo-wide `lucide-react` typing warning in the new `SecurePcbDownload.tsx`) |
| Lint | `npx eslint <changed files>` | 0 errors (Prettier applied to changed files) |
| Production build | `npm run build` | Success (client + SSR) |

### Not covered yet
- True concurrency (two DB sessions buying the last unit) — needs a real Postgres/staging (SEC-08).
- Stripe webhook end-to-end with the Stripe CLI (`stripe listen --forward-to …/api/stripe-webhook`) —
  needs Stripe test keys on a non-production environment.
- Browser e2e of checkout and admin download against a database with M1/M2 applied.

## Baseline — 2026-12-02 · commit `8959c68`

| Check | Command | Result |
| --- | --- | --- |
| Type-check | `npx tsc --noEmit -p .` | 258 errors (pre-existing baseline) |
| Gerber analysis | `npm run test:gerber` | PASS |
| BOM / CPL | `npm run test:pcb-samples` | PASS |
| Live DB grants (no-op calls, anon key) | `decrement_inventory([])`, `restore_inventory([])`, `increment_voucher_use('__no_such_code__')` | All allowed for anon → SA-04 / SA-06 |
| Live DB write protection | anon upsert into `products` / `site_settings` | Blocked (`42501`) |
