import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui14-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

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

async function waitForAnalysisReady(page) {
  await page.waitForFunction(
    () => {
      const hero = document.querySelector('#afinity-intelligence-hero');
      const skel = document.querySelector('.af-skeleton');
      return Boolean(hero && !skel);
    },
    { timeout: 30000 }
  );
  // Let splash finish naturally or give a tiny settle window
  await page.waitForTimeout(380);
}

async function applyTheme(page, themeId, options = {}) {
  const { privacyMode = false, reload = true } = options;
  await page.evaluate(
    async ({ tid, priv }) => {
      try {
        localStorage.setItem('afinity_theme', tid);
        localStorage.setItem('afinity_privacy_mode', priv ? 'true' : 'false');
        const raw = localStorage.getItem('afinity_appearance');
        const parsed = raw ? JSON.parse(raw) : {};
        localStorage.setItem(
          'afinity_appearance',
          JSON.stringify({ ...parsed, themeId: tid, privacyMode: priv })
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
              const prevApp = existing.appearance || {};
              store.put({
                ...existing,
                id: 'user_settings',
                theme: tid,
                appearance: { ...prevApp, themeId: tid, privacyMode: priv },
                privacyMode: priv,
              });
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
          } catch {
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    },
    { tid: themeId, priv: privacyMode }
  );
  if (reload) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForAnalysisReady(page);
  } else {
    await page.waitForTimeout(220);
  }
}

async function seedRichDataset(page) {
  await page.evaluate(async () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const pad = (n) => String(n).padStart(2, '0');
    const curMonth = `${y}-${pad(m)}`;
    const prevDate = new Date(y, m - 2, 15);
    const prevMonth = `${prevDate.getFullYear()}-${pad(prevDate.getMonth() + 1)}`;
    const prev2Date = new Date(y, m - 3, 15);
    const prev2Month = `${prev2Date.getFullYear()}-${pad(prev2Date.getMonth() + 1)}`;
    const prev3Date = new Date(y, m - 4, 15);
    const prev3Month = `${prev3Date.getFullYear()}-${pad(prev3Date.getMonth() + 1)}`;
    const iso = `${curMonth}-10T10:00:00.000Z`;

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const putAll = (storeName, items) => {
          if (!db.objectStoreNames.contains(storeName)) return;
          const store = tx.objectStore(storeName);
          items.forEach((item) => store.put(item));
        };
        const storeList = [
          'bankAccounts',
          'fixedDeposits',
          'cashHoldings',
          'wallets',
          'walletTransactions',
          'creditLimitGroups',
          'creditCards',
          'creditCardPayments',
          'investmentHoldings',
          'ipoApplications',
          'sips',
          'khatabookEntries',
          'snapshots',
          'transfers',
          'cashflowTransactions',
        ].filter((s) => db.objectStoreNames.contains(s));
        const tx = db.transaction(storeList, 'readwrite');

        putAll('bankAccounts', [
          {
            id: 'bank-hdfc',
            name: 'HDFC Imperia Savings',
            bankName: 'HDFC Bank',
            accountType: 'savings',
            balance: 485000,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
          {
            id: 'bank-icici',
            name: 'ICICI Wealth Savings',
            bankName: 'ICICI Bank',
            accountType: 'savings',
            balance: 215000,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('fixedDeposits', [
          {
            id: 'fd-1',
            name: 'HDFC Senior Reserve FD',
            bankName: 'HDFC Bank',
            principalAmount: 300000,
            currentValue: 318500,
            interestRate: 7.25,
            maturityDate: `${y + 1}-${pad(m)}-15`,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('cashHoldings', [
          {
            id: 'cash-1',
            name: 'Home Emergency Vault',
            location: 'Safe',
            balance: 35000,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('wallets', [
          {
            id: 'wallet-paytm',
            name: 'Paytm UPI Lite',
            provider: 'Paytm',
            walletType: 'UPI_LITE',
            balance: 4200,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('walletTransactions', [
          {
            id: 'wtx-cb-unique',
            walletId: 'wallet-paytm',
            type: 'cashback',
            direction: 'credit',
            amount: 240,
            date: `${curMonth}-11`,
            description: 'UPI Lite Grocery Cashback',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('creditLimitGroups', [
          {
            id: 'grp-hdfc',
            name: 'HDFC Shared Limit Pool',
            issuer: 'HDFC Bank',
            bankName: 'HDFC Bank',
            totalLimit: 400000,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('creditCards', [
          {
            id: 'cc-infinia',
            name: 'Infinia Metal',
            cardName: 'Infinia Metal',
            issuer: 'HDFC Bank',
            bankName: 'HDFC Bank',
            lastFourDigits: '4821',
            owner: 'ME',
            creditLimit: 400000,
            outstanding: 42000,
            outstandingBalance: 42000,
            creditLimitGroupId: 'grp-hdfc',
            sharedLimitGroupId: 'grp-hdfc',
            includeInNetWorth: true,
            billingDay: 18,
            dueDay: 5,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
          {
            id: 'cc-neu',
            name: 'Tata Neu Infinity',
            cardName: 'Tata Neu Infinity',
            issuer: 'HDFC Bank',
            bankName: 'HDFC Bank',
            lastFourDigits: '9912',
            owner: 'ME',
            creditLimit: 400000,
            outstanding: 18000,
            outstandingBalance: 18000,
            creditLimitGroupId: 'grp-hdfc',
            sharedLimitGroupId: 'grp-hdfc',
            includeInNetWorth: true,
            billingDay: 22,
            dueDay: 10,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('creditCardPayments', [
          {
            id: 'ccpay-1',
            cardId: 'cc-infinia',
            cardName: 'Infinia Metal',
            amount: 24000,
            paymentDate: `${curMonth}-05`,
            paymentMethod: 'HDFC Imperia Savings',
            createdAt: iso,
          },
        ]);

        putAll('investmentHoldings', [
          {
            id: 'inv-nifty',
            name: 'Parag Parikh Flexi Cap Direct',
            assetType: 'MUTUAL_FUND',
            type: 'MUTUAL_FUND',
            broker: 'Groww',
            platform: 'Groww',
            investedAmount: 550000,
            currentValue: 692000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
          {
            id: 'inv-equity',
            name: 'HDFC Bank Ltd.',
            assetType: 'EQUITY',
            type: 'EQUITY',
            broker: 'Zerodha',
            platform: 'Zerodha',
            investedAmount: 180000,
            currentValue: 214500,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
          {
            id: 'inv-gold',
            name: 'Sovereign Gold Bond 2029',
            assetType: 'GOLD',
            type: 'GOLD',
            broker: 'Zerodha',
            platform: 'Zerodha',
            investedAmount: 120000,
            currentValue: 158000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('ipoApplications', [
          {
            id: 'ipo-active-1',
            symbol: 'NEXTGEN',
            companyName: 'NextGen Mobility Ltd',
            bankAccountId: 'bank-hdfc',
            applicationDate: `${curMonth}-08`,
            appliedAmount: 15000,
            blockedAmount: 15000,
            ipoStatus: 'applied',
            includeInNetWorth: true,
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('sips', [
          {
            id: 'sip-ppfas',
            fundName: 'Parag Parikh Flexi Cap Direct',
            bankAccountId: 'bank-hdfc',
            amount: 25000,
            deductionDay: 10,
            frequency: 'monthly',
            sipStatus: 'active',
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('khatabookEntries', [
          {
            id: 'kb-rec-1',
            personName: 'Rohan Mehta',
            entryType: 'RECEIVABLE',
            type: 'receivable',
            originalAmount: 12000,
            paidAmount: 4500,
            remainingAmount: 7500,
            amount: 7500,
            isSettled: false,
            status: 'PARTIALLY_PAID',
            dueDate: `${curMonth}-28`,
            includeInNetWorth: true,
            createdAt: iso,
            updatedAt: iso,
          },
          {
            id: 'kb-pay-1',
            personName: 'Ananya Verma',
            entryType: 'PAYABLE',
            type: 'payable',
            originalAmount: 5000,
            paidAmount: 0,
            remainingAmount: 5000,
            amount: 5000,
            isSettled: false,
            status: 'OPEN',
            dueDate: `${curMonth}-25`,
            includeInNetWorth: true,
            createdAt: iso,
            updatedAt: iso,
          },
        ]);

        putAll('transfers', [
          {
            id: 'tr-1',
            fromEntityId: 'bank-hdfc',
            fromEntityName: 'HDFC Imperia Savings',
            toEntityId: 'bank-icici',
            toEntityName: 'ICICI Wealth Savings',
            amount: 20000,
            transferType: 'INTERNAL',
            timestamp: `${curMonth}-06T12:00:00.000Z`,
          },
        ]);

        putAll('snapshots', [
          {
            id: 'snap-1',
            label: 'Quarter Baseline',
            date: `${prev3Month}-28`,
            dateString: `${prev3Month}-28`,
            timestamp: `${prev3Month}-28T18:00:00.000Z`,
            snapshotType: 'manual',
            totalAssets: 1920000,
            totalLiabilities: 88000,
            netWorth: 1832000,
            createdAt: `${prev3Month}-28T18:00:00.000Z`,
          },
          {
            id: 'snap-2',
            label: 'Prior Month Close',
            date: `${prev2Month}-28`,
            dateString: `${prev2Month}-28`,
            timestamp: `${prev2Month}-28T18:00:00.000Z`,
            snapshotType: 'manual',
            totalAssets: 1995000,
            totalLiabilities: 72000,
            netWorth: 1923000,
            createdAt: `${prev2Month}-28T18:00:00.000Z`,
          },
          {
            id: 'snap-3',
            label: 'Last Month Close',
            date: `${prevMonth}-28`,
            dateString: `${prevMonth}-28`,
            timestamp: `${prevMonth}-28T18:00:00.000Z`,
            snapshotType: 'manual',
            totalAssets: 2075000,
            totalLiabilities: 69000,
            netWorth: 2006000,
            createdAt: `${prevMonth}-28T18:00:00.000Z`,
          },
        ]);

        putAll('cashflowTransactions', [
          {
            id: 'tx-sal',
            type: 'INCOME',
            amount: 185000,
            categoryName: 'Salary',
            subcategoryName: 'Monthly Pay',
            date: `${curMonth}-01`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Monthly Executive Salary',
            createdAt: `${curMonth}-01T09:00:00.000Z`,
            updatedAt: `${curMonth}-01T09:00:00.000Z`,
          },
          {
            id: 'tx-sal-prev',
            type: 'INCOME',
            amount: 175000,
            categoryName: 'Salary',
            subcategoryName: 'Monthly Pay',
            date: `${prevMonth}-01`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Previous Month Salary',
            createdAt: `${prevMonth}-01T09:00:00.000Z`,
            updatedAt: `${prevMonth}-01T09:00:00.000Z`,
          },
          {
            id: 'tx-rent',
            type: 'EXPENSE',
            amount: 42000,
            categoryName: 'Housing',
            subcategoryName: 'Rent',
            date: `${curMonth}-03`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Apartment Monthly Rent',
            createdAt: `${curMonth}-03T10:00:00.000Z`,
            updatedAt: `${curMonth}-03T10:00:00.000Z`,
          },
          {
            id: 'tx-groc',
            type: 'EXPENSE',
            amount: 11850,
            categoryName: 'Groceries',
            subcategoryName: 'Fresh Produce',
            date: `${curMonth}-07`,
            accountId: 'cc-infinia',
            paymentSourceType: 'CREDIT_CARD',
            paymentSourceId: 'cc-infinia',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Nature Basket Weekly Order',
            createdAt: `${curMonth}-07T18:00:00.000Z`,
            updatedAt: `${curMonth}-07T18:00:00.000Z`,
          },
          {
            id: 'tx-split-dinner',
            type: 'EXPENSE',
            amount: 6400,
            myShareAmount: 2400,
            categoryName: 'Food & Dining',
            subcategoryName: 'Fine Dining',
            date: `${curMonth}-09`,
            accountId: 'cc-infinia',
            paymentSourceType: 'CREDIT_CARD',
            paymentSourceId: 'cc-infinia',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Team Dinner Split',
            isSplit: true,
            splitDetails: {
              totalAmount: 6400,
              myShare: 2400,
              participants: [
                { personName: 'Rohan Mehta', shareAmount: 2000, settledAmount: 1000 },
                { personName: 'Ananya Verma', shareAmount: 2000, settledAmount: 0 },
              ],
            },
            createdAt: `${curMonth}-09T21:00:00.000Z`,
            updatedAt: `${curMonth}-09T21:00:00.000Z`,
          },
          {
            id: 'tx-sip',
            type: 'TRANSFER',
            amount: 25000,
            categoryName: 'Mutual Funds SIP',
            subcategoryName: 'Parag Parikh Flexi Cap',
            date: `${curMonth}-10`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Parag Parikh Monthly SIP',
            createdAt: `${curMonth}-10T08:00:00.000Z`,
            updatedAt: `${curMonth}-10T08:00:00.000Z`,
          },
          {
            id: 'tx-mm-track',
            type: 'EXPENSE',
            amount: 3450,
            categoryName: 'Travel',
            subcategoryName: 'Fuel',
            date: `${curMonth}-12`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'TRACKING_ONLY',
            source: 'MONEY_MANAGER',
            description: 'Highway Fuel (MM-01 Tracking)',
            createdAt: `${curMonth}-12T16:00:00.000Z`,
            updatedAt: `${curMonth}-12T16:00:00.000Z`,
          },
          {
            id: 'tx-prev-exp',
            type: 'EXPENSE',
            amount: 58900,
            categoryName: 'Housing',
            subcategoryName: 'Rent',
            date: `${prevMonth}-04`,
            accountId: 'bank-hdfc',
            paymentSourceType: 'BANK',
            paymentSourceId: 'bank-hdfc',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            description: 'Previous Month Living Costs',
            createdAt: `${prevMonth}-04T10:00:00.000Z`,
            updatedAt: `${prevMonth}-04T10:00:00.000Z`,
          },
        ]);

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

async function run() {
  const { server, url } = await startStaticServer();
  let browser;
  const report = {
    capturedAt: new Date().toISOString(),
    environment: 'Headless Chromium (NOT physical Samsung Galaxy S23 FE)',
    splashVerification: {},
    pageErrors: [],
    consoleErrors: [],
    themeChecks: [],
    overflowChecks: {},
    workflowChecks: {},
    perfTimings: {},
    screenshots: [],
  };

  try {
    browser = await chromium.launch(LAUNCH_OPTS);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
      } catch {
        // ignore
      }
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => report.pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        if (!txt.includes('WebSocket') && !txt.includes('favicon')) {
          report.consoleErrors.push(txt);
        }
      }
    });

    // 1. Measure real SplashScreen dismissal timing (NO manual DOM removal!)
    const tBoot = Date.now();
    await page.goto(`${url}/#/analysis`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#afinity-intelligence-hero', { timeout: 30000 });
    const heroReadyMs = Date.now() - tBoot;
    let splashGoneMs = heroReadyMs;
    try {
      await page.waitForFunction(
        () => !document.querySelector('[data-testid="splash-screen"]'),
        { timeout: 5000 }
      );
      splashGoneMs = Date.now() - tBoot;
    } catch {
      splashGoneMs = -1;
    }
    report.splashVerification = {
      heroReadyMs,
      splashDismissedAfterBootMs: splashGoneMs,
      dismissLagAfterReadyMs: splashGoneMs > 0 ? Math.max(0, splashGoneMs - heroReadyMs) : -1,
      splashAutoDismissedPromptly: splashGoneMs > 0 && splashGoneMs - heroReadyMs < 600,
    };

    // 2. Capture Empty State before seeding data
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(OUT_DIR, 'intel_empty_state_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('intel_empty_state_dark.png');

    // 3. Seed realistic multi-module dataset into AfinityDB v11
    await seedRichDataset(page);
    await applyTheme(page, 'titanium_dark', { reload: true });

    // Check duplicate ++ signs & raw alert/confirmAbsence
    const initialBodyText = await page.evaluate(() => document.querySelector('#afinity-analysis-page')?.innerText || '');
    report.workflowChecks.noDuplicatePlusSigns = !/\+\+\d/.test(initialBodyText) && !/\+₹0\b/.test(initialBodyText);

    // 4. Desktop Dark Overview (Section 01 open by default — progressive lazy mounting!)
    const initialDomNodes = await page.evaluate(() => document.querySelectorAll('*').length);
    report.perfTimings.analysisInitialCollapsedDomNodes = initialDomNodes;
    await page.screenshot({
      path: path.join(OUT_DIR, 'intel_desktop_dark_overview.png'),
      fullPage: true,
    });
    report.screenshots.push('intel_desktop_dark_overview.png');

    // 5. Expand ALL 12 sections & wait for lazy panels
    await page.click('#intel-toggle-all-sections');
    await page.waitForFunction(
      () => {
        const s12 = document.querySelector('#intel-content-timeline');
        return Boolean(s12 && (s12.textContent || '').length > 40);
      },
      { timeout: 15000 }
    );
    await page.waitForTimeout(700);
    report.perfTimings.analysisAllExpandedDomNodes = await page.evaluate(() => document.querySelectorAll('*').length);
    report.workflowChecks.all12SectionsPresent = await page.evaluate(() => {
      const ids = [
        'overview', 'net_worth', 'income', 'spending', 'cashflow', 'wealth',
        'investments', 'credit', 'relationships', 'smart_split', 'adjustments', 'timeline',
      ];
      return ids.every((id) => Boolean(document.querySelector(`#intel-content-${id}`)));
    });
    await page.screenshot({
      path: path.join(OUT_DIR, 'intel_desktop_dark_all_expanded.png'),
      fullPage: true,
    });
    report.screenshots.push('intel_desktop_dark_all_expanded.png');

    // Capture focused band screenshots for easy visual inspection
    for (const focusSec of ['net_worth', 'spending', 'cashflow', 'wealth', 'credit', 'timeline']) {
      await page.locator(`#intel-section-${focusSec}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const fname = `intel_section_${focusSec}_dark.png`;
      await page.screenshot({ path: path.join(OUT_DIR, fname) });
      report.screenshots.push(fname);
    }

    // 6. Test Period Switching & Scope Filtering
    await page.locator('#afinity-intelligence-hero').scrollIntoViewIfNeeded();
    await page.click('#intel-scope-tracking');
    await page.waitForTimeout(200);
    const trackingText = await page.locator('#afinity-intelligence-hero').innerText();
    report.workflowChecks.trackingScopeInteractive = /tracking/i.test(trackingText);
    await page.click('#intel-scope-all');
    await page.click('#intel-period-all_time');
    await page.waitForTimeout(250);
    await page.click('#intel-period-this_month');
    await page.waitForTimeout(200);

    // 7. Desktop Light (pearl_light) overview
    await applyTheme(page, 'pearl_light', { reload: true });
    await page.screenshot({
      path: path.join(OUT_DIR, 'intel_desktop_light_overview.png'),
      fullPage: true,
    });
    report.screenshots.push('intel_desktop_light_overview.png');

    // 8. Privacy Mode ON verification (masked hero + overview)
    await applyTheme(page, 'titanium_dark', { privacyMode: true, reload: true });
    const privacyInfo = await page.evaluate(() => {
      const txt = document.querySelector('#afinity-analysis-page')?.innerText || '';
      return {
        hasMaskBullets: txt.includes('•'),
        leaksSalary185k: /1,85,000|185000/.test(txt),
        leaksBank485k: /4,85,000|485000/.test(txt),
      };
    });
    report.workflowChecks.privacyMode = privacyInfo;
    await page.screenshot({
      path: path.join(OUT_DIR, 'intel_privacy_mode_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('intel_privacy_mode_dark.png');
    await applyTheme(page, 'titanium_dark', { privacyMode: false, reload: true });

    // 9. All 9 canonical themes verification (computed tokens + contrast + screenshots)
    for (const themeId of THEMES) {
      await applyTheme(page, themeId, { reload: true });
      const info = await page.evaluate(() => {
        const root = getComputedStyle(document.documentElement);
        const hero = document.querySelector('#afinity-intelligence-hero');
        const hcs = hero ? getComputedStyle(hero) : null;
        return {
          dataTheme: document.documentElement.getAttribute('data-theme'),
          accentPrimary: root.getPropertyValue('--color-accent-primary').trim(),
          accentContrast: root.getPropertyValue('--color-accent-contrast').trim(),
          heroBg: hcs?.backgroundColor || '',
          heroColor: hcs?.color || '',
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        };
      });
      report.themeChecks.push({
        themeId,
        ...info,
        horizontalOverflow: info.scrollWidth > info.clientWidth + 1,
      });
      const tShot = `intel_theme_${themeId}.png`;
      await page.screenshot({ path: path.join(OUT_DIR, tShot) });
      report.screenshots.push(tShot);
    }

    // 10. Responsive overflow checks across all 9 canonical widths
    await applyTheme(page, 'titanium_dark', { reload: true });
    for (const w of WIDTHS) {
      const h = w <= 430 ? 844 : w === 768 ? 1024 : 900;
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(200);
      const ov = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const cw = document.documentElement.clientWidth;
        const offenders = [];
        if (sw > cw + 1) {
          for (const el of document.querySelectorAll('*')) {
            const r = el.getBoundingClientRect();
            if (r.right > cw + 1 && r.width > 0 && r.height > 0) {
              offenders.push({ tag: el.tagName, id: el.id || '', right: Math.round(r.right) });
              if (offenders.length >= 6) break;
            }
          }
        }
        return { scrollWidth: sw, clientWidth: cw, overflow: sw > cw + 1, offenders };
      });
      report.overflowChecks[`${w}px`] = ov;

      if (w === 320 || w === 360 || w === 390 || w === 768) {
        const fn = `intel_width_${w}_dark.png`;
        await page.screenshot({ path: path.join(OUT_DIR, fn), fullPage: w === 360 || w === 390 });
        report.screenshots.push(fn);
      }
      if (w === 390) {
        await applyTheme(page, 'pearl_light', { reload: true });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(200);
        await page.screenshot({
          path: path.join(OUT_DIR, 'intel_width_390_light.png'),
          fullPage: true,
        });
        report.screenshots.push('intel_width_390_light.png');
        await applyTheme(page, 'titanium_dark', { reload: true });
      }
    }

    // 11. Verify Upcoming Hero neutral transfer scope clarification
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${url}/#/cashflow/upcoming`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => Boolean(document.querySelector('#financial-horizon-hero') && !document.querySelector('.af-skeleton')),
      { timeout: 20000 }
    );
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'upcoming_hero_scope_dark.png') });
    report.screenshots.push('upcoming_hero_scope_dark.png');

    // 12. Dedicated 4x CPU mobile emulation navigation profiling (Home -> Analysis, Cashflow -> Upcoming cold & warm)
    const mobContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await mobContext.addInitScript(() => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
      } catch {
        // ignore
      }
    });
    const mobPage = await mobContext.newPage();
    const cdp = await mobContext.newCDPSession(mobPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await mobPage.goto(`${url}/#/`, { waitUntil: 'networkidle' });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#main-content') && document.body.innerText.length > 60),
      { timeout: 30000 }
    );
    await mobPage.waitForTimeout(300);

    const tAnCold = Date.now();
    await mobPage.evaluate(() => { window.location.hash = '#/analysis'; });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#afinity-intelligence-hero') && !document.querySelector('.af-skeleton')),
      { timeout: 30000 }
    );
    report.perfTimings.mobile4xHomeToAnalysisColdMs = Date.now() - tAnCold;

    const tCfCold = Date.now();
    await mobPage.evaluate(() => { window.location.hash = '#/cashflow'; });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#main-content') && !document.querySelector('.af-skeleton') && document.body.innerText.includes('Cashflow')),
      { timeout: 30000 }
    );
    report.perfTimings.mobile4xAnalysisToCashflowColdMs = Date.now() - tCfCold;

    const tUpCold = Date.now();
    await mobPage.evaluate(() => { window.location.hash = '#/cashflow/upcoming'; });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#financial-horizon-hero') && !document.querySelector('.af-skeleton')),
      { timeout: 30000 }
    );
    report.perfTimings.mobile4xCashflowToUpcomingColdMs = Date.now() - tUpCold;

    // Warm pass
    await mobPage.evaluate(() => { window.location.hash = '#/analysis'; });
    await mobPage.waitForFunction(() => Boolean(document.querySelector('#afinity-intelligence-hero')), { timeout: 20000 });
    const tAnWarm = Date.now();
    await mobPage.evaluate(() => { window.location.hash = '#/cashflow/upcoming'; });
    await mobPage.waitForFunction(() => Boolean(document.querySelector('#financial-horizon-hero')), { timeout: 20000 });
    report.perfTimings.mobile4xAnalysisToUpcomingWarmMs = Date.now() - tAnWarm;

    report.perfTimings.mobile4xUpcomingDomNodes = await mobPage.evaluate(() => document.querySelectorAll('*').length);
    report.perfTimings.jsHeapUsedMB = await mobPage.evaluate(() =>
      performance && performance.memory ? +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2) : null
    );

    await mobContext.close();
    await context.close();

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('UI 14 evidence capture failed:', err);
  process.exit(1);
});
