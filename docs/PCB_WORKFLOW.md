# PCB workflow — current state and target

Initial inventory by Claude, 2026-12-02. Phases 6–9 build on this; extend these modules, don't duplicate them.

## Current customer flow

1. **/pcb** (`src/routes/pcb.tsx`, content `src/lib/pcb-page.ts`, admin-editable via Admin → Pages → PCB page):
   service cards (Design, Fabrication, Assembly, Full service) → all link to `/quote?service=…`.
2. **/quote** (`src/routes/quote.tsx` → `src/components/pcb/PcbQuotePanel.tsx` →
   `PcbInstantCalculator.tsx`, `PcbOrderWizard.tsx`):
   - Board options (layers, size, qty, thickness, finish, colour…) → instant price from
     `calculatePcbQuote()` in `src/lib/pcb-pricing.ts` using rates from `getPcbPricingRates`
     (`src/lib/pcb-pricing-store.ts`, stored in `site_settings`).
   - **Gerber ZIP** upload → `POST /api/gerber-analyze` (`src/lib/gerber-analyze-api.ts`,
     `src/lib/gerber-analyze.ts`, ≤ 50 MB) → layer detection, outline size, top/bottom SVG previews
     (`GerberPreviewPanels.tsx`, `Gerber3dPreview.tsx` three.js), `GerberAnalysisCard.tsx`.
   - **Assembly:** BOM CSV (`src/lib/bom-parse.ts`) + CPL (`src/lib/cpl-parse.ts`), cross-checked by
     `src/lib/bom-cpl-validate.ts` (`CplValidationReport.tsx`); LCSC part matching
     `POST /api/lcsc-match` (`src/lib/lcsc-analyze-api.ts`, `src/lib/lcsc-api.ts`, `BomLcscTable.tsx`).
   - Price breakdown `PcbQuoteBreakdown.tsx`.
3. **Submit:** files → `POST /api/pcb-upload` (`src/lib/pcb-upload-api.ts`) into the **private** Supabase
   Storage bucket `pcb-files` (random path, magic-byte check; returns a `pcb-file://` reference — Phase 1)
   → lead stored in the Cloudflare KV inbox
   (`src/lib/pcb-inbox-record.ts`, `inbox-store.ts`) + staff email notification
   (`/api/inbox-notify`, `workers/inbox.ts`).
4. **Staff:** Admin → PCB quotes (`src/routes/admin.pcb.tsx`), Quotations (`admin.quotations.tsx`,
   `quotations` table), pricing rates card (`src/components/admin/PcbPricingCard.tsx`),
   LCSC integration card (`LcscIntegrationCard.tsx`).

## Tests today
`npm run test:gerber` (sample 2-layer 50×80 mm board) and `npm run test:pcb-samples` (BOM/CPL parse +
cross-check) — both pass at `8959c68`. Sample files: `public/pcb-samples/`.

## Known gaps (input for Phases 6–9)
- Quote price is computed in the browser; the submitted lead stores what the client sent → must be
  recomputed server-side before it becomes a binding quote (Phase 8).
- No drill (Excellon) parsing / DRC checks (min trace/space, drill sizes) (Phase 7).
- No quote record with status/versions — leads live in KV, not Postgres (Phase 8/9).
- No production states, QC records or customer tracking (Phase 9).
- Design services (schematic/layout) have no intake workflow beyond the generic lead (Phase 6).
- Uploads are not rate-limited yet (SA-10). Files are private since Phase 1 (staff use signed URLs).
- BOM/CPL validation now covers duplicates, DNP, fiducials/test points, coordinates, rotation, side
  and mil/inch units (`src/lib/bom-cpl-validate.ts`, `src/lib/pcba-markers.ts`).

## Target lifecycle (to be refined by the architect)
`draft quote → submitted → files reviewed (DFM) → quote approved by customer → paid → fabrication →
assembly → QC passed → shipped → delivered`, each transition recorded with actor + timestamp.
