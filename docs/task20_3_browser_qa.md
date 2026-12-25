# Afinity — Task 20.3 Permanent Browser QA Checklist

Use this checklist to verify Afinity in a real Chromium / Safari / mobile browser before release. Automated headless browser binaries (Chromium / Playwright / Puppeteer) are not available in the build container, so runtime browser checks must be executed manually or in CI.

## 1. Responsive Viewport Matrix

Test every primary route across all 8 target viewports for horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`), clipped text, overlapping sticky headers/nav bars, accessible buttons, and usable tables/modals:

| Viewport | Device Class | Home | Accounts | Cashflow | Analytics | Investments | Credit | Health | Integrity | Categories | Widgets |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 320 × 568 | Small phone | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 360 × 800 | Android phone | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 375 × 812 | iPhone X/13 mini | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 390 × 844 | Modern iPhone | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 412 × 915 | Pixel phone | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 430 × 932 | Large phone | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 768 × 1024 | Tablet portrait | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |
| 1440 × 900 | Desktop | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] | [ ] |

Specific checks:
- [ ] Header does not overflow or squeeze logo/search/sync/menu controls at 320×568 and 360×800.
- [ ] Mobile bottom navigation fits 6 items cleanly with active indicator highlighted on route aliases (`/banks`, `/cash`, `/wallets`, `/khatabook`, `/portfolio`, `/ipo`, `/credit-cards`, `/cashflow/analytics`, `/cashflow/upcoming`).
- [ ] Safe-area insets (`pt-safe`, `pb-safe`) clear notch/Dynamic Island and home indicator on iOS Safari.
- [ ] Data tables scroll horizontally inside `.overflow-x-auto` containers without pushing page width.
- [ ] Both Dark Titanium and High-Contrast Light themes remain legible with clear contrast.

## 2. PWA Manifest, Icons, Service Worker & Offline

- [ ] DevTools → Application → Manifest reports zero errors or warnings.
- [ ] Icons load cleanly: `pwa-192x192.png` (192×192), `pwa-512x512.png` (512×512), `pwa-maskable-192x192.png` (192×192), `pwa-maskable-512x512.png` (512×512), `apple-touch-icon.png` (180×180), `icon.svg`.
- [ ] Maskable icon emblem sits cleanly inside the central safe zone in DevTools Maskable Icon preview.
- [ ] All 5 manifest shortcuts open valid HashRouter routes (`/#/?action=quick_update`, `/#/cashflow`, `/#/accounts`, `/#/investments`, `/#/credit`).
- [ ] Launching `/?action=quick_update` while unlocked opens Quick Update Sheet once and strips the query parameter so refreshing does not reopen it.
- [ ] Launching `/?action=quick_update` while locked keeps Passcode Lock Screen active until unlocked.
- [ ] DevTools → Application → Service Workers registers `/sw.js` cleanly with cache `afinity-vault-v3`.
- [ ] Switching DevTools Network to Offline still loads app shell, navigation routes, and IndexedDB data; offline banner appears; no `/api/*` or backup export files are cached.
- [ ] Unrelated same-origin caches are NOT deleted when a new service worker activates.
- [ ] Updating `/sw.js` shows the non-intrusive "Update ready" banner instead of forcibly reloading mid-session.
- [ ] Clicking "Update" during an active backup/restore/import blocks reload and asks user to wait.
- [ ] Service worker never clears IndexedDB or `localStorage`.
- [ ] Install prompt appears when eligible (Android Chrome) and iOS Safari instructions modal opens with keyboard/Escape support.

## 3. Loading, Empty & Error States

- [ ] Initial IndexedDB hydration displays `PageSkeleton` on all routes with no flash of misleading `₹0` or empty-state cards.
- [ ] Simulating an IndexedDB open/read error shows `VaultLoadError` with "Retry Loading Vault" button and never deletes/resets data.
- [ ] Empty vault shows appropriate empty states across Home, Accounts, Cashflow, Investments, Credit, Health, Integrity, Categories, and Widgets.
- [ ] Route-level and compact chart `ErrorBoundary` fallbacks contain render errors with Retry and no leaked stack traces.

## 4. Modal, BottomSheet & Form Safety

- [ ] Opening `Modal` or `BottomSheet` traps Tab/Shift+Tab focus inside the dialog, closes on Escape/backdrop when permitted, and restores focus to the trigger element on close.
- [ ] While restoring in `DataBackupModal` or importing in `ImportDataModal`, Escape, backdrop click, and X close button are disabled until completion.
- [ ] Rapid double-click/tap on Submit in `QuickUpdateSheet` submits only once and shows "Saving..." spinner state.
- [ ] Pinch-to-zoom works on mobile browsers (viewport does not block scaling).
- [ ] Keyboard skip link ("Skip to main content") becomes visible on Tab and focuses `#main-content`.
- [ ] Toast notifications and offline/update banners announce via `aria-live="polite"`.
- [ ] `prefers-reduced-motion: reduce` disables excessive animations.
- [ ] Zero duplicate `₹₹` currency prefixes appear across Cashflow, Home, Banks, Budgets, Goals, Refunds, Transfers, or Analytics views.

## 5. Task 20.1 Browser Runtime Verification

- [ ] Verify `/analytics` and `/cashflow/analytics` both load and show matching authoritative totals.
- [ ] Verify bank account balances, FD totals, cash vault denominations, wallets, and cashback summaries match persisted IndexedDB records.
- [ ] Verify investment holdings, SIPs, IPO blocked amounts, and live-price offline fallback (last known valuation retained).
- [ ] Verify credit card outstanding dues, shared credit limit pools, and billing cycles display canonical values with no `NaN`/`undefined`.
- [ ] Verify Dues & Receivables / Khatabook net position, partial settlement history, and person breakdowns match persisted entries.
- [ ] Verify Financial Health scores/insights and Data Integrity reconciliation counts match persisted data.
- [ ] Verify Budgets, Financial Goals, and Recurring Commitments render settings-backed data correctly.

## 6. Task 20.2 Browser Security & Data Safety Verification

- [ ] Exporting a full JSON backup downloads cleanly and never gets cached by the service worker.
- [ ] Attempting to restore a malformed, truncated, or wrong-schema backup fails cleanly and leaves existing IndexedDB records unchanged.
- [ ] Restoring a valid backup preserves existing passcode hash, salt, and biometric credentials (never wiped unless explicitly changed).
- [ ] Setting/verifying/changing passcode and locking vault work properly; Passcode Lock Screen blocks underlying content and shortcuts.
- [ ] CSV/PDF export runs safely with formula-injection protection and zero runtime errors.
- [ ] Console contains zero uncaught errors or secret/PIN leaks during backup, restore, import, lock, or unlock flows.

## 7. Regression & Build Checks (Automated)

- [x] `npx tsx --test tests/task20_2_dataSafety.test.ts` — verify 6/6 pass.
- [x] `npm run lint` (`tsc --noEmit`) — verify 0 errors.
- [x] `npm run build` — verify clean production bundle.

## 8. Task 20.5 Visual & Design System QA Checklist

- [ ] Verify Dark Titanium (`dark`) and High-Contrast Light (`light`) themes render with legible WCAG AA contrast across TopHeader, BottomNav, DesktopSidebar, all 8 module heroes, modals, bottom sheets, and Settings Appearance swatches.
- [ ] Confirm zero `blur-3xl` glow orbs, decorative `animate-ping`/`animate-pulse` dots, or `Sparkles` clichés appear on navigation shell or primary module heroes.
- [ ] Confirm single-line header controls and buttons with natural title-case headings (no `CASHFLOW` shouting uppercase or duplicate `+ +` button symbols).
- [ ] Verify `tabular-nums` alignment on currency values, sparklines, KPI grids, and forms across 320px, 390px, 768px, and 1440px viewports.
- [ ] Verify focus rings (`--focus-ring`) remain clearly visible during keyboard navigation across tabs, modals, sheets, and inputs.
- [ ] Verify `prefers-reduced-motion: reduce` flattens animations and transitions cleanly.
- [ ] Confirm Appearance settings swatches (`#settings-theme-dark-btn`, `#settings-theme-light-btn`) persist via `afinity_theme` and sync across tabs with zero flash on reload.
- [ ] Note for Task 20.6: Confirm `[data-theme="<id>"]` custom properties in `src/index.css` drive shell, heroes, primitives, and status colors without hardcoded palette overrides.

## 9. Task 20.6 Appearance Studio & Theme Engine QA Checklist

- [ ] Switch through all 9 presets (`titanium_dark`, `midnight_amoled`, `royal_sapphire`, `emerald_wealth`, `luxury_gold`, `graphite_silver`, `aurora_violet`, `pearl_light`, `high_contrast_light`) plus `system` mode; verify zero white/dark flash on reload.
- [ ] Verify legacy `afinity_theme` values (`dark`, `light`, `titanium`, `midnight_dark`, `light_contrast`) map cleanly to compatible presets.
- [ ] Verify System Appearance updates live when OS color scheme toggles.
- [ ] Verify custom accent hex input validates strictly, updates button contrast ink automatically (e.g., dark ink on light Silver/Gold), and never overrides positive/negative/warning status colors.
- [ ] Verify Typography options (`outfit_jakarta`, `jakarta`, `inter`, `system`) and font scales (`small`, `standard`, `large`) render ₹ and `tabular-nums` without clipping at 320px and 390px viewports.
- [ ] Verify Display Density (`compact`, `comfortable`, `spacious`) and Card Style (`flat`, `elevated`, `outlined`, `gradient`) with corners (`sharp`, `rounded`, `soft`).
- [ ] Verify Live Preview shows `Preview data (illustrative only)` and never alters IndexedDB, Net Worth, or backup exports.
- [ ] Verify Privacy Mode masks amounts across Home, summaries, tooltips (`WalletDistributionChart`, etc.), and previews while keeping exact values in edit forms and exports.
- [ ] Verify Recharts tooltips, gridlines, and axes stay legible in both Pearl Light / High-Contrast Light and all dark themes.
- [ ] Verify Appearance Reset resets theme/personalization only and leaves all financial records untouched.
- [ ] Verify offline reload preserves selected theme, `color-scheme`, and `meta[name="theme-color"]`.
- [ ] Confirm Appearance Studio contains zero development-only placeholder notes.


