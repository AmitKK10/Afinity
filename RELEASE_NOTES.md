# Afinity Premium V3 — Release Notes (`v3.0.0`)

Welcome to **Afinity v3.0.0 (Premium V3)**, the final production release of the local-first personal finance command center.

## What's Included

- **Complete Financial Command Center:** Track Bank Accounts, Fixed Deposits, Physical Cash denominations, Digital Wallets, Credit Cards & shared limit pools, Investments (Stocks, Mutual Funds, ETFs, Gold, Crypto), SIPs, IPOs, Cashflow, Budgets, Goals, and Personal Khata in one unified workspace.
- **Refined Bank Account Lifecycle (`BANK 01` & `BANK 02`):** Add, edit, deactivate, reactivate, close, archive, inspect historical activity, and permanently purge eligible bank accounts with dependency guards.
- **Person-Wise Personal Khata (`KH 02`):** Manage contacts with or without phone numbers, track receivables and payables separately, settle partially or in full, link legacy entries, and generate direction-accurate WhatsApp/SMS reminder messages.
- **Authentic Card Skins & Custom Card Studio (`CC 01` & `CC 02`):** Browse realistic physical credit card designs or craft independent custom card surfaces stored locally with your settings.
- **Cashflow Intelligence & Income Analytics (`CF 01–CF 05`):** Search daily transactions effortlessly, create categories/subcategories inline during transaction entry, generate graphical reports & PDF/CSV exports, manage Cashflow data independently, and inspect monthly/annual Income Intelligence.
- **Accurate Market Price Refresh (`MD 01`):** Exchange-aware NSE/BSE stock lookups, AMFI Mutual Fund NAV updates, ETF/Gold pricing, corporate-action remap warnings (e.g., `TATAMOTORS` demerger notice), and clear freshness/delayed indicators.
- **REL 01 Serverless API Reliability Fix:** Resolved a Node.js ESM import issue in `api/*.ts` that caused HTTP 500 `FUNCTION_INVOCATION_FAILED` on Vercel; redeploy to Vercel to activate live `/api/*` quotes.
- **Safe Vault Reset & Recovery (`RESET 01`):** Scoped non-financial preference resets, complete Start Fresh wipe across all 20 stores, and Factory Reset with explicit backup safeguards.
- **Zero-Flash Startup & 9 Premium V3 Themes (`UI 01–UI 19`):** Seamless pre-mount theme hydration, 4 launch modes (`Cinematic`, `Signature`, `Minimal`, `Instant`), Privacy Mode masking across modules, and refined mobile ergonomics.
- **Developer Attribution (`UI 18.1`):** Integrated official creator profile (*Amit Kiran Kar*) inside Settings → App Info.

## Important Privacy & Storage Notes

- All financial data stays locally inside your browser's **IndexedDB (`AfinityDB v11`, 20 object stores)**.
- **No cloud sync** or automatic server backup exists.
- **Local passcode lock** protects UI access only; IndexedDB storage is **not encrypted at rest**.
- **Exported JSON backups (`v2.1`)** are **unencrypted** and verified with a SHA-256 checksum. Store downloaded backup files securely.

## Version Reference

| Identifier | Value |
|---|---|
| App Release Version | `v3.0.0` |
| Database Schema | `AfinityDB v11` (20 object stores) |
| Backup Format | `v2.1` (Unencrypted JSON + SHA-256) |
| Service Worker Cache | `afinity-vault-v7` (release `3.0.0`) |
| Production URL | https://afinity-kappa.vercel.app/ |
