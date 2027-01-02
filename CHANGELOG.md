# Changelog

All notable changes to **Afinity** are documented in this file.

The application release version (`v3.0.0`) is distinct from the IndexedDB schema version (`AfinityDB v11`, 20 object stores) and the portable backup format version (`v2.1`).

---

## [3.0.0] — 2027-01-01 (REL 01: Afinity Premium V3 Final Production Release)

### Release Versioning & Metadata
- Synchronized application release version to **`3.0.0`** across `package.json`, `package-lock.json`, `APP_VERSION` (`src/services/backupRestoreService.ts`), diagnostic export metadata (`src/utils/integrityMetadata.ts`), and Settings → App Info.
- Preserved `AfinityDB v11` (20 object stores), portable backup format `v2.1`, service worker cache `afinity-vault-v7` (release metadata `3.0.0`), and versioned manifest icon queries (`?v=v3-18.1`).
- Added production release documentation: `CHANGELOG.md`, `RELEASE_NOTES.md`, `docs/PRODUCTION_RELEASE.md`, `docs/MOBILE_VERIFICATION_CHECKLIST.md`, and `docs/FRESH_VAULT_SETUP.md`.
- Updated `README.md` to reflect React 19, React Router v7, accurate unencrypted JSON backup behavior, and non-encrypted IndexedDB passcode disclosure.

### Fixed During REL 01 Live Production Probe (P0 Release Blocker)
- **Vercel Serverless API `FUNCTION_INVOCATION_FAILED` (HTTP 500):** Live probing of `https://afinity-kappa.vercel.app/api/*` revealed all serverless endpoints returning HTTP 500. Root cause: extensionless relative imports (`'./_market'` / `'../_market'`) and value-style imports of TypeScript interfaces (`ApiRequestLike`, `ApiResponseLike`) inside a `"type": "module"` project. Fixed across `api/health.ts`, `api/[...path].ts`, `api/market-price/stock.ts`, `api/market-price/mf.ts`, and `api/market-price/batch.ts` using explicit `import type` and `.js` extensions (`./_market.js` / `../_market.js`). Verified locally under strict `tsc --module NodeNext --moduleResolution NodeNext` + native Node.js ESM execution (`200`/`400`/`404` responses, live Yahoo Finance & AMFI quotes). **Redeploying to Vercel is required to verify live `/api/*` endpoints.**

### Previously Completed & Verified in Task 23 (Post-Task 22.1 Hardening)
- **KH 02 Personal Khata:** Fixed reminder direction leakage so payable items never appear in receivable reminders (and vice versa); resolved contradictory legacy empty-state banner; added `linkLegacyKhataEntriesToContact`.
- **RESET 01 Complete Vault Reset:** Cleared `khatabookReminderPrefs` explicitly in both Start Fresh and Factory Reset reconstructors.
- **Backup Merge Safety:** Added `mergeTask22_1SettingsArrays` deduplication for Task 22.1 settings collections during merge restores.
- **Mobile Layout:** Resolved horizontal overflow on `/#/credit` at narrow viewports (`320–390px`).
- **Verification:** `366/366` tests across `44` suites, `0` TypeScript errors, `0` production dependency vulnerabilities, `40/40` responsive checks, full backup/reset/restore round-trip verified.

### Previously Completed Modules Included in v3.0.0
- **Task 22.1:** `KH 02` Person-wise Personal Khata with WhatsApp/SMS reminders, `CC 02` Custom Credit Card Design Studio, `BANK 02` Protected Permanent Bank Account Purge, `CF 05` Monthly & Annual Income Intelligence.
- **UI 19:** Startup visual quality, zero-flash pre-mount theme hydration, branding & mobile visual refinements.
- **CF 04:** Inline category & subcategory creation inside Cashflow transaction forms.
- **BANK 01:** Complete bank account lifecycle (Active, Inactive, Closed, Archived) and historical activity inspection.
- **RESET 01:** Start Fresh complete financial vault wipe & Factory Reset experience.
- **MD 01:** Exchange-specific NSE/BSE stock identification, AMFI mutual fund NAV updates, ETF/Gold valuation & freshness indicators.
- **CC 01:** Authentic physical credit card skin library and custom artwork matching.
- **CF 01–CF 03:** Daily Journal & Smart Search, Graphical Cashflow Intelligence & Report Studio, and Independent Cashflow Data Management.
- **PERF 01:** Navigation, memoization, and code-splitting optimization.
- **UI 01–UI 18.1:** Complete Premium V3 Private Banking Editorial design system, 9 curated themes, and Developer Profile attribution.
- **Tasks 01–22:** Core local-first accounting, shared credit limit groups, FD/cash/wallet tracking, Financial Intelligence Center, data integrity reconciliation, and production hardening.

---

## [1.0.0] — Earlier Baseline
- Initial Afinity personal financial command center baseline prior to Premium V3 (`v3.0.0`) release synchronization.
