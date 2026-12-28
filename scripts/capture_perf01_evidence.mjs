import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const MODE = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1] || 'baseline';
const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/perf01-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FALLBACK_BIN = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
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

async function waitForAppReady(page) {
  await page.waitForFunction(
    () => {
      const h1 = document.querySelector('h1');
      const main = document.querySelector('#main-content');
      return Boolean(main && h1 && document.body.innerText.length > 80);
    },
    { timeout: 30000 }
  );
  // Let splash finish cleanly if active
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const splash = document.querySelector('[data-testid="splash-screen"]');
    if (splash) splash.remove();
  });
}

async function installPerfObservers(page) {
  await page.evaluate(() => {
    if (window.__perf01Installed) return;
    window.__perf01Installed = true;
    window.__perf01LongTasks = [];
    try {
      const po = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          window.__perf01LongTasks.push({
            startTime: entry.startTime,
            duration: entry.duration,
          });
        }
      });
      po.observe({ type: 'longtask', buffered: false });
    } catch {
      // Browser may not support longtask observer
    }
  });
}

async function seedSyntheticTransactions(page, count) {
  return await page.evaluate(async (targetCount) => {
    const openDb = () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open('AfinityDB');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

    const db = await openDb();
    const tx = db.transaction(['cashflowTransactions'], 'readwrite');
    const store = tx.objectStore('cashflowTransactions');

    // Clear existing seeded synthetic records before seeding exact targetCount
    await new Promise((res, rej) => {
      const req = store.clear();
      req.onsuccess = res;
      req.onerror = rej;
    });

    const categories = [
      { id: 'cat_exp_food', name: 'Food & Dining', sub: 'Groceries', type: 'EXPENSE' },
      { id: 'cat_exp_transport', name: 'Transportation', sub: 'Fuel', type: 'EXPENSE' },
      { id: 'cat_exp_bills', name: 'Bills & Utilities', sub: 'Electricity', type: 'EXPENSE' },
      { id: 'cat_exp_shopping', name: 'Shopping', sub: 'Electronics', type: 'EXPENSE' },
      { id: 'cat_exp_health', name: 'Health & Fitness', sub: 'Pharmacy', type: 'EXPENSE' },
      { id: 'cat_inc_salary', name: 'Salary & Compensation', sub: 'Monthly Salary', type: 'INCOME' },
      { id: 'cat_inc_dividend', name: 'Investments', sub: 'Dividends', type: 'INCOME' },
    ];
    const merchants = [
      'Swiggy', 'BigBasket', 'Shell Petrol', 'BESCOM', 'Amazon India',
      'Apollo Pharmacy', 'Blue Tokai', 'Zomato', 'DMart', 'Airtel Fiber',
    ];
    const accounts = ['HDFC Salary Account', 'ICICI Savings', 'Cash Wallet', 'Paytm Wallet'];

    const now = new Date();
    const baseYear = now.getFullYear();
    const baseMonth = now.getMonth();

    const batchSize = 2000;
    let written = 0;
    while (written < targetCount) {
      const chunkTx = db.transaction(['cashflowTransactions'], 'readwrite');
      const chunkStore = chunkTx.objectStore('cashflowTransactions');
      const end = Math.min(targetCount, written + batchSize);
      for (let i = written; i < end; i++) {
        const isTransfer = i % 17 === 0;
        const isCardPayment = !isTransfer && i % 29 === 0;
        const cat = categories[i % categories.length];
        const type = isTransfer ? 'TRANSFER' : isCardPayment ? 'CARD_PAYMENT' : cat.type;
        const monthsAgo = i % 18;
        const day = (i % 27) + 1;
        const d = new Date(baseYear, baseMonth - monthsAgo, day);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        const dateStr = `${yyyy}-${mm}-${dd}`;
        const acc = accounts[i % accounts.length];
        const dstAcc = accounts[(i + 1) % accounts.length];
        const amount = type === 'INCOME' ? 12000 + (i % 45) * 1000 : 120 + (i % 97) * 45;

        chunkStore.put({
          id: `perf_tx_${i}`,
          type,
          categoryId: cat.id,
          categoryName: type === 'TRANSFER' ? 'Internal Transfer' : type === 'CARD_PAYMENT' ? 'Credit Card Bill' : cat.name,
          subcategoryName: type === 'TRANSFER' ? '' : type === 'CARD_PAYMENT' ? '' : cat.sub,
          amount,
          date: dateStr,
          sourceTime: `${String(8 + (i % 13)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}:00`,
          paymentSourceType: 'bank',
          paymentSourceId: 'bank_hdfc_salary',
          paymentSourceName: acc,
          sourceAccountName: acc,
          ...(type === 'TRANSFER' || type === 'CARD_PAYMENT'
            ? { destinationType: type === 'CARD_PAYMENT' ? 'credit_card' : 'bank', destinationName: dstAcc, sourceToAccountName: dstAcc }
            : {}),
          merchant: merchants[i % merchants.length],
          description: `${merchants[i % merchants.length]} #${i}`,
          notes: `Synthetic PERF01 record ${i}`,
          source: i % 3 === 0 ? 'MONEY_MANAGER' : 'AFINITY_NATIVE',
          balanceImpactMode: i % 3 === 0 ? 'TRACKING_ONLY' : 'LINKED_ACCOUNTING',
          createdAt: `${dateStr}T10:00:00.000Z`,
          updatedAt: `${dateStr}T10:00:00.000Z`,
        });
      }
      await new Promise((res, rej) => {
        chunkTx.oncomplete = res;
        chunkTx.onerror = () => rej(chunkTx.error);
      });
      written = end;
    }

    const countTx = db.transaction(['cashflowTransactions'], 'readonly');
    const finalCount = await new Promise((res, rej) => {
      const r = countTx.objectStore('cashflowTransactions').count();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return finalCount;
  }, count);
}

async function getDbTxCount(page) {
  return await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const tx = db.transaction(['cashflowTransactions'], 'readonly');
    const cnt = await new Promise((res, rej) => {
      const r = tx.objectStore('cashflowTransactions').count();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    db.close();
    return cnt;
  });
}

const hasRealMainContent = () => {
  const m = document.querySelector('main');
  return Boolean(m && m.innerText.trim().length > 40 && !document.querySelector('.af-skeleton'));
};

const ROUTE_READY_CHECKS = {
  '/': () => document.title.startsWith('Executive Command Center') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/cashflow': () => document.title.startsWith('Cashflow Ledger') && Boolean(document.querySelector('#cashflow-view-transactions-btn') && document.querySelector('#cashflow-search-input')),
  '/cashflow/upcoming': () => document.title.startsWith('Upcoming') && Boolean(document.querySelector('#cashflow-view-upcoming-btn')) && !document.querySelector('#cashflow-search-input') && !document.querySelector('.af-skeleton'),
  '/cashflow/analytics': () => document.title.startsWith('Cashflow Analytics') && Boolean(document.querySelector('#cashflow-view-analytics-btn')) && !document.querySelector('#cashflow-search-input') && !document.querySelector('.af-skeleton'),
  '/accounts': () => document.title.startsWith('Accounts') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/investments': () => document.title.startsWith('Investment') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/credit': () => document.title.startsWith('Credit Cards') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/health': () => document.title.startsWith('Financial Health') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/integrity': () => document.title.startsWith('Data Integrity') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
  '/analysis': () => document.title.startsWith('Portfolio Analytics') && Boolean(document.querySelector('main')?.innerText.trim().length > 40 && !document.querySelector('.af-skeleton')),
};

async function measureNavigation(page, targetRoute, label, cdpRequestsTracker) {
  await page.evaluate(() => {
    window.__perf01LongTasks = [];
  });
  const reqStartCount = cdpRequestsTracker ? cdpRequestsTracker.assetRequests : 0;

  const t0 = await page.evaluate((route) => {
    const start = performance.now();
    window.location.hash = `#${route}`;
    return start;
  }, targetRoute);

  const checkFn = ROUTE_READY_CHECKS[targetRoute] || (() => Boolean(document.querySelector('main') && !document.querySelector('.af-skeleton')));
  try {
    await page.waitForFunction(checkFn, { timeout: 25000 });
  } catch (err) {
    const diag = await page.evaluate(() => ({
      hash: window.location.hash,
      title: document.title,
      hasSkeleton: Boolean(document.querySelector('.af-skeleton')),
      hasSearch: Boolean(document.querySelector('#cashflow-search-input')),
      textSample: document.body.innerText.slice(0, 160),
    }));
    console.error(`[TIMEOUT] ${label} -> ${targetRoute}:`, diag);
    throw err;
  }

  const metrics = await page.evaluate(async (startMs) => {
    // Wait two rAF ticks to ensure layout + paint committed
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const end = performance.now();
    const tasks = window.__perf01LongTasks || [];
    const totalLongTaskMs = tasks.reduce((s, t) => s + t.duration, 0);
    const maxLongTaskMs = tasks.reduce((m, t) => Math.max(m, t.duration), 0);
    const mem = performance.memory
      ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100
      : null;
    return {
      elapsedToContentMs: Math.round((end - startMs) * 10) / 10,
      longTaskCount: tasks.length,
      totalLongTaskMs: Math.round(totalLongTaskMs * 10) / 10,
      maxLongTaskMs: Math.round(maxLongTaskMs * 10) / 10,
      domNodes: document.getElementsByTagName('*').length,
      usedJSHeapMB: mem,
    };
  }, t0);

  const assetRequests = cdpRequestsTracker ? cdpRequestsTracker.assetRequests - reqStartCount : 0;
  console.log(`  [${label}] ${metrics.elapsedToContentMs}ms (LT:${metrics.longTaskCount} max:${metrics.maxLongTaskMs}ms dom:${metrics.domNodes} req:${assetRequests})`);
  return { pair: label, route: targetRoute, ...metrics, assetRequests };
}

const NAV_PAIRS = [
  ['/', '/cashflow', 'Home -> Cashflow'],
  ['/cashflow', '/', 'Cashflow -> Home'],
  ['/', '/accounts', 'Home -> Accounts'],
  ['/accounts', '/cashflow', 'Accounts -> Cashflow'],
  ['/cashflow', '/accounts', 'Cashflow -> Accounts'],
  ['/', '/investments', 'Home -> Investments'],
  ['/investments', '/cashflow', 'Investments -> Cashflow'],
  ['/', '/credit', 'Home -> Credit'],
  ['/credit', '/cashflow', 'Credit -> Cashflow'],
  ['/', '/health', 'Home -> Health'],
  ['/', '/integrity', 'Home -> Integrity'],
  ['/', '/analysis', 'Home -> Analysis'],
  ['/cashflow', '/cashflow/upcoming', 'Cashflow -> Upcoming'],
  ['/cashflow', '/cashflow/analytics', 'Cashflow -> Analytics'],
];

async function runSuite() {
  const { server, url } = await startStaticServer();
  const browser = await chromium.launch(LAUNCH_OPTS);
  const report = {
    mode: MODE,
    capturedAt: new Date().toISOString(),
    environment: {
      node: process.version,
      chromium: browser.version(),
      emulation: 'Headless Chromium (NOT physical Samsung Galaxy S23 FE)',
    },
    desktopFirstAndWarm: [],
    mobileThrottled4x: [],
    datasetScaling: [],
    effectIntensities: [],
    memoryStress30Cycles: null,
    errors: { pageErrors: [], consoleErrors: [], nativeDialogs: [] },
  };

  try {
    // --- 1. DESKTOP (1280x800), 1,254 tx (MM-01 size), ALL 14 pairs FIRST-TIME (fresh load per pair? No: sequential cold chunks + warm pass) ---
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      const tracker = { assetRequests: 0 };
      page.on('request', (req) => {
        if (req.url().includes('/assets/')) tracker.assetRequests += 1;
      });
      page.on('pageerror', (e) => report.errors.pageErrors.push(`desktop: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error') report.errors.consoleErrors.push(`desktop: ${m.text()}`);
      });
      page.on('dialog', async (d) => {
        report.errors.nativeDialogs.push(d.message());
        await d.dismiss();
      });

      await page.addInitScript(() => {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem('afinity_splash_seen', 'true');
      });

      await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await seedSyntheticTransactions(page, 1254);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await installPerfObservers(page);

      // Capture first-time pass
      for (const [from, to, label] of NAV_PAIRS) {
        await page.evaluate((r) => { window.location.hash = `#${r}`; }, from);
        await page.waitForFunction(ROUTE_READY_CHECKS[from] || (() => true), { timeout: 20000 });
        await page.waitForTimeout(80);
        const first = await measureNavigation(page, to, label, tracker);
        report.desktopFirstAndWarm.push({ phase: 'first', ...first });
      }

      // Screenshot desktop Cashflow
      await page.evaluate(() => { window.location.hash = '#/cashflow'; });
      await page.waitForFunction(ROUTE_READY_CHECKS['/cashflow'], { timeout: 20000 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT_DIR, `${MODE}_cashflow_desktop.png`), fullPage: false });

      // Capture repeated (warm) pass
      for (const [from, to, label] of NAV_PAIRS) {
        await page.evaluate((r) => { window.location.hash = `#${r}`; }, from);
        await page.waitForFunction(ROUTE_READY_CHECKS[from] || (() => true), { timeout: 20000 });
        await page.waitForTimeout(60);
        const warm = await measureNavigation(page, to, label, tracker);
        report.desktopFirstAndWarm.push({ phase: 'warm', ...warm });
      }

      await ctx.close();
    }

    // --- 2. MOBILE 390x844 + 4x CPU THROTTLING, 1,254 tx, ALL 14 pairs ---
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      const client = await ctx.newCDPSession(page);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const tracker = { assetRequests: 0 };
      page.on('request', (req) => {
        if (req.url().includes('/assets/')) tracker.assetRequests += 1;
      });
      page.on('pageerror', (e) => report.errors.pageErrors.push(`mobile: ${e.message}`));
      page.on('dialog', async (d) => {
        report.errors.nativeDialogs.push(d.message());
        await d.dismiss();
      });

      await page.addInitScript(() => {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem('afinity_splash_seen', 'true');
      });

      await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await seedSyntheticTransactions(page, 1254);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await installPerfObservers(page);

      await page.screenshot({ path: path.join(OUT_DIR, `${MODE}_home_mobile_390.png`), fullPage: false });

      for (const [from, to, label] of NAV_PAIRS) {
        await page.evaluate((r) => { window.location.hash = `#${r}`; }, from);
        await page.waitForFunction(ROUTE_READY_CHECKS[from] || (() => true), { timeout: 30000 });
        await page.waitForTimeout(80);
        const m = await measureNavigation(page, to, label, tracker);
        report.mobileThrottled4x.push({ phase: 'first', ...m });
      }

      await page.evaluate(() => { window.location.hash = '#/cashflow'; });
      await page.waitForFunction(ROUTE_READY_CHECKS['/cashflow'], { timeout: 30000 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT_DIR, `${MODE}_cashflow_mobile_390.png`), fullPage: false });

      // Warm mobile pass on critical routes
      const criticalPairs = [
        ['/', '/cashflow', 'Home -> Cashflow'],
        ['/cashflow', '/', 'Cashflow -> Home'],
        ['/accounts', '/cashflow', 'Accounts -> Cashflow'],
        ['/cashflow', '/accounts', 'Cashflow -> Accounts'],
        ['/', '/investments', 'Home -> Investments'],
        ['/', '/credit', 'Home -> Credit'],
      ];
      for (const [from, to, label] of criticalPairs) {
        await page.evaluate((r) => { window.location.hash = `#${r}`; }, from);
        await page.waitForFunction(ROUTE_READY_CHECKS[from] || (() => true), { timeout: 30000 });
        await page.waitForTimeout(60);
        const m = await measureNavigation(page, to, label, tracker);
        report.mobileThrottled4x.push({ phase: 'warm', ...m });
      }

      // --- 3. EFFECT INTENSITY CHECK (mobile 390px + 4x CPU) ---
      for (const intensity of ['minimal', 'balanced', 'premium', 'cinematic']) {
        await page.evaluate((lvl) => {
          document.documentElement.setAttribute('data-effect-intensity', lvl);
          window.location.hash = '#/';
        }, intensity);
        await page.waitForFunction(ROUTE_READY_CHECKS['/'], { timeout: 30000 });
        await page.waitForTimeout(100);
        const m = await measureNavigation(page, '/cashflow', `Home -> Cashflow (${intensity})`, tracker);
        report.effectIntensities.push({ intensity, ...m });
      }

      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await ctx.close();
    }

    // --- 4. DATASET SCALING (100, 1254, 5000, 10000, 50000 tx) on Home -> Cashflow ---
    for (const size of [100, 1254, 5000, 10000, 50000]) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      });
      const page = await ctx.newPage();
      const client = await ctx.newCDPSession(page);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.addInitScript(() => {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem('afinity_splash_seen', 'true');
      });
      try {
        await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
        await waitForAppReady(page);
        const seeded = await seedSyntheticTransactions(page, size);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForAppReady(page);
        await installPerfObservers(page);

        const first = await measureNavigation(page, '/cashflow', `Scale ${size} first`, null);
        await page.evaluate(() => { window.location.hash = '#/'; });
        await page.waitForFunction(ROUTE_READY_CHECKS['/'], { timeout: 30000 });
        await page.waitForTimeout(80);
        const warm = await measureNavigation(page, '/cashflow', `Scale ${size} warm`, null);

        report.datasetScaling.push({
          requestedCount: size,
          seededCount: seeded,
          status: 'ok',
          first,
          warm,
        });
      } catch (err) {
        report.datasetScaling.push({
          requestedCount: size,
          status: 'error',
          error: err.message,
        });
      }
      await ctx.close();
    }

    // --- 5. MEMORY STRESS TEST (30 cycles across 5 core routes on 1,254 tx) ---
    {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      const page = await ctx.newPage();
      await page.addInitScript(() => {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem('afinity_splash_seen', 'true');
      });
      await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await seedSyntheticTransactions(page, 1254);
      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForAppReady(page);
      await installPerfObservers(page);

      const countBefore = await getDbTxCount(page);
      const heapStart = await page.evaluate(() =>
        performance.memory ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100 : null
      );
      const domStart = await page.evaluate(() => document.getElementsByTagName('*').length);

      const cycleRoutes = ['/cashflow', '/accounts', '/investments', '/credit', '/'];
      const transitionTimes = [];
      for (let cycle = 0; cycle < 6; cycle++) {
        for (const r of cycleRoutes) {
          const m = await measureNavigation(page, r, `c${cycle}_${r}`, null);
          transitionTimes.push(m.elapsedToContentMs);
        }
      }
      await page.waitForTimeout(300);
      const countAfter = await getDbTxCount(page);
      const heapEnd = await page.evaluate(() =>
        performance.memory ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100 : null
      );
      const domEnd = await page.evaluate(() => document.getElementsByTagName('*').length);

      transitionTimes.sort((a, b) => a - b);
      report.memoryStress30Cycles = {
        totalTransitions: transitionTimes.length,
        txCountBefore: countBefore,
        txCountAfter: countAfter,
        dbNeutral: countBefore === countAfter,
        heapStartMB: heapStart,
        heapEndMB: heapEnd,
        heapDeltaMB: heapStart !== null && heapEnd !== null ? Math.round((heapEnd - heapStart) * 100) / 100 : null,
        domNodesStart: domStart,
        domNodesEnd: domEnd,
        medianTransitionMs: transitionTimes[Math.floor(transitionTimes.length / 2)],
        p95TransitionMs: transitionTimes[Math.floor(transitionTimes.length * 0.95)],
        maxTransitionMs: transitionTimes[transitionTimes.length - 1],
      };
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.close();
  }

  const outPath = path.join(OUT_DIR, `${MODE}-report.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`Saved ${outPath}`);

  // Print crisp summary
  console.log(`\n=== ${MODE.toUpperCase()} SUMMARY ===`);
  const dFirst = report.desktopFirstAndWarm.filter((x) => x.phase === 'first');
  const dWarm = report.desktopFirstAndWarm.filter((x) => x.phase === 'warm');
  console.log('Desktop first Home->Cashflow:', dFirst.find((x) => x.pair === 'Home -> Cashflow'));
  console.log('Desktop warm Home->Cashflow:', dWarm.find((x) => x.pair === 'Home -> Cashflow'));
  console.log('Mobile 4x CPU Home->Cashflow:', report.mobileThrottled4x.find((x) => x.phase === 'first' && x.pair === 'Home -> Cashflow'));
  console.log('Mobile 4x CPU warm Home->Cashflow:', report.mobileThrottled4x.find((x) => x.phase === 'warm' && x.pair === 'Home -> Cashflow'));
  console.log('Dataset scaling:');
  for (const s of report.datasetScaling) {
    if (s.status === 'ok') {
      console.log(`  ${s.seededCount} tx -> first=${s.first.elapsedToContentMs}ms (maxLT=${s.first.maxLongTaskMs}ms) warm=${s.warm.elapsedToContentMs}ms (maxLT=${s.warm.maxLongTaskMs}ms)`);
    } else {
      console.log(`  ${s.requestedCount} tx -> ERROR: ${s.error}`);
    }
  }
  console.log('Memory 30 cycles:', report.memoryStress30Cycles);
  console.log('Errors:', report.errors);

  // If optimized mode and baseline exists, generate navigation-comparison.json
  const baselinePath = path.join(OUT_DIR, 'baseline-report.json');
  if (MODE === 'optimized' && fs.existsSync(baselinePath)) {
    const base = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
    const comparePairs = (bList, oList) =>
      bList.map((b) => {
        const o = oList.find((x) => x.phase === b.phase && x.pair === b.pair);
        if (!o) return null;
        const deltaMs = Math.round((o.elapsedToContentMs - b.elapsedToContentMs) * 10) / 10;
        const pct = b.elapsedToContentMs > 0 ? Math.round(((o.elapsedToContentMs - b.elapsedToContentMs) / b.elapsedToContentMs) * 1000) / 10 : 0;
        return {
          phase: b.phase,
          pair: b.pair,
          beforeMs: b.elapsedToContentMs,
          afterMs: o.elapsedToContentMs,
          deltaMs,
          deltaPct: pct,
          beforeMaxLT: b.maxLongTaskMs,
          afterMaxLT: o.maxLongTaskMs,
          beforeDomNodes: b.domNodes,
          afterDomNodes: o.domNodes,
        };
      }).filter(Boolean);

    const comparison = {
      generatedAt: new Date().toISOString(),
      desktop: comparePairs(base.desktopFirstAndWarm, report.desktopFirstAndWarm),
      mobile4xCpu: comparePairs(base.mobileThrottled4x, report.mobileThrottled4x),
      datasetScaling: base.datasetScaling.map((bs) => {
        const os = report.datasetScaling.find((x) => x.requestedCount === bs.requestedCount);
        return {
          txCount: bs.requestedCount,
          beforeFirstMs: bs.first?.elapsedToContentMs ?? null,
          afterFirstMs: os?.first?.elapsedToContentMs ?? null,
          beforeWarmMs: bs.warm?.elapsedToContentMs ?? null,
          afterWarmMs: os?.warm?.elapsedToContentMs ?? null,
          beforeFirstMaxLT: bs.first?.maxLongTaskMs ?? null,
          afterFirstMaxLT: os?.first?.maxLongTaskMs ?? null,
        };
      }),
      memory30Cycles: {
        before: base.memoryStress30Cycles,
        after: report.memoryStress30Cycles,
      },
    };
    const cmpPath = path.join(OUT_DIR, 'navigation-comparison.json');
    fs.writeFileSync(cmpPath, JSON.stringify(comparison, null, 2));
    console.log(`Saved ${cmpPath}`);
  }
}

runSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
