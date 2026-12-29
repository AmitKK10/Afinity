import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui15-evidence');
const UI14_DIR = path.resolve('docs/ui14-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(UI14_DIR, { recursive: true });

const FALLBACK_BIN =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const LAUNCH_OPTS = {
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-precise-memory-info',
  ],
  ...(fs.existsSync(FALLBACK_BIN) ? { executablePath: FALLBACK_BIN } : {}),
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

const THEMES = [
  'titanium_dark',
  'midnight_amoled',
  'royal_sapphire',
  'emerald_wealth',
  'luxury_gold',
  'graphite_silver',
  'aurora_violet',
  'pearl_light',
  'high_contrast_light',
];

const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1280, 1440];

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath.startsWith('/api/')) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Offline static server' }));
        return;
      }
      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': urlPath.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function applyAppearance(page, { themeId = 'titanium_dark', privacyMode = false, url = null } = {}) {
  const legacyTheme =
    themeId === 'pearl_light'
      ? 'light'
      : themeId === 'high_contrast_light'
      ? 'light_contrast'
      : themeId;
  await page.evaluate(
    async ({ tid, ltid, priv }) => {
      try {
        localStorage.setItem('afinity_theme', ltid);
        localStorage.setItem('afinity_privacy_mode', priv ? '1' : '0');
        const raw = localStorage.getItem('afinity_appearance');
        const parsed = raw ? JSON.parse(raw) : {};
        localStorage.setItem(
          'afinity_appearance',
          JSON.stringify({ ...parsed, version: 1, themeId: tid })
        );
      } catch {
        // ignore
      }
      await new Promise((resolve) => {
        const req = indexedDB.open('AfinityDB');
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(['settings'], 'readwrite');
            const store = tx.objectStore('settings');
            const g = store.get('user_settings');
            g.onsuccess = () => {
              const existing = g.result || { id: 'user_settings' };
              store.put({
                ...existing,
                theme: ltid,
                appearance: {
                  ...(existing.appearance || {}),
                  version: 1,
                  themeId: tid,
                },
              });
            };
            tx.oncomplete = () => { db.close(); resolve(); };
            tx.onerror = () => { db.close(); resolve(); };
          } catch {
            db.close();
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    },
    { tid: themeId, ltid: legacyTheme, priv: privacyMode }
  );
  if (url) {
    await page.goto(url, { waitUntil: 'networkidle' });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
}

async function checkHorizontalOverflow(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
  }));
}

async function waitForSelectorClean(page, selector, timeout = 25000) {
  await page.waitForSelector(selector, { timeout });
  await page.waitForTimeout(350);
}

async function dismissWelcomeModal(page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const modal = page.locator('#afinity-modal');
    if ((await modal.count()) === 0) break;
    const btn = modal.getByRole('button', { name: /understand|continue|got it|accept|close|start|explore|skip/i }).first();
    if (await btn.count()) {
      await btn.click({ force: true }).catch(() => {});
      await page.waitForTimeout(300);
    } else {
      await page.keyboard.press('Escape').catch(() => {});
      await page.waitForTimeout(250);
    }
  }
}

async function navigateSpa(page, route) {
  const t0 = Date.now();
  await page.evaluate((r) => {
    window.location.hash = r;
  }, route);
  const sel =
    route.startsWith('/health') ? '#afinity-financial-health-hero' :
    route.startsWith('/integrity') || route.startsWith('/reconciliation') ? '#afinity-integrity-hero' :
    route.startsWith('/analysis') ? '#afinity-intelligence-hero' :
    '#data-health-trigger';
  await page.waitForSelector(sel, { timeout: 25000 });
  await page.waitForTimeout(80);
  return Date.now() - t0;
}

async function main() {
  // Collect gzip bundle sizes for UI 15 chunks
  const assetsDir = path.join(DIST_DIR, 'assets');
  const assetFiles = fs.readdirSync(assetsDir).filter((f) => /\.(js|css)$/.test(f));
  const chunkSizes = {};
  for (const f of assetFiles) {
    if (/^(index-|FinancialHealthPage-|DataIntegrityPage-|AnalysisPage-|CashflowPage-|CashflowUpcomingView-|CashflowAnalyticsView-)/.test(f)) {
      const buf = fs.readFileSync(path.join(assetsDir, f));
      chunkSizes[f] = `${(zlib.gzipSync(buf).length / 1024).toFixed(2)} KB gz`;
    }
  }

  const { server, url } = await startStaticServer();
  const browser = await chromium.launch(LAUNCH_OPTS);
  const consoleErrors = [];
  const pageErrors = [];
  const report = {
    capturedAt: new Date().toISOString(),
    environment: 'Headless Chromium (Playwright) — NOT physical Samsung Galaxy S23 FE',
    chunkSizes,
    overflowResults: { themes: {}, widths: {} },
    navTimings4xCpu: {},
    emptyVaultChecks: {},
    homeIntegrityStatus: null,
    consoleErrors,
    pageErrors,
  };

  try {
    const context = await browser.newContext({
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Boot Home & seed demo vault naturally
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForSelector('#data-health-trigger', { timeout: 30000 });
    await page.waitForTimeout(600);
    await dismissWelcomeModal(page);

    // Record Home DataHealthIndicator text (verify zero mismatches!)
    report.homeIntegrityStatus = await page.locator('#data-health-trigger').innerText();
    await page.screenshot({ path: path.join(OUT_DIR, 'home_summaries_dark.png'), fullPage: false });

    // Capture expanded UI 14 Spending Intelligence section into UI 15 evidence (leaving docs/ui14-evidence untouched)
    await page.goto(`${url}/#/analysis`, { waitUntil: 'networkidle' });
    await waitForSelectorClean(page, '#afinity-intelligence-hero');
    const spendingBtn = page.getByRole('button', { name: /Spending Intelligence/i }).first();
    if (await spendingBtn.count()) {
      await spendingBtn.scrollIntoViewIfNeeded();
      await spendingBtn.click();
      await page.waitForTimeout(350);
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'analysis_spending_expanded_dark.png'), fullPage: false });

    // Financial Vitality Center — Dark modes
    await page.goto(`${url}/#/health`, { waitUntil: 'networkidle' });
    await waitForSelectorClean(page, '#afinity-financial-health-hero');
    await page.screenshot({ path: path.join(OUT_DIR, 'health_overview_dark.png'), fullPage: true });

    await page.getByRole('tab', { name: 'Factor Analysis' }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'health_factors_dark.png'), fullPage: true });

    await page.getByRole('tab', { name: 'Methodology' }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'health_methodology_dark.png'), fullPage: true });

    // Financial Vitality — Light mode (pearl_light)
    await applyAppearance(page, { themeId: 'pearl_light', url: `${url}/#/health` });
    await waitForSelectorClean(page, '#afinity-financial-health-hero');
    await page.screenshot({ path: path.join(OUT_DIR, 'health_overview_light.png'), fullPage: true });

    // Vault Integrity Center — Light mode
    await page.goto(`${url}/#/integrity`, { waitUntil: 'networkidle' });
    await waitForSelectorClean(page, '#afinity-integrity-hero');
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_overview_light.png'), fullPage: true });

    // Switch back to Titanium Dark for Integrity modes & modals
    await applyAppearance(page, { themeId: 'titanium_dark', url: `${url}/#/integrity` });
    await waitForSelectorClean(page, '#afinity-integrity-hero');
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_overview_dark.png'), fullPage: true });

    // Issue Ledger + Discrepancy Detail Modal
    await page.getByRole('tab', { name: /Issue Ledger/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_issues_dark.png'), fullPage: true });

    // Open first discrepancy/warning row if present
    const firstRow = page.locator('#integrity-check-table button').filter({ hasText: /chk/i }).first();
    if (await firstRow.count()) {
      await firstRow.click();
      await page.waitForSelector('#discrepancy-detail-modal', { timeout: 10000 });
      await page.screenshot({ path: path.join(OUT_DIR, 'integrity_discrepancy_modal.png'), fullPage: false });
      await page.getByRole('button', { name: 'Close', exact: true }).click();
      await page.waitForTimeout(200);
    }

    // Check Inventory (19)
    await page.getByRole('tab', { name: /Check Inventory/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_inventory_dark.png'), fullPage: true });

    // Reconciliation Studio
    await page.getByRole('tab', { name: /Reconciliation Studio/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_reconciliation_dark.png'), fullPage: true });

    // Diagnostic Export Redacted Preview
    await page.getByRole('button', { name: /Diagnostic Export/i }).click();
    await page.waitForSelector('#diagnostic-export-modal', { timeout: 10000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_diagnostic_export_redacted.png'), fullPage: false });
    await page.getByRole('button', { name: /Close export modal/i }).click();
    await page.waitForTimeout(200);

    // Privacy Mode screenshots
    await applyAppearance(page, { themeId: 'titanium_dark', privacyMode: true, url: `${url}/#/health` });
    await waitForSelectorClean(page, '#afinity-financial-health-hero');
    await page.screenshot({ path: path.join(OUT_DIR, 'health_privacy_mode.png'), fullPage: false });

    await page.goto(`${url}/#/reconciliation`, { waitUntil: 'networkidle' });
    await waitForSelectorClean(page, '#reconciliation-studio-panel');
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_privacy_mode.png'), fullPage: false });

    // Restore Privacy Mode OFF for theme & responsive sweep
    await applyAppearance(page, { themeId: 'titanium_dark', privacyMode: false, url: `${url}/#/health` });

    // All 9 Themes overflow audit + representative captures
    for (const tid of THEMES) {
      await applyAppearance(page, { themeId: tid, url: `${url}/#/health` });
      await waitForSelectorClean(page, '#afinity-financial-health-hero');
      const healthOv = await checkHorizontalOverflow(page);
      await page.goto(`${url}/#/integrity`, { waitUntil: 'networkidle' });
      await waitForSelectorClean(page, '#afinity-integrity-hero');
      const intOv = await checkHorizontalOverflow(page);
      report.overflowResults.themes[tid] = {
        healthOverflowPx: healthOv.overflowPx,
        integrityOverflowPx: intOv.overflowPx,
      };
      if (['royal_sapphire', 'emerald_wealth', 'aurora_violet'].includes(tid)) {
        await page.goto(`${url}/#/health`, { waitUntil: 'networkidle' });
        await waitForSelectorClean(page, '#afinity-financial-health-hero');
        await page.screenshot({ path: path.join(OUT_DIR, `health_theme_${tid}.png`), fullPage: false });
      }
    }

    // All 9 Responsive Widths sweep (titanium_dark)
    await applyAppearance(page, { themeId: 'titanium_dark', url: `${url}/#/health` });
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: w >= 768 ? 900 : 812 });
      await page.waitForTimeout(200);
      await page.goto(`${url}/#/health`, { waitUntil: 'networkidle' });
      await waitForSelectorClean(page, '#afinity-financial-health-hero');
      const hOv = await checkHorizontalOverflow(page);
      await page.goto(`${url}/#/integrity`, { waitUntil: 'networkidle' });
      await waitForSelectorClean(page, '#afinity-integrity-hero');
      const iOv = await checkHorizontalOverflow(page);
      report.overflowResults.widths[w] = {
        healthOverflowPx: hOv.overflowPx,
        integrityOverflowPx: iOv.overflowPx,
      };
      if ([320, 360, 1280, 1440].includes(w)) {
        await page.goto(`${url}/#/health`, { waitUntil: 'networkidle' });
        await waitForSelectorClean(page, '#afinity-financial-health-hero');
        await page.screenshot({ path: path.join(OUT_DIR, `health_width_${w}.png`), fullPage: false });
      }
    }

    // 4× CPU Throttled Mobile Navigation Timings (fresh mobile context)
    const perfContext = await browser.newContext({
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2,
    });
    const perfPage = await perfContext.newPage();
    const cdp = await perfContext.newCDPSession(perfPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await perfPage.goto(url, { waitUntil: 'networkidle' });
    await perfPage.waitForSelector('#data-health-trigger', { timeout: 30000 });
    await perfPage.waitForTimeout(500);
    await dismissWelcomeModal(perfPage);

    report.navTimings4xCpu.homeToHealthColdMs = await navigateSpa(perfPage, '/health');
    await navigateSpa(perfPage, '/');
    report.navTimings4xCpu.homeToIntegrityColdMs = await navigateSpa(perfPage, '/integrity');
    report.navTimings4xCpu.integrityToAnalysisColdMs = await navigateSpa(perfPage, '/analysis');
    report.navTimings4xCpu.analysisToHealthWarmMs = await navigateSpa(perfPage, '/health');
    const heap = await perfPage.evaluate(() =>
      performance.memory ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100 : null
    );
    report.navTimings4xCpu.jsHeapMb = heap;
    await perfContext.close();

    // Fresh context: Home -> Analysis cold (isolated comparison vs UI 14's 4,461 ms)
    const coldContext = await browser.newContext({
      viewport: { width: 412, height: 915 },
      deviceScaleFactor: 2,
    });
    const coldPage = await coldContext.newPage();
    const coldCdp = await coldContext.newCDPSession(coldPage);
    await coldCdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await coldPage.goto(url, { waitUntil: 'networkidle' });
    await coldPage.waitForSelector('#data-health-trigger', { timeout: 30000 });
    await coldPage.waitForTimeout(500);
    report.navTimings4xCpu.homeToAnalysisColdIsolatedMs = await navigateSpa(coldPage, '/analysis');
    await coldContext.close();

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
