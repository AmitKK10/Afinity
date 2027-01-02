# Afinity v3.0.0 — Physical Mobile Verification Checklist

**Target Device:** Samsung Galaxy S23 FE (Android / Chrome & Samsung Internet)  
**Production URL:** https://afinity-kappa.vercel.app/  
**Status:** Pending physical device execution (automated headless viewport checks do not replace real hardware QA).

---

## 1. Installation & Startup Experience
- [ ] Open `https://afinity-kappa.vercel.app/` in Chrome on Samsung Galaxy S23 FE.
- [ ] Confirm zero black/white flash before splash screen appears in both **Dark (`titanium_dark`)** and **Light (`pearl_light`)** modes.
- [ ] Confirm **Install App** prompt works and installs Afinity with the crisp Afinity icon on the home screen (no cropped corners or harsh background).
- [ ] Launch installed PWA in standalone mode; verify status bar and navigation bar safe areas (`env(safe-area-inset-top)` / `bottom`) do not clip headers or bottom dock.
- [ ] Test **4 Launch Modes** in Settings → Appearance: `Cinematic`, `Signature`, `Minimal`, `Instant`.
- [ ] Confirm app-switch resume does **not** replay the full splash animation unnecessarily.

## 2. Offline Shell & Service Worker Behavior
- [ ] With app loaded once, turn on **Airplane Mode**.
- [ ] Fully close and reopen the installed Afinity PWA.
- [ ] Verify app shell opens cleanly and displays cached local IndexedDB records.
- [ ] Confirm market price refresh fails gracefully with a clear offline/stale message (no crash or fake prices).
- [ ] Disable Airplane Mode and verify app reconnects cleanly.

## 3. Navigation, Touch Targets & Typography
- [ ] Swipe/navigate across Home, Accounts, Credit, Investments, Cashflow, Khata, Budgets, Goals, Analytics, Integrity, Settings, and Developer Profile.
- [ ] Verify zero horizontal page overflow at default Android font size and increased display scaling.
- [ ] Verify bottom floating dock icons and labels remain readable, unclipped, and easy to tap with one hand.
- [ ] Confirm `tabular-nums` alignment on currency figures and readable contrast in outdoor daylight (`pearl_light` / `high_contrast_light`).
- [ ] Verify virtual keyboard does not cover active form submit buttons in Add Transaction, Add Account, Add Card, and Khata modals.

## 4. Core Functional Smoke Checks (Use Test Data Only!)
- [ ] **Privacy Mode:** Toggle eye icon; confirm balances mask across Home, Accounts, Credit, Khata, and Cashflow.
- [ ] **Accounts (BANK 01 & BANK 02):** Add/edit a test bank account, toggle status (Inactive/Closed/Archived), verify permanent purge guard and deletion flow.
- [ ] **Credit Cards (CC 01 & CC 02):** Inspect physical card skin catalog, create/apply a custom card design, verify persistence after full reload.
- [ ] **Cashflow (CF 01–CF 05):** Add a transaction with inline category & subcategory creation; verify smart search, graphical reports, and Income Intelligence view.
- [ ] **Personal Khata (KH 02):** Create a test contact (with & without phone), add both receivable and payable items, confirm **WhatsApp & SMS reminders** only list items matching the selected direction (no payable leaking into receivable reminders!).
- [ ] **Investments (MD 01):** Tap Refresh Prices online; confirm NSE/BSE stocks and Mutual Fund NAVs display live/delayed timestamps or honest error states.
- [ ] **Backup & Restore:** Export a `v2.1` JSON backup via Android share/download sheet; confirm file saves cleanly and re-validates on import preview.
- [ ] **Passcode Lock:** Enable 4-digit PIN, lock/unlock vault, background the app and confirm auto-lock behavior.

## 5. Theme Switching & Performance
- [ ] Switch between `titanium_dark`, `midnight_amoled`, `pearl_light`, and `high_contrast_light`; verify no flicker or invisible text.
- [ ] Check scrolling smoothness on Cashflow ledger (100+ rows), Credit Card Gallery, and Analytics charts.
- [ ] Check **Developer Profile** page: portrait image loads cleanly, WhatsApp copy & external links open correctly.

## 6. Sign-Off Record
- **Tester / Date:** _______________________
- **Android / Chrome Version:** _______________________
- **Overall Result:** [ ] Pass  [ ] Pass with minor notes  [ ] Fail
- **Notes / Issues Found:** _______________________
