# Afinity — Personal Financial Command Center (v3.0.0)

**Afinity** is a local-first personal finance management Progressive Web App (PWA) and net-worth command center built with React 19, TypeScript, Vite, Tailwind CSS v4, Dexie.js (IndexedDB), and Vercel serverless market-price proxies.

- **Release Version:** `v3.0.0` (Premium V3)
- **Database Schema:** `AfinityDB v11` (20 IndexedDB object stores)
- **Backup Format:** Portable unencrypted JSON `v2.1` (SHA-256 integrity checksum)
- **Service Worker Cache:** `afinity-vault-v7` (release `3.0.0`)
- **Production URL:** https://afinity-kappa.vercel.app/
- **Repository:** https://github.com/AmitKK10/Afinity
- **Developed & Maintained by:** Amit Kiran Kar

---

## Core Architecture & Privacy Model

- **Local-First IndexedDB Storage:** All accounts, transactions, cards, investments, snapshots, and Khata entries live locally inside your browser's IndexedDB (`AfinityDB v11`, 20 object stores). There is **no cloud database**, **no server-side user account system**, and **no cross-device cloud sync**.
- **Important Security Disclosure (Passcode & Backups):**
  - The optional 4-digit passcode lock protects **in-app UI access only**. IndexedDB data on the device is **not encrypted at rest**.
  - Exported JSON backups (`v2.1`) are **unencrypted** and verified using a SHA-256 checksum (`fnv-fallback` only when Web Crypto is unavailable). Device-local security settings (passcode hash, biometric lock preferences) are stripped on export and never overwritten on restore.
  - Because browser storage can be cleared by the OS or user, export manual backups regularly and store them safely.
- **Zero Financial Telemetry:** No personal financial records are transmitted to external servers. Only market instrument symbols/AMFI scheme codes are sent to `/api/market-price/*` when refreshing market prices.

---

## Key Modules in v3.0.0

- **Executive Home Dashboard:** Live Net Worth, Total Assets, Total Liabilities, Liquid Reserves, allocation charts, trend trajectory, Privacy Mode masking, and configurable card ordering.
- **Accounts, Cash Vault & Digital Wallets (BANK 01 & BANK 02):** Multi-bank accounts, Fixed Deposits (FD), physical cash denomination counter, digital wallets, inter-account transfers, lifecycle management (Active, Inactive, Closed, Archived), and protected permanent bank account purge with dependency guards.
- **Credit Cards & Custom Studio (CC 01 & CC 02):** Shared credit limit groups, billing cycles, repayment tracking, authentic physical card skin catalog, and an independent Custom Credit Card Design Studio (artwork prefs persist locally in settings).
- **Investments & Market Data (MD 01):** NSE/BSE stock identification, AMFI Mutual Fund NAV updates, ETFs, Gold, Crypto, SIPs, and IPO applications via `/api/market-price/*` with explicit freshness and delayed-price disclosures.
- **Cashflow Ledger, Reports & Income Intelligence (CF 01–CF 05):** Daily journal with smart search, inline category/subcategory creation while adding or editing transactions, graphical intelligence & PDF/CSV report studio, independent Cashflow data management, and monthly/annual Income Intelligence.
- **Personal Khata (KH 02):** Person-wise receivables/payables ledger with optional contact numbers, direction-strict WhatsApp & SMS reminder templates, partial/full settlements, and legacy entry linking.
- **Reset & Recovery Center (RESET 01):** Scoped non-financial preference resets, complete Start Fresh vault wipe (zero records across all 20 stores), and Factory Reset with explicit backup confirmations.
- **Premium V3 Theme & Startup System (UI 01–UI 19):** 9 curated themes (`titanium_dark`, `midnight_amoled`, `royal_sapphire`, `emerald_wealth`, `luxury_gold`, `graphite_silver`, `aurora_violet`, `pearl_light`, `high_contrast_light`) plus System sync, zero-flash pre-mount hydration, and 4 configurable launch modes (`Cinematic`, `Signature`, `Minimal`, `Instant`).
- **Developer Profile & Attribution (UI 18.1):** Integrated attribution and developer profile accessible from Settings.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite 6, TypeScript 5.8, React Router v7 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`), Variable Fonts (Fraunces, Manrope) |
| Data & Storage | Dexie.js 4 (`AfinityDB v11`, 20 IndexedDB object stores) |
| Charts & Export | Recharts 3, jsPDF, jsPDF-AutoTable, fflate |
| Animations & Icons | Motion 13, Lucide React |
| API / Runtime | Vercel Serverless Functions (`api/`), Express dev/server entry (`server.ts`) |
| PWA | Service Worker (`public/sw.js`, `afinity-vault-v7`), Web App Manifest (`public/manifest.json`) |
| Verification | Node Test Runner via `tsx --test` (44 suites / 366 tests), Playwright |

---

## Local Development & Verification

```bash
# Install dependencies
npm install

# Run local dev server (port 3000)
npm run dev

# Run all automated tests (44 suites / 366 tests)
npm test

# Type-check (zero errors)
npm run lint

# Production build (frontend + server bundle)
npm run build

# Check production dependency vulnerabilities
npm audit --omit=dev --audit-level=low
```

---

## Documentation Index

- [`CHANGELOG.md`](./CHANGELOG.md) — Release history through v3.0.0
- [`RELEASE_NOTES.md`](./RELEASE_NOTES.md) — User-facing summary of Afinity Premium V3 (`v3.0.0`)
- [`docs/PRODUCTION_RELEASE.md`](./docs/PRODUCTION_RELEASE.md) — Deployment steps, security disclosures, known limitations & rollback plan
- [`docs/MOBILE_VERIFICATION_CHECKLIST.md`](./docs/MOBILE_VERIFICATION_CHECKLIST.md) — Physical device verification guide (Samsung Galaxy S23 FE)
- [`docs/FRESH_VAULT_SETUP.md`](./docs/FRESH_VAULT_SETUP.md) — Fresh vault initialization & historical Money Manager import guidance

---

## License & Attribution

**Developed & Maintained by Amit Kiran Kar**  
Portfolio: https://amitkk-portfolio.vercel.app/ · GitHub: https://github.com/AmitKK10