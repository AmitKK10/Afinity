# Afinity v3.0.0 — Production Release, Operations & Rollback Guide

## 1. Release Identity

- **Product:** Afinity — Personal Financial Command Center (Premium V3)
- **App Release Version:** `3.0.0`
- **Database Schema:** `AfinityDB v11` (20 IndexedDB object stores)
- **Portable Backup Format:** `v2.1` (unencrypted JSON, SHA-256 checksum with `fnv-fallback` notice when Web Crypto is unavailable)
- **Service Worker Cache:** `afinity-vault-v8` (`APP_RELEASE_VERSION = '3.0.0'`)
- **Manifest Icon Query Version:** `?v=v3-18.1` (preserved for cache-busting stability)
- **GitHub Repository:** https://github.com/AmitKK10/Afinity
- **Production URL:** https://afinity-kappa.vercel.app/
- **Build Command:** `npm run build` (`vite build && esbuild server.ts ...`)
- **Output Directory:** `dist/`
- **Serverless API Directory:** `api/` (`health.ts`, `market-price/*`, `[...path].ts`)
- **Routing Config:** `vercel.json` (SPA fallback rewrite excluding `/api/*`)

---

## 2. Publishing & Vercel Deployment Steps

> **Note:** AI Studio containers do not expose a local `.git` repository. Use the inline **GitHub Sync** action in AI Studio (or run Git commands locally after syncing) to publish to `https://github.com/AmitKK10/Afinity`.

```bash
# 1. Verify status & branch locally after syncing from AI Studio
git status
git branch --show-current

# 2. Run release gate checks
npm test
npm run lint
npm run build
npm audit --omit=dev --audit-level=low

# 3. Commit and tag the release
git add -A
git commit -m "chore(release): prepare Afinity Premium V3 v3.0.0 (REL 01)"
git tag -a v3.0.0 -m "Afinity Premium V3 v3.0.0"

# 4. Push branch & tag to GitHub (triggers Vercel deployment)
git push origin main --follow-tags
```

### Vercel Project Settings Verification
- **Framework Preset:** Vite
- **Build Command:** `vite build` (or `npm run build`; Vercel serves static `dist/` + serverless `api/` automatically)
- **Output Directory:** `dist`
- **Node.js Version:** 20.x or 22.x LTS
- **Environment Variables:** No database or private user-vault secrets are required. Market price endpoints use public upstream quotes with timeouts and explicit error envelopes.

---

## 3. Security, Privacy & Data-Handling Disclosures

1. **Local-First Architecture:** All personal financial records remain inside the user's browser IndexedDB (`AfinityDB v11`).
2. **Passcode Lock Limitation:** The optional 4-digit passcode/PIN lock guards **UI access only**. **IndexedDB storage is NOT encrypted at rest.** Do not claim end-to-end encryption.
3. **Unencrypted Backups:** Exported `v2.1` JSON backups are **unencrypted**. Checksums (SHA-256) verify integrity against tampering/corruption, not confidentiality.
4. **Device-Local Security Boundary:** Passcode hashes and biometric preferences are stripped on backup export and preserved on restore.
5. **No Cloud Sync:** Clearing browser site data, uninstalling the PWA without exporting a backup, or using Incognito mode will permanently lose local vault records.
6. **Market API Requests:** Only exchange tickers/AMFI scheme codes are transmitted to `/api/market-price/*`. No balances, holdings quantities, account numbers, card numbers, or personal notes are ever sent.
7. **Service Worker Scoping (`public/sw.js`):** Caches static shell and immutable hashed Vite app assets under `/assets/*-<hash>.*` (`afinity-vault-v8`), including lazily loaded backup/export/PDF UI chunks, plus `/manifest.json`. Strictly bypasses `/api/`, dev-server paths, non-manifest JSON, exported files/attachments, non-asset backup/export/download/statement/vault paths, query flags (`?download`, `?export`, `?backup`), and `no-store`/`private` responses. Never touches `indexedDB` or `localStorage`.

---

## 4. Known Limitations

1. **Static NSE/BSE Holiday Calendar (2025–2027 Official Coverage):**
   - `api/_marketCalendar.ts` is the single shared source of truth for both `api/_market.ts` and `src/services/marketPrice/marketSession.ts`.
   - Includes the 10 official 2027 weekday equity trading holidays from **NSE Circular `NSE/CMTR/78111` (`173/2026`)** and **BSE Notice `20261222-8`** (published 22 Dec 2026), keeps the 4 settlement-only holidays separate, and does not invent Diwali Muhurat Trading timings (`2027-10-29`). Future exchange circular revisions or post-2027 calendars require updates.
2. **First-Use Offline Module Limitation:**
   - Lazy-loaded feature chunks (PDF export engine, secondary routes) are cached when first visited online. Opening an unvisited lazy route for the very first time while offline requires network connectivity.
3. **Upstream Market Quote Availability:**
   - `/api/market-price/*` depends on external public market feeds (Yahoo Finance / AMFI NAV feeds). Quotes may be delayed, temporarily rate-limited, or unavailable depending on upstream status and network conditions.
4. **Legacy Unlinked Khata Entries:**
   - Legacy `khatabookEntries` without a `contactId` remain fully viewable and settleable; users can link them to a person dossier using the linking flow.
5. **No Automated Cloud Backup / Multi-Device Sync:**
   - Users must manually export JSON backups (`Settings → Backup & Restore`) before switching devices or clearing browser storage.
6. **Physical Device Validation Pending:**
   - Automated headless Chromium checks do not substitute for real-device testing on Samsung Galaxy S23 FE (see `docs/MOBILE_VERIFICATION_CHECKLIST.md`).
7. **Browser-Dependent `beforeinstallprompt`:**
   - iOS Safari and certain mobile browsers require manual *Add to Home Screen* installation rather than an automatic install banner.

---

## 5. Rollback & Recovery Plan

### Application Rollback (Vercel)
1. Open the **Vercel Dashboard → Afinity Project → Deployments**.
2. Locate the previous verified **Ready** production deployment.
3. Click **`⋯` → Instant Rollback** (or promote the previous deployment to Production).
4. If rolling back via Git:
   ```bash
   git revert <release-commit-sha>
   git push origin main
   ```

### Service Worker Cache Recovery
- If clients show stale UI assets after rollback or hotfix:
  - Note: `public/sw.js` uses `SKIP_WAITING` message activation and network-first navigation for `index.html`.
  - Reloading twice or using **Browser DevTools → Application → Service Workers → Unregister / Update** forces a fresh shell fetch without deleting IndexedDB data.
  - **CRITICAL:** Never instruct users to click *"Clear site data"* unless they first hold a verified `v2.1` JSON backup, as clearing site data wipes IndexedDB!

### User Vault Recovery
1. Open **Settings → Reset & Recovery Center** (`/#/settings/reset-recovery`) or **Settings → Backup & Restore**.
2. Select a previously exported **`v2.1` JSON backup**.
3. Wait for pre-restore validation (schema check, checksum verification, prototype-pollution guard, and record-count preview).
4. Execute **Atomic Restore** — runs in a single Dexie read/write transaction across all 20 stores and runs post-restore Net Worth reconciliation and Integrity scan.
5. If a browser upgrade or storage quota issue prevents app boot, export/preserve the device profile first and restore the backup into a clean browser profile.
