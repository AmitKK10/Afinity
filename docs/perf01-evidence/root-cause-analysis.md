# PERF 01 — Root Cause Analysis & Optimization Summary

Captured against the production Vite build (`dist/`) in headless Chromium (NOT physical Samsung Galaxy S23 FE hardware) using `scripts/capture_perf01_evidence.mjs`.

## Confirmed Root Causes (Before vs After Evidence)

1. **Eagerly imported & always-mounted heavy modals in `CashflowPage.tsx` (Critical)**
   - Before: `CashflowPage.tsx` eagerly imported 16 workflow modals plus `CashflowAnalyticsView` (2,297 lines, pulls Recharts) and `CashflowUpcomingView` (812 lines), and mounted every modal in the React tree even when `isOpen={false}`. Closed modals (`BudgetCommandCenterModal`, `FinancialGoalsHubModal`, `CategoryBudgetFormModal`) still executed heavy `useMemo` hooks (`generateScheduledOccurrences`, `calculateBudgetVsActual`, `calculateAllGoalsProgress`) on initial Cashflow load and every context update.
   - Fix: Converted both secondary views and all 16 modals to `React.lazy` + `Suspense`, and conditionally mounted modals only when open. Extracted `renderGoalCategoryIcon` to `src/utils/goalCategoryIcon.tsx` so `FinancialGoalsCard` no longer pulls `FinancialGoalFormModal` into the initial Cashflow chunk.
   - Result: `CashflowPage` initial JS chunk dropped from **346,405 B raw (67.6 KB gz)** to **101,313 B raw (22.6 KB gz)** (**-70.8% raw / -66.6% gz**). First `Home -> Cashflow` asset requests dropped from **20 to 8 (-60.0%)**.

2. **O(commitments × N) linear scans inside `generateScheduledOccurrences` + duplicate execution (Critical on large ledgers)**
   - Before: `generateScheduledOccurrences` executed `cashflowTransactions.find(...)` inside each commitment, SIP, and card loop, and `CashflowPage.tsx` called it twice on initial mount (plus a third time inside closed `BudgetCommandCenterModal`).
   - Fix: Pre-indexed linked (non-`TRACKING_ONLY`) cashflow transactions into O(1) lookup `Map`s once per call in `src/services/recurringCommitmentsService.ts`, and reused `currentMonthOccurrences` for `periodOccurrences` when viewing the current month.
   - Result: At **50,000 transactions** (mobile 4× CPU), `Home -> Cashflow` first load dropped **6,993.8 ms → 4,564.3 ms (-34.7%)**, warm revisit dropped **8,372.7 ms → 1,880.6 ms (-77.5%, 4.5× faster)**, and first max long task dropped **2,427 ms → 1,367 ms (-43.7%)**.

3. **Heavy initial ledger DOM & inline SVG subtree cost (High on mobile)**
   - Before: `CashflowTransactionLedger` rendered **50 rows** initially = **1,781 DOM nodes & 207 inline SVGs** (~70% of the entire Cashflow page DOM), and ran linear `khatabookEntries.find(...)` per split expense row.
   - Fix: Lowered initial `PAGE_SIZE` to **25** (with preserved Load more / Show all pagination), added CSS `[content-visibility:auto] [contain-intrinsic-size:0_76px]` on ledger rows, indexed `khatabookEntries` into O(1) `Map`s, reset pagination cleanly on period/sort/filter changes, and deferred search filtering with `useDeferredValue`.
   - Result: Mobile 4× CPU `Home -> Cashflow` DOM nodes dropped **3,059 → 1,986 (-35.1%)**; warm `Home -> Cashflow` dropped **2,389.6 ms → 735.7 ms (-69.2%)**; first `Accounts -> Cashflow` dropped **1,214.2 ms → 406.2 ms (-66.5%)**; desktop warm `Home -> Cashflow` dropped **212.8 ms → 110.7 ms (-48.0%)**; desktop warm `Accounts -> Cashflow` dropped **203.1 ms → 98.1 ms (-51.7%)**.

4. **Unpaginated `IntegrityCheckTable` DOM explosion (High)**
   - Before: `/integrity` rendered all checks at once (**6,186 DOM nodes** with 1,254 transactions, taking **3,118.2 ms** on mobile 4× CPU) and called `.filter()` three times per render for tab counts.
   - Fix: Added single-pass `statusCounts` memo and 50-row pagination (`Load 50 more` / `Show all`).
   - Result: `/integrity` DOM nodes dropped **6,186 → 1,466 (-76.3%)**, and mobile 4× CPU load dropped **3,118.2 ms → 2,122.5 ms (-31.9%)**.

5. **Redundant full 20-store `refreshAllData()` reloads & 4-pass facet extraction (Medium)**
   - Before: Toggling `defaultCashflowRecordingMode` in `CashflowPage.tsx` and background investment price refreshes in `FinancialDataContext.tsx` reloaded all 20 IndexedDB stores (including large `cashflowTransactions`). `CashflowPage.tsx` also ran 4 separate scans over `cashflowTransactions` on every render for dropdown facets even while the Filter Sheet was closed.
   - Fix: Switched recording mode toggle to `updateUserSettings`, updated `refreshInvestmentPrices` to reload only `investments` when `summary.totalUpdated > 0`, and consolidated facet extraction into single-pass `extractCashflowFacets` (deferring sorted dropdown Sets until `isFilterSheetOpen`).

6. **Service Worker redundant revalidation on immutable hashed assets & hardcoded blur (Low–Medium)**
   - Before: `public/sw.js` ran background `fetch(request)` on every cached immutable Vite `/assets/*-<hash>.*` chunk during route switches. `.af-header-surface` and `.af-nav-floating .af-nav-dock` hardcoded `blur(18px)` instead of honoring `--af-glass-blur`.
   - Fix: Bumped SW cache to `afinity-vault-v5` and served content-addressed hashed `/assets/*` files cache-first. Switched shell blur rules to `var(--af-glass-blur, 10px)` while keeping all 4 effect intensities intact. Added `src/utils/routePreload.ts` for controlled idle (2.5s delay, lock/offline/Save-Data guarded) and pointer/focus intent route preloading.

## Non-Actioned / Preserved Architectural Items
- **No Web Worker added**: Pre-indexing `generateScheduledOccurrences` and single-pass facet extraction cut 50k warm revisit to 1.88s (and 10k aggregation to `0.032 ms/op` in benchmarks), so worker serialization overhead is unnecessary at this stage.
- **Background `api.mfapi.in` CORS notices**: Live market refresh remains strictly user-configured (`twice_daily` / `once_daily` / `manual_only`); in localhost static testing without `/api/market/*`, AMFI fetches log CORS errors without blocking UI or throwing `pageErrors`.
- **Pre-existing UI/test notes**: `tests/ui12_budgetsGoalsRedesign.test.ts` uses top-level `test()` calls rather than `describe()`, so Node's `--test` runner reports **17 `describe` suites** across **23 registered test files** (**183/183 passing**).
- **Physical device disclaimer**: All timings are from headless Chromium with 4× CDP CPU throttling, **not** a physical Samsung Galaxy S23 FE.
