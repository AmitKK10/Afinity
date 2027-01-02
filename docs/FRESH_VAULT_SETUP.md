# Afinity v3.0.0 — Fresh Vault Setup & Historical Import Guide

Use this guide when initializing a **clean personal financial vault** (after completing REL 01 and before starting personal data entry — **DATA 01 / DATA 02 / DATA 03**).

> **Zero Embedded Personal Data Guarantee:** No real Money Manager export, account numbers, credit cards, photos, phone numbers, or personal transactions are bundled in the Afinity application build or repository.

---

## 1. Pre-Setup Checklist

1. **Confirm Production Version:** Open **Settings → App Info** and verify:
   - `Afinity Personal Wealth Vault v3.0.0`
   - `AfinityDB v11 (20 object stores)`
   - `Backup v2.1`
2. **If You Have Existing Data:** Export a complete **`v2.1` JSON backup** (`Settings → Backup & Restore → Export JSON (v2.1)`) and store it outside the browser (e.g., encrypted local folder or cloud drive) **before** performing any reset.
3. **Choose Clean Start Method** (if resetting an existing test/demo vault):
   - Open **Settings → Reset & Recovery Center** (`/#/settings/reset-recovery`).
   - Run **Start Fresh** to clear all financial records across all 20 stores while optionally keeping your preferred theme/appearance/security settings.
   - Confirm zero balances and zero records across Home, Accounts, Credit, Investments, Cashflow, and Khata.

---

## 2. Historical Money Manager Reference Summary (Documentation Only)

When you later import your private Money Manager export in **DATA 01** (not included in this release), use these expected reconciliation targets to verify the import completed accurately:

| Metric | Expected Reference Value |
|---|---|
| Total Transactions | `1,254` |
| Income Transactions | `455` |
| Expense Transactions | `799` |
| Total Income | `₹3,96,016.00` |
| Total Expenses | `₹2,94,647.50` |
| Net Historical Cashflow | `₹1,01,368.50` |
| Date Range | `1 Jan 2026 – 26 Dec 2026` |
| Recommended Import Mode | **`TRACKING_ONLY`** |

### Why `TRACKING_ONLY`?
- Importing historical Money Manager transactions in **`TRACKING_ONLY`** mode populates your Cashflow journal, category breakdowns, graphical analytics, and Income Intelligence **without** double-adjusting or distorting your real current opening bank, cash, wallet, or credit card balances.

---

## 3. Recommended Post-REL 01 Setup Order (Do Not Skip)

1. **Historical Cashflow Import (`DATA 01` — Manual User Action):**
   - Navigate to **Cashflow → Data Management** (or **Settings → Data Management**).
   - Import your private Money Manager CSV/XLSX/backup file using **`TRACKING_ONLY`** mode.
   - Verify imported counts and totals match the reconciliation table above (`1,254` txns, `₹3,96,016.00` income, `₹2,94,647.50` expense, `₹1,01,368.50` net).
2. **Accounts, Cards & Cash Setup (`DATA 02` — Manual User Action):**
   - Enter your real opening Bank Accounts, Fixed Deposits, Physical Cash denominations, Digital Wallets, and Credit Cards with shared limit pools.
   - Assign desired authentic physical card skins (`CC 01`) or custom designs (`CC 02`).
3. **Investments, SIPs & Khata Setup (`DATA 03` — Manual User Action):**
   - Add Equities (verify NSE/BSE symbol & ISIN), Mutual Funds (verify AMFI scheme code), ETFs, Gold, SIPs, and any open Personal Khata person dossiers.
   - Trigger a manual **Refresh Prices** check and verify timestamps/sources.
4. **Baseline Security & Backup:**
   - Enable the optional 4-digit passcode lock (`Settings → Security`) — remembering that it guards UI access only and IndexedDB is not encrypted at rest.
   - Export a verified **`v2.1` JSON backup** immediately after completing setup.
   - Run **Financial Integrity Center** (`/#/integrity`) and confirm zero errors or critical warnings.
