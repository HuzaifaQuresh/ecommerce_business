# Test report

Newest first. Record command, result and commit for every task.

## Baseline — 2026-12-02 · commit `8959c68`

| Check | Command | Result |
| --- | --- | --- |
| Type-check | `npx tsc --noEmit -p .` | **258 errors (pre-existing baseline)** — new work must not add errors in touched files |
| Gerber analysis | `npm run test:gerber` | PASS — "Detected 2 layer board of 50x80mm" |
| BOM / CPL | `npm run test:pcb-samples` | PASS — BOM 4 rows, CPL 4 rows, BOM↔CPL PASS |
| Live DB grants (no-op calls, anon key) | `rpc decrement_inventory([])`, `restore_inventory([])`, `increment_voucher_use('__no_such_code__')` | All **allowed for anon** → confirms SA-04 / SA-06 |
| Live DB write protection | anon `upsert` into `products` / `site_settings` | Blocked (`42501`) — RLS OK |

Manual verification performed during earlier site work (Playwright against local dev and production):
storefront home/product/category pages, mega-menu, shop sidebar, admin product save flow (mocked
writes), IoT Solutions page — no page errors.

### Gaps
- No unit/e2e test framework in the repo yet (only the two PCB scripts). Minimal Vitest setup is
  planned inside SEC-03 for order-price computation; Playwright e2e in Phase 5.
- Lint not part of the baseline yet (`npm run lint` to be recorded with SEC-01).
