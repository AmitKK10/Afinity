/**
 * Afinity v3.0.0 — REL 01.1 Production Verification Script
 *
 * Serves dist/ locally on an ephemeral port (stopped cleanly in finally) and verifies:
 * 1. Actual initial network requests on / (zero vendor-pdf request, zero vendor-recharts modulepreload)
 * 2. On-demand lazy-loading of PdfExportModal & vendor-pdf when opening Export PDF
 * 3. Service Worker afinity-vault-v8 cache inclusion (safe hashed backup/export/PDF JS chunks)
 *    and strict exclusion (/api/, backup JSON attachment, CSV export, private header, non-manifest JSON)
 * 4. Offline PWA reload & module navigation across cached routes (Home, Accounts, Credit, Cashflow, Khata, Reset/Backup & Restore, Reports)
 * 5. Dark (titanium_dark) & Light (pearl_light) themes, 390px mobile overflow, Developer Profile portrait WebP, and synthetic AfinityDB v11 vault preservation
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const EVIDENCE_DIR = path.resolve('docs/rel01_1-evidence');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];

      // Synthetic API probe (must NOT be cached by SW)
      if (urlPath.startsWith('/api/')) {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(JSON.stringify({ status: 'ok', stub: true, isSuccess: false, error: 'Local verification stub' }));
        return;
      }

      // Synthetic sensitive probes (must NOT be cached by SW)
      if (urlPath === '/afinity-backup-2027.json') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="afinity-backup-2027.json"',
        });
        res.end(JSON.stringify({ format: 'v2.1', synthetic: true }));
        return;
      }
      if (urlPath === '/cashflow-export.csv') {
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="cashflow-export.csv"',
        });
        res.end('date,amount\n2027-01-01,100\n');
        return;
      }
      if (urlPath === '/private-probe.js') {
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'private, max-age=60',
        });
        res.end('window.__privateProbe = true;');
        return;
      }
      if (urlPath === '/assets/not-a-manifest.json') {
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
        });
        res.end(JSON.stringify({ secret: true }));
        return;
      }

      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!filePath.startsWith(DIST_DIR)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitPastSplash(page, extraMs = 1400) {
  await page.waitForTimeout(extraMs);
  await page.waitForFunction(
    () => !document.querySelector('[data-testid="splash-screen"]') && document.documentElement.getAttribute('data-booting') !== 'true',
    { timeout: 12000 }
  ).catch(() => {});
  await page.waitForTimeout(400);
}

async function main() {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    throw new Error('dist/index.html missing — run npm run build first');
  }

  const { server, baseUrl } = await startStaticServer();
  let browser;

  try {
    const executablePath = fs.existsSync('/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell')
      ? '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell'
      : undefined;

    browser = await chromium.launch({ headless: true, executablePath });

    // ─── 1. Actual Initial Network Requests + On-Demand PDF Lazy Load ─────
    const netCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const netPage = await netCtx.newPage();

    const initialRequests = [];
    const allRequests = [];
    const netConsoleErrors = [];
    const netPageErrors = [];
    const netHttpErrors = [];
    let capturePhase = 'initial';

    netPage.on('console', (m) => {
      if (m.type() === 'error') {
        const txt = m.text();
        if (!txt.includes('api.mfapi.in') && !txt.includes('net::ERR_FAILED')) netConsoleErrors.push(txt);
      }
    });
    netPage.on('pageerror', (e) => netPageErrors.push(String(e)));
    netPage.on('response', (res) => {
      const url = res.url();
      let pathname = url;
      try {
        const parsed = new URL(url);
        if (parsed.origin !== baseUrl) return;
        pathname = parsed.pathname;
      } catch {
        return;
      }
      if (res.status() >= 400) netHttpErrors.push(`${res.status()} ${pathname}`);
      const headers = res.headers();
      const entry = {
        phase: capturePhase,
        pathname,
        status: res.status(),
        contentType: headers['content-type'] || '',
        resourceType: res.request().resourceType(),
        transferBytes: Number(headers['content-length'] || 0) || null,
      };
      allRequests.push(entry);
      if (capturePhase === 'initial') initialRequests.push(entry);
    });

    await netPage.addInitScript(() => {
      if (!sessionStorage.getItem('__init_rel11')) {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem('afinity_theme', 'titanium_dark');
        localStorage.setItem('afinity_appearance', JSON.stringify({ themeId: 'titanium_dark', themeMode: 'dark', launchMode: 'instant' }));
        sessionStorage.setItem('__init_rel11', '1');
      }
    });

    await netPage.goto(baseUrl + '/', { waitUntil: 'networkidle' });
    await waitPastSplash(netPage, 1400);

    const staticIndexHtml = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
    const staticModulePreloads = Array.from(
      staticIndexHtml.matchAll(/<link[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["'][^>]*>/gi)
    ).map((m) => m[1]);
    const runtimeModulePreloads = await netPage.evaluate(() =>
      Array.from(document.querySelectorAll('link[rel="modulepreload"]')).map((el) => el.getAttribute('href') || '')
    );

    // Seed synthetic v11 records cleanly right after measuring initial load
    capturePhase = 'seed';
    const seedResult = await netPage.evaluate(async () => {
      const openReq = indexedDB.open('AfinityDB');
      const idb = await new Promise((res, rej) => {
        openReq.onsuccess = () => res(openReq.result);
        openReq.onerror = () => rej(openReq.error);
      });
      const now = '2026-12-31T10:00:00.000Z';
      const putAll = (store, items) => new Promise((res, rej) => {
        const tx = idb.transaction(store, 'readwrite');
        const os = tx.objectStore(store);
        for (const item of items) os.put(item);
        tx.oncomplete = () => res(items.length);
        tx.onerror = () => rej(tx.error);
      });
      const existingSettings = await new Promise((res, rej) => {
        const tx = idb.transaction('settings', 'readonly');
        const req = tx.objectStore('settings').get('default');
        req.onsuccess = () => res(req.result || {});
        req.onerror = () => rej(req.error);
      });
      await putAll('bankAccounts', [
        { id: 'rel11_b1', name: 'HDFC Primary', bankName: 'HDFC', accountType: 'savings', category: 'bank', currency: 'INR', balance: 145000, status: 'ACTIVE', createdAt: now, updatedAt: now },
        { id: 'rel11_b2', name: 'ICICI Reserve', bankName: 'ICICI', accountType: 'savings', category: 'bank', currency: 'INR', balance: 82000, status: 'ACTIVE', createdAt: now, updatedAt: now },
      ]);
      await putAll('fixedDeposits', [
        { id: 'rel11_fd1', bankName: 'HDFC', fdNumber: 'FD-REL11-01', principalAmount: 50000, currentValue: 53600, interestRate: 7.2, startDate: '2026-01-01', maturityDate: '2027-06-01', maturityAmount: 56000, compounding: 'quarterly', status: 'active', createdAt: now, updatedAt: now },
      ]);
      await putAll('creditLimitGroups', [
        { id: 'rel11_cg1', name: 'HDFC Shared Limit', bankName: 'HDFC', totalLimit: 250000, createdAt: now, updatedAt: now },
      ]);
      await putAll('creditCards', [
        { id: 'rel11_cc1', bankName: 'HDFC', cardName: 'Regalia Gold', cardNickname: 'Regalia', cardNetwork: 'Visa', last4Digits: '8812', currentOutstanding: 18500, totalLimit: 250000, creditLimitGroupId: 'rel11_cg1', billingDate: 15, dueDate: 5, status: 'active', createdAt: now, updatedAt: now },
      ]);
      await putAll('investmentHoldings', [
        { id: 'rel11_inv1', symbol: 'TCS', name: 'Tata Consultancy Services', type: 'STOCK', exchange: 'NSE', quantity: 10, averageBuyPrice: 3200, currentPrice: 3500, currentValue: 35000, investedAmount: 32000, currency: 'INR', lastUpdated: now, createdAt: now, updatedAt: now },
      ]);
      await putAll('cashflowTransactions', [
        { id: 'rel11_tx1', type: 'INCOME', amount: 92000, date: '2026-12-01', categoryId: 'salary', categoryName: 'Salary', note: 'Monthly Salary', accountingMode: 'TRACKING_ONLY', createdAt: now, updatedAt: now },
        { id: 'rel11_tx2', type: 'EXPENSE', amount: 6200, date: '2026-12-12', categoryId: 'food', categoryName: 'Dining', note: 'Team dinner', accountingMode: 'TRACKING_ONLY', createdAt: now, updatedAt: now },
      ]);
      await putAll('khatabookEntries', [
        { id: 'rel11_kh1', personName: 'Rohan Test', type: 'TO_RECEIVE', direction: 'receivable', amount: 3000, remainingAmount: 3000, settledAmount: 0, status: 'pending', description: 'Dinner split', date: '2026-12-14', contactId: 'rel11_kc1', createdAt: now, updatedAt: now },
      ]);
      await putAll('settings', [
        {
          ...existingSettings,
          id: 'default',
          theme: 'titanium_dark',
          appearance: {
            ...(existingSettings.appearance || {}),
            themeId: 'titanium_dark',
            themeMode: 'dark',
            launchMode: 'instant',
          },
          khatabookContacts: [
            { id: 'rel11_kc1', name: 'Rohan Test', phone: '9876543210', createdAt: now, updatedAt: now },
          ],
          passcodeEnabled: false,
          passcodeHash: 'rel11_synthetic_hash_preserved',
          updatedAt: now,
        },
      ]);
      const out = { rawVersion: idb.version, storeCount: idb.objectStoreNames.length };
      idb.close();
      return out;
    });

    // Reload to verify dark home screenshot + vault preservation + SW registration
    await netPage.reload({ waitUntil: 'networkidle' });
    await waitPastSplash(netPage, 1200);

    const postReloadCheck = await netPage.evaluate(async () => {
      const openReq = indexedDB.open('AfinityDB');
      const idb = await new Promise((res, rej) => {
        openReq.onsuccess = () => res(openReq.result);
        openReq.onerror = () => rej(openReq.error);
      });
      const getById = (store, id) => new Promise((res, rej) => {
        const tx = idb.transaction(store, 'readonly');
        const req = tx.objectStore(store).get(id);
        req.onsuccess = () => res(req.result || null);
        req.onerror = () => rej(req.error);
      });
      const b1 = await getById('bankAccounts', 'rel11_b1');
      const fd1 = await getById('fixedDeposits', 'rel11_fd1');
      const cc1 = await getById('creditCards', 'rel11_cc1');
      const inv1 = await getById('investmentHoldings', 'rel11_inv1');
      const tx1 = await getById('cashflowTransactions', 'rel11_tx1');
      const kh1 = await getById('khatabookEntries', 'rel11_kh1');
      const settings = await getById('settings', 'default');
      const out = {
        rawVersion: idb.version,
        storeCount: idb.objectStoreNames.length,
        banksOk: Boolean(b1 && b1.balance === 145000),
        fdOk: Boolean(fd1 && fd1.currentValue === 53600),
        cardOk: Boolean(cc1 && cc1.currentOutstanding === 18500),
        investmentOk: Boolean(inv1 && inv1.symbol === 'TCS'),
        cashflowOk: Boolean(tx1 && tx1.amount === 92000),
        khataOk: Boolean(kh1 && kh1.remainingAmount === 3000),
        contactOk: Boolean(Array.isArray(settings?.khatabookContacts) && settings.khatabookContacts.some((c) => c.id === 'rel11_kc1')),
        passcodeHashOk: settings?.passcodeHash === 'rel11_synthetic_hash_preserved',
        themeId: settings?.appearance?.themeId,
        computedBg: getComputedStyle(document.body).backgroundColor,
      };
      idb.close();
      return out;
    });

    await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'desktop-dark-home.png') });

    // Wait for production SW (registered by src/main.tsx) to activate & control the client before warming lazy routes
    await netPage.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
        await new Promise((r) => setTimeout(r, 400));
      }
    });
    const swControlledBeforeWarm = await netPage.evaluate(() => Boolean(navigator.serviceWorker?.controller));
    if (!swControlledBeforeWarm) {
      await netPage.reload({ waitUntil: 'networkidle' });
      await waitPastSplash(netPage, 1000);
    }

    // ─── 2. Warm SW cache across modules + Verify PDF On-Demand Lazy Load ─
    capturePhase = 'warm_routes';
    const routesToWarm = [
      { hash: '#/accounts', name: 'accounts' },
      { hash: '#/credit', name: 'credit' },
      { hash: '#/cashflow', name: 'cashflow' },
      { hash: '#/cashflow/data-management', name: 'cashflow_data_management' },
      { hash: '#/khatabook', name: 'khatabook' },
      { hash: '#/settings/reset-recovery', name: 'reset_recovery' },
      { hash: '#/analytics', name: 'analytics' },
      { hash: '#/developer', name: 'developer' },
    ];

    let developerPortrait = null;
    for (const r of routesToWarm) {
      await netPage.goto(`${baseUrl}/${r.hash}`, { waitUntil: 'networkidle' });
      await netPage.waitForTimeout(700);
      if (r.name === 'developer') {
        developerPortrait = await netPage.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll('img')).map((img) => ({
            src: img.getAttribute('src') || '',
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          }));
          return imgs;
        });
        await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'developer-profile.png') });
      }
    }

    // Trigger PDF Export Modal on #/credit and verify on-demand vendor-pdf load!
    capturePhase = 'pdf_modal_open';
    await netPage.goto(`${baseUrl}/#/credit`, { waitUntil: 'networkidle' });
    await netPage.waitForTimeout(700);
    let pdfModalOpened = false;
    try {
      await netPage.locator('button:has-text("Export PDF")').first().click({ timeout: 5000 });
      await netPage.waitForTimeout(1600);
      pdfModalOpened = await netPage.evaluate(() => {
        const txt = document.body.innerText || '';
        return txt.includes('PDF Statement') || txt.includes('Export Statement') || txt.includes('Download PDF') || txt.includes('Generate PDF');
      });
      await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'pdf-export-modal.png') });
    } catch (err) {
      pdfModalOpened = false;
    }

    // Probe excluded endpoints through the active production SW
    await netPage.evaluate(async () => {
      await navigator.serviceWorker.ready;
      await fetch('/api/health');
      await fetch('/afinity-backup-2027.json');
      await fetch('/cashflow-export.csv');
      await fetch('/private-probe.js');
      await fetch('/assets/not-a-manifest.json');
      await new Promise((r) => setTimeout(r, 900));
    });

    const swReport = await netPage.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      const cacheNames = await caches.keys();
      const byCache = {};
      const allUrls = [];
      for (const name of cacheNames) {
        const c = await caches.open(name);
        const keys = await c.keys();
        const paths = keys.map((k) => new URL(k.url).pathname).sort();
        byCache[name] = paths.length;
        for (const p of paths) allUrls.push(p);
      }
      const unique = Array.from(new Set(allUrls)).sort();
      return {
        activeState: reg?.active?.state || null,
        scope: reg?.scope || null,
        hasController: Boolean(navigator.serviceWorker.controller),
        cacheNames,
        entryCountByCache: byCache,
        totalCachedEntries: unique.length,
        cachedJsCount: unique.filter((u) => u.endsWith('.js')).length,
        cachedCssCount: unique.filter((u) => u.endsWith('.css')).length,
        cachedSafeBackupExportChunks: unique.filter((u) => /\/assets\/.*(backup|export|pdf|cf03).*\.js$/i.test(u)),
        excludedChecks: {
          apiHealthCached: unique.some((u) => u.startsWith('/api/')),
          backupJsonAttachmentCached: unique.includes('/afinity-backup-2027.json'),
          csvExportCached: unique.includes('/cashflow-export.csv'),
          privateProbeCached: unique.includes('/private-probe.js'),
          nonManifestJsonCached: unique.includes('/assets/not-a-manifest.json'),
        },
        cachedIndexHtml: unique.includes('/') || unique.includes('/index.html'),
        cachedManifest: unique.some((u) => u.startsWith('/manifest.json')),
      };
    });

    // Ensure / and /index.html are cached before offline reload test
    await netPage.goto(`${baseUrl}/#/`, { waitUntil: 'networkidle' });
    await netPage.waitForTimeout(800);

    // ─── 3. Offline PWA Reload & Module Navigation ─────────────────────────
    await netCtx.setOffline(true);
    let offlineReloadOk = false;
    let offlineReloadNote = null;
    const offlineRouteResults = [];
    try {
      await netPage.reload({ waitUntil: 'domcontentloaded', timeout: 10000 });
      await waitPastSplash(netPage, 1600);
      const rootInfo = await netPage.evaluate(() => ({
        title: document.title,
        textLen: (document.body.innerText || '').trim().length,
        hasErrorBoundary: (document.body.innerText || '').includes('Something went wrong'),
      }));
      offlineReloadOk = rootInfo.textLen > 100 && rootInfo.title.includes('Afinity') && !rootInfo.hasErrorBoundary;
      offlineRouteResults.push({ route: '#/', ...rootInfo, passed: offlineReloadOk });
      await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'offline-check.png') });

      const offlineRoutes = [
        { hash: '#/accounts', name: 'accounts' },
        { hash: '#/credit', name: 'credit' },
        { hash: '#/cashflow', name: 'cashflow' },
        { hash: '#/khatabook', name: 'khatabook' },
        { hash: '#/settings/reset-recovery', name: 'backup_restore_reset' },
        { hash: '#/analytics', name: 'reports_analytics' },
      ];
      for (const r of offlineRoutes) {
        await netPage.evaluate((h) => { window.location.hash = h; }, r.hash);
        await netPage.waitForTimeout(700);
        const info = await netPage.evaluate(() => ({
          textLen: (document.body.innerText || '').trim().length,
          hasErrorBoundary: (document.body.innerText || '').includes('Something went wrong'),
        }));
        offlineRouteResults.push({ route: r.hash, name: r.name, ...info, passed: info.textLen > 80 && !info.hasErrorBoundary });
      }
    } catch (err) {
      offlineReloadNote = String(err?.message || err);
    } finally {
      await netCtx.setOffline(false);
    }

    // ─── 4. Light Theme (pearl_light) + Mobile 390px Verification ──────────
    await netPage.evaluate(async () => {
      const openReq = indexedDB.open('AfinityDB');
      const idb = await new Promise((res, rej) => {
        openReq.onsuccess = () => res(openReq.result);
        openReq.onerror = () => rej(openReq.error);
      });
      const settings = await new Promise((res, rej) => {
        const tx = idb.transaction('settings', 'readonly');
        const req = tx.objectStore('settings').get('default');
        req.onsuccess = () => res(req.result || {});
        req.onerror = () => rej(req.error);
      });
      await new Promise((res, rej) => {
        const tx = idb.transaction('settings', 'readwrite');
        tx.objectStore('settings').put({
          ...settings,
          id: 'default',
          theme: 'pearl_light',
          appearance: { ...(settings.appearance || {}), themeId: 'pearl_light', themeMode: 'light', launchMode: 'instant' },
        });
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      idb.close();
      localStorage.setItem('afinity_theme', 'pearl_light');
      localStorage.setItem('afinity_appearance', JSON.stringify({ themeId: 'pearl_light', themeMode: 'light', launchMode: 'instant' }));
    });
    await netPage.goto(`${baseUrl}/#/`, { waitUntil: 'networkidle' });
    await netPage.reload({ waitUntil: 'networkidle' });
    await waitPastSplash(netPage, 1200);
    const pearlLightBg = await netPage.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'desktop-light-home.png') });

    // Mobile 390x844
    await netPage.setViewportSize({ width: 390, height: 844 });
    await netPage.goto(`${baseUrl}/#/`, { waitUntil: 'networkidle' });
    await netPage.waitForTimeout(700);
    const mobileHomeOverflow = await netPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'mobile-390-home.png') });

    await netPage.goto(`${baseUrl}/#/credit`, { waitUntil: 'networkidle' });
    await netPage.waitForTimeout(700);
    const mobileCreditOverflow = await netPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    await netPage.screenshot({ path: path.join(EVIDENCE_DIR, 'mobile-390-credit.png') });

    await netCtx.close();

    // ─── Write Evidence JSON Files ─────────────────────────────────────────
    const initialJsRequests = initialRequests.filter((r) => r.pathname.endsWith('.js'));
    const pdfRequestsInitial = initialRequests.filter((r) => r.pathname.includes('vendor-pdf') || r.pathname.includes('PdfExportModal'));
    const pdfRequestsOnModal = allRequests.filter((r) => r.phase === 'pdf_modal_open' && (r.pathname.includes('vendor-pdf') || r.pathname.includes('PdfExportModal')));
    const rechartsStaticPreloaded = staticModulePreloads.some((h) => h.includes('vendor-recharts'));
    const pdfStaticPreloaded = staticModulePreloads.some((h) => h.includes('vendor-pdf'));
    const rechartsRuntimePreloaded = runtimeModulePreloads.some((h) => h.includes('vendor-recharts'));
    const removedPhotoRequested = allRequests.some((r) => r.pathname.includes('20260330_122435_c1203c64'));

    const networkReport = {
      verifiedAt: new Date().toISOString(),
      target: 'local production dist/ (NODE_ENV=production)',
      staticIndexModulePreloads: staticModulePreloads,
      runtimeDomModulePreloadsAfterHomeMount: runtimeModulePreloads,
      pdfPreloadedInHtml: pdfStaticPreloaded,
      rechartsPreloadedInHtml: rechartsStaticPreloaded,
      rechartsDynamicallyPreloadedAfterHomeMount: rechartsRuntimePreloaded,
      initialRequestCount: initialRequests.length,
      initialJsRequestCount: initialJsRequests.length,
      initialJsPathnames: initialJsRequests.map((r) => r.pathname),
      vendorPdfRequestedOnInitialLoad: pdfRequestsInitial.length > 0,
      vendorRechartsRequestedOnInitialMount: initialRequests.some((r) => r.pathname.includes('vendor-recharts')),
      vendorRechartsNote: rechartsStaticPreloaded
        ? 'Unexpectedly preloaded in static dist/index.html'
        : 'Detached from static dist/index.html <link rel="modulepreload">; HomePage lazy-loads chart components via Suspense after mount, triggering dynamic modulepreload when HomePage renders.',
      pdfLazyLoadVerification: {
        modalOpened: pdfModalOpened,
        chunksRequestedOnOpen: pdfRequestsOnModal.map((r) => r.pathname),
        passed: pdfRequestsInitial.length === 0 && pdfModalOpened && pdfRequestsOnModal.some((r) => r.pathname.includes('vendor-pdf')),
      },
      removedPhotoRequested,
    };
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'network-bundle-verification.json'), JSON.stringify(networkReport, null, 2));

    const swPassed =
      swReport.activeState === 'activated' &&
      swReport.cacheNames.includes('afinity-vault-v8') &&
      swReport.cachedSafeBackupExportChunks.length > 0 &&
      !swReport.excludedChecks.apiHealthCached &&
      !swReport.excludedChecks.backupJsonAttachmentCached &&
      !swReport.excludedChecks.csvExportCached &&
      !swReport.excludedChecks.privateProbeCached &&
      !swReport.excludedChecks.nonManifestJsonCached;

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'service-worker-cache-verification.json'), JSON.stringify({
      verifiedAt: new Date().toISOString(),
      expectedCacheName: 'afinity-vault-v8',
      passed: swPassed,
      ...swReport,
    }, null, 2));

    const offlinePassed = offlineReloadOk && offlineRouteResults.every((r) => r.passed);
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'offline-browser-verification.json'), JSON.stringify({
      verifiedAt: new Date().toISOString(),
      target: 'local production dist/ with warmed afinity-vault-v8 cache',
      offlineReloadOk,
      offlineReloadNote,
      routes: offlineRouteResults,
      passed: offlinePassed,
      firstUseLimitationNote: 'Lazy-loaded feature modules are available offline after first online visit. Opening an unvisited lazy module for the very first time while offline requires connectivity.',
    }, null, 2));

    const vaultPassed =
      postReloadCheck.rawVersion === 110 &&
      postReloadCheck.storeCount === 20 &&
      postReloadCheck.banksOk &&
      postReloadCheck.fdOk &&
      postReloadCheck.cardOk &&
      postReloadCheck.investmentOk &&
      postReloadCheck.cashflowOk &&
      postReloadCheck.khataOk &&
      postReloadCheck.contactOk &&
      postReloadCheck.passcodeHashOk;

    const devPortraitOk = Array.isArray(developerPortrait) && developerPortrait.some((img) => img.src.includes('amit-kiran-kar.webp') && img.naturalWidth > 0);

    const summary = {
      verifiedAt: new Date().toISOString(),
      release: 'v3.0.0 (REL 01.1)',
      networkPdfLazyLoadPassed: networkReport.pdfLazyLoadVerification.passed,
      pdfPreloadedInHtml: pdfStaticPreloaded,
      rechartsPreloadedInHtml: rechartsStaticPreloaded,
      rechartsDynamicallyPreloadedAfterHomeMount: rechartsRuntimePreloaded,
      vendorPdfRequestedInitially: networkReport.vendorPdfRequestedOnInitialLoad,
      removedPhotoRequested,
      swRegisteredByApp: Boolean(swReport.activeState === 'activated'),
      swCachePassed: swPassed,
      swCachedJsCount: swReport.cachedJsCount,
      swCachedCssCount: swReport.cachedCssCount,
      swSafeChunksCachedCount: swReport.cachedSafeBackupExportChunks.length,
      offlineVerificationPassed: offlinePassed,
      vaultPreservationPassed: vaultPassed,
      seedSchema: seedResult,
      pearlLightRenderedBg: pearlLightBg,
      darkRenderedBg: postReloadCheck.computedBg,
      mobileHomeOverflow,
      mobileCreditOverflow,
      developerPortraitOk: devPortraitOk,
      developerPortrait,
      consoleErrors: netConsoleErrors,
      pageErrors: netPageErrors,
      httpErrors: netHttpErrors,
    };
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'release-summary.json'), JSON.stringify(summary, null, 2));

    console.log('REL01_1_VERIFY_DONE', JSON.stringify(summary, null, 2));
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('REL01_1_VERIFY_FAILED:', err);
  process.exit(1);
});
