import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui05-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(DIST_DIR, reqUrl === '/' ? 'index.html' : reqUrl);
      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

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

const VIEWPORTS = [
  { name: 'vp_320', width: 320, height: 640 },
  { name: 'vp_360', width: 360, height: 740 },
  { name: 'vp_375', width: 375, height: 812 },
  { name: 'vp_390', width: 390, height: 844 },
  { name: 'vp_412', width: 412, height: 915 },
  { name: 'vp_430', width: 430, height: 932 },
  { name: 'vp_768', width: 768, height: 1024 },
  { name: 'vp_1280', width: 1280, height: 800 },
  { name: 'vp_1440', width: 1440, height: 900 },
];

async function setAppearanceAndReload(page, opts, targetHash) {
  await page.evaluate((appearanceOpts) => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
    localStorage.setItem('afinity_privacy_mode', appearanceOpts.privacyMode ? 'true' : 'false');
    const appearance = {
      themeId: appearanceOpts.themeId,
      accentPreset: 'theme_default',
      fontPreset: 'outfit_jakarta',
      cardStyle: 'glass',
      density: 'comfortable',
      cornerRadius: 'rounded',
      effectIntensity: appearanceOpts.effectIntensity || 'premium',
      navigationStyle: 'floating',
      showNavLabels: true,
      enableAnimations: false,
      numberDisplayMode: 'exact',
      numberingSystem: 'indian',
      numberDecimals: 'auto',
      showChartGrid: true,
      showChartLegend: true,
    };
    localStorage.setItem('afinity_appearance', JSON.stringify(appearance));
    localStorage.setItem(
      'afinity_theme',
      appearanceOpts.themeId === 'pearl_light'
        ? 'light'
        : appearanceOpts.themeId === 'high_contrast_light'
        ? 'light_contrast'
        : appearanceOpts.themeId
    );
    if (appearanceOpts.walletDisplayMode) {
      localStorage.setItem('afinity_wallets_display_mode', appearanceOpts.walletDisplayMode);
    }
  }, opts);
  if (targetHash) {
    await page.goto(targetHash, { waitUntil: 'networkidle' });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
}

async function seedSyntheticCashAndWalletData(page) {
  await page.evaluate(async () => {
    const now = new Date();
    const daysAgoIso = (d) => new Date(now.getTime() - d * 86400000).toISOString();
    const daysAgoDate = (d) => daysAgoIso(d).split('T')[0];

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const candidateStores = [
          'banks',
          'bankAccounts',
          'cashHoldings',
          'wallets',
          'walletTransactions',
          'transfers',
          'balanceHistory',
          'snapshots',
        ];
        const storeNames = candidateStores.filter((s) => db.objectStoreNames.contains(s));
        const tx = db.transaction(storeNames, 'readwrite');
        for (const s of storeNames) {
          tx.objectStore(s).clear();
        }

        if (db.objectStoreNames.contains('banks')) {
          [
            { id: 'bank_hdfc', name: 'HDFC Bank', shortCode: 'HDFC', createdAt: daysAgoIso(360), updatedAt: daysAgoIso(1) },
            { id: 'bank_icici', name: 'ICICI Bank', shortCode: 'ICICI', createdAt: daysAgoIso(300), updatedAt: daysAgoIso(2) },
          ].forEach((b) => tx.objectStore('banks').put(b));
        }

        if (db.objectStoreNames.contains('bankAccounts')) {
          [
            {
              id: 'acc_hdfc_sal',
              bankId: 'bank_hdfc',
              category: 'bank',
              institutionName: 'HDFC Bank',
              name: 'HDFC Salary',
              displayName: 'HDFC Imperia Salary',
              accountType: 'salary',
              accountNumberMasked: '•••• 4821',
              balance: 120000,
              currency: 'INR',
              status: 'active',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(360),
              updatedAt: daysAgoIso(1),
            },
            {
              id: 'acc_icici_sav',
              bankId: 'bank_icici',
              category: 'bank',
              institutionName: 'ICICI Bank',
              name: 'ICICI Savings',
              displayName: 'ICICI Reserve Savings',
              accountType: 'savings',
              accountNumberMasked: '•••• 9104',
              balance: 30000,
              currency: 'INR',
              status: 'active',
              lastUpdated: daysAgoIso(2),
              createdAt: daysAgoIso(250),
              updatedAt: daysAgoIso(2),
            },
          ].forEach((a) => tx.objectStore('bankAccounts').put(a));
        }

        // Physical Cash Vaults (2 vaults, total ₹19,320)
        // Vault 1: Home Treasury Safe = 500*24 (12000) + 200*12 (2400) + 100*18 (1800) + 50*10 (500) + 20_note*5 (100) + 20_coin*4 (80) + 10_coin*5 (50) + 5*4 (20) = 16950
        // Vault 2: Everyday Pocket Wallet = 500*3 (1500) + 200*2 (400) + 100*3 (300) + 50*2 (100) + 20_note*2 (40) + 10_note*2 (20) + 5*1 (5) + 2*2 (4) + 1*1 (1) = 2370
        if (db.objectStoreNames.contains('cashHoldings')) {
          [
            {
              id: 'cash_home_safe',
              category: 'cash',
              name: 'Home Treasury Safe',
              location: 'Master Locker',
              balance: 16950,
              currency: 'INR',
              status: 'active',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(200),
              updatedAt: daysAgoIso(1),
              denominations: [
                { denomination: 500, count: 24, oldCount: 6, newCount: 18, type: 'note', variantKey: '500_note' },
                { denomination: 200, count: 12, oldCount: 4, newCount: 8, type: 'note', variantKey: '200_note' },
                { denomination: 100, count: 18, oldCount: 8, newCount: 10, type: 'note', variantKey: '100_note' },
                { denomination: 50, count: 10, oldCount: 3, newCount: 7, type: 'note', variantKey: '50_note' },
                { denomination: 20, count: 5, oldCount: 2, newCount: 3, type: 'note', variantKey: '20_note' },
                { denomination: 20, count: 4, oldCount: 1, newCount: 3, type: 'coin', variantKey: '20_coin' },
                { denomination: 10, count: 5, oldCount: 2, newCount: 3, type: 'coin', variantKey: '10_coin' },
                { denomination: 5, count: 4, oldCount: 2, newCount: 2, type: 'coin', variantKey: '5_coin' },
              ],
            },
            {
              id: 'cash_everyday_wallet',
              category: 'cash',
              name: 'Everyday Wallet',
              location: 'Daily Carry',
              balance: 2370,
              currency: 'INR',
              status: 'active',
              lastUpdated: daysAgoIso(0),
              createdAt: daysAgoIso(180),
              updatedAt: daysAgoIso(0),
              denominations: [
                { denomination: 500, count: 3, oldCount: 0, newCount: 3, type: 'note', variantKey: '500_note' },
                { denomination: 200, count: 2, oldCount: 0, newCount: 2, type: 'note', variantKey: '200_note' },
                { denomination: 100, count: 3, oldCount: 1, newCount: 2, type: 'note', variantKey: '100_note' },
                { denomination: 50, count: 2, oldCount: 0, newCount: 2, type: 'note', variantKey: '50_note' },
                { denomination: 20, count: 2, oldCount: 1, newCount: 1, type: 'note', variantKey: '20_note' },
                { denomination: 10, count: 2, oldCount: 1, newCount: 1, type: 'note', variantKey: '10_note' },
                { denomination: 5, count: 1, oldCount: 0, newCount: 1, type: 'coin', variantKey: '5_coin' },
                { denomination: 2, count: 2, oldCount: 1, newCount: 1, type: 'coin', variantKey: '2_coin' },
                { denomination: 1, count: 1, oldCount: 0, newCount: 1, type: 'coin', variantKey: '1_coin' },
              ],
            },
          ].forEach((c) => tx.objectStore('cashHoldings').put(c));
        }

        // Digital Wallets (5 synthetic wallets covering included, excluded/family, cashback, and overdraft)
        if (db.objectStoreNames.contains('wallets')) {
          [
            {
              id: 'wal_amazon',
              category: 'wallet',
              name: 'Amazon Pay',
              provider: 'amazon_pay',
              providerName: 'Amazon Pay',
              walletType: 'DIGITAL_WALLET',
              owner: 'SELF',
              balance: 4250.5,
              currency: 'INR',
              includeInNetWorth: true,
              allowNegativeBalance: false,
              accentColor: '#f59e0b',
              status: 'active',
              notes: 'Bills, utilities & Prime shopping',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(220),
              updatedAt: daysAgoIso(1),
            },
            {
              id: 'wal_paytm',
              category: 'wallet',
              name: 'Paytm Wallet',
              provider: 'paytm',
              providerName: 'Paytm',
              walletType: 'DIGITAL_WALLET',
              owner: 'SELF',
              balance: 1840,
              currency: 'INR',
              includeInNetWorth: true,
              allowNegativeBalance: false,
              accentColor: '#0ea5e9',
              status: 'active',
              notes: 'FASTag, metro & quick merchant pay',
              lastUpdated: daysAgoIso(2),
              createdAt: daysAgoIso(200),
              updatedAt: daysAgoIso(2),
            },
            {
              id: 'wal_phonepe_family',
              category: 'wallet',
              name: 'PhonePe Family',
              provider: 'phonepe',
              providerName: 'PhonePe',
              walletType: 'STORED_VALUE',
              owner: 'PARENT',
              balance: 2500,
              currency: 'INR',
              includeInNetWorth: false,
              allowNegativeBalance: false,
              accentColor: '#8b5cf6',
              status: 'active',
              notes: 'Parent household voucher balance',
              lastUpdated: daysAgoIso(3),
              createdAt: daysAgoIso(150),
              updatedAt: daysAgoIso(3),
            },
            {
              id: 'wal_cashback',
              category: 'wallet',
              name: 'Cashback Vault',
              provider: 'custom',
              providerName: 'Rewards Hub',
              walletType: 'CASHBACK',
              owner: 'SELF',
              balance: 685,
              currency: 'INR',
              includeInNetWorth: true,
              allowNegativeBalance: false,
              accentColor: '#10b981',
              status: 'active',
              notes: 'Aggregated card & shopping rewards',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(120),
              updatedAt: daysAgoIso(1),
            },
            {
              id: 'wal_mobikwik_od',
              category: 'wallet',
              name: 'MobiKwik Zip',
              provider: 'mobikwik',
              providerName: 'MobiKwik',
              walletType: 'PREPAID',
              owner: 'SELF',
              balance: -450,
              currency: 'INR',
              includeInNetWorth: true,
              allowNegativeBalance: true,
              accentColor: '#e11d48',
              status: 'active',
              notes: 'Pending auto-debit settlement',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(90),
              updatedAt: daysAgoIso(1),
            },
          ].forEach((w) => tx.objectStore('wallets').put(w));
        }

        if (db.objectStoreNames.contains('walletTransactions')) {
          [
            {
              id: 'wtx_1',
              walletId: 'wal_amazon',
              type: 'OPENING_BALANCE',
              amount: 2500,
              direction: 'in',
              previousBalance: 0,
              newBalance: 2500,
              reason: 'Initial wallet load',
              date: daysAgoDate(30),
              createdAt: daysAgoIso(30),
            },
            {
              id: 'wtx_2',
              walletId: 'wal_amazon',
              type: 'TRANSFER',
              amount: 2000,
              direction: 'in',
              previousBalance: 2500,
              newBalance: 4500,
              reason: 'Top-up from HDFC Salary',
              date: daysAgoDate(5),
              createdAt: daysAgoIso(5),
            },
            {
              id: 'wtx_3',
              walletId: 'wal_amazon',
              type: 'SPEND',
              amount: 249.5,
              direction: 'out',
              previousBalance: 4500,
              newBalance: 4250.5,
              reason: 'Broadband bill payment',
              date: daysAgoDate(2),
              createdAt: daysAgoIso(2),
            },
            {
              id: 'wtx_4',
              walletId: 'wal_cashback',
              type: 'CASHBACK_EARNED',
              amount: 500,
              direction: 'in',
              previousBalance: 0,
              newBalance: 500,
              source: 'Credit Card',
              reason: 'HDFC 5% dining cashback',
              date: daysAgoDate(12),
              createdAt: daysAgoIso(12),
            },
            {
              id: 'wtx_5',
              walletId: 'wal_cashback',
              type: 'CASHBACK_EARNED',
              amount: 350,
              direction: 'in',
              previousBalance: 500,
              newBalance: 850,
              source: 'Shopping',
              reason: 'Amazon festival scratch reward',
              date: daysAgoDate(6),
              createdAt: daysAgoIso(6),
            },
            {
              id: 'wtx_6',
              walletId: 'wal_cashback',
              type: 'CASHBACK_USED',
              amount: 165,
              direction: 'out',
              previousBalance: 850,
              newBalance: 685,
              source: 'Wallet',
              reason: 'Applied to utility recharge',
              date: daysAgoDate(1),
              createdAt: daysAgoIso(1),
            },
            {
              id: 'wtx_7',
              walletId: 'wal_paytm',
              type: 'TRANSFER',
              amount: 500,
              direction: 'in',
              previousBalance: 1340,
              newBalance: 1840,
              reason: 'Cash deposit to Paytm',
              date: daysAgoDate(4),
              createdAt: daysAgoIso(4),
            },
          ].forEach((wt) => tx.objectStore('walletTransactions').put(wt));
        }

        if (db.objectStoreNames.contains('transfers')) {
          [
            {
              id: 'trf_cw_1',
              fromEntityType: 'bank',
              fromEntityId: 'acc_hdfc_sal',
              fromEntityName: 'HDFC Imperia Salary',
              toEntityType: 'wallet',
              toEntityId: 'wal_amazon',
              toEntityName: 'Amazon Pay',
              amount: 2000,
              timestamp: daysAgoIso(5),
              transferType: 'bank_to_wallet',
              notes: 'Monthly Amazon Pay top-up',
            },
            {
              id: 'trf_cw_2',
              fromEntityType: 'cash',
              fromEntityId: 'cash_everyday_wallet',
              fromEntityName: 'Everyday Wallet',
              toEntityType: 'wallet',
              toEntityId: 'wal_paytm',
              toEntityName: 'Paytm Wallet',
              amount: 500,
              timestamp: daysAgoIso(4),
              transferType: 'cash_to_wallet',
              notes: 'Kiosk load',
            },
            {
              id: 'trf_cw_3',
              fromEntityType: 'bank',
              fromEntityId: 'acc_hdfc_sal',
              fromEntityName: 'HDFC Imperia Salary',
              toEntityType: 'cash',
              toEntityId: 'cash_home_safe',
              toEntityName: 'Home Treasury Safe',
              amount: 5000,
              timestamp: daysAgoIso(8),
              transferType: 'atm_withdrawal',
              notes: 'ATM withdrawal for household cash',
            },
          ].forEach((tr) => tx.objectStore('transfers').put(tr));
        }

        if (db.objectStoreNames.contains('balanceHistory')) {
          [
            {
              id: 'bh_cw_1',
              entityType: 'cash',
              entityId: 'cash_home_safe',
              entityName: 'Home Treasury Safe',
              previousBalance: 11950,
              newBalance: 16950,
              timestamp: daysAgoIso(8),
              notes: 'ATM withdrawal added to safe',
            },
            {
              id: 'bh_cw_2',
              entityType: 'wallet',
              entityId: 'wal_amazon',
              entityName: 'Amazon Pay',
              previousBalance: 4500,
              newBalance: 4250.5,
              timestamp: daysAgoIso(2),
              notes: 'Broadband bill payment',
            },
          ].forEach((bh) => tx.objectStore('balanceHistory').put(bh));
        }

        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  });
}

async function readLedgerSnapshot(page) {
  return page.evaluate(async () => {
    return new Promise((resolve) => {
      const req = indexedDB.open('AfinityDB');
      req.onsuccess = () => {
        const db = req.result;
        const names = ['bankAccounts', 'cashHoldings', 'wallets'].filter((s) => db.objectStoreNames.contains(s));
        const tx = db.transaction(names, 'readonly');
        const out = {};
        for (const n of names) {
          tx.objectStore(n).getAll().onsuccess = (e) => {
            out[n] = e.target.result;
          };
        }
        tx.oncomplete = () => {
          db.close();
          const bankTotal = (out.bankAccounts || []).reduce((s, a) => s + Number(a.balance || 0), 0);
          const cashTotal = (out.cashHoldings || []).reduce((s, c) => s + Number(c.balance || 0), 0);
          const walletIncludedTotal = (out.wallets || [])
            .filter((w) => w.status !== 'archived' && w.includeInNetWorth !== false)
            .reduce((s, w) => s + Number(w.balance || 0), 0);
          const netWorth = bankTotal + cashTotal + walletIncludedTotal;
          resolve({
            bankTotal,
            cashTotal,
            walletIncludedTotal,
            netWorth,
            walletCount: (out.wallets || []).length,
            wallets: (out.wallets || []).map((w) => ({ id: w.id, name: w.name, balance: w.balance, status: w.status })),
            cashVaults: (out.cashHoldings || []).map((c) => ({ id: c.id, name: c.name, balance: c.balance })),
          });
        };
      };
    });
  });
}

const preinstalledCandidates = [
  '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell',
];
const foundExecutable = preinstalledCandidates.find((p) => fs.existsSync(p));
const { server, url } = await startServer();
const browser = await chromium.launch({
  headless: true,
  ...(foundExecutable ? { executablePath: foundExecutable } : {}),
});

const report = {
  timestamp: new Date().toISOString(),
  viewports: [],
  themes: [],
  fontsLoaded: [],
  consoleErrors: [],
  pageErrors: [],
  nativeDialogs: [],
  textChecks: {},
  workflows: {},
  screenshots: [],
};

try {
  // ---- A. Empty States (Cash & Wallets) ----
  const emptyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await emptyCtx.addInitScript(() => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
  });
  const emptyPage = await emptyCtx.newPage();
  emptyPage.on('pageerror', (err) => report.pageErrors.push(`empty:${String(err)}`));
  await emptyPage.goto(`${url}/#/accounts?tab=cash`, { waitUntil: 'networkidle' });
  await emptyPage.waitForTimeout(700);
  await emptyPage.evaluate(async () => {
    await new Promise((resolve) => {
      const req = indexedDB.open('AfinityDB');
      req.onsuccess = () => {
        const db = req.result;
        const names = ['cashHoldings', 'wallets', 'walletTransactions', 'transfers'].filter((n) =>
          db.objectStoreNames.contains(n)
        );
        const tx = db.transaction(names, 'readwrite');
        names.forEach((n) => tx.objectStore(n).clear());
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => { db.close(); resolve(false); };
      };
      req.onerror = () => resolve(false);
    });
  });
  await emptyPage.reload({ waitUntil: 'networkidle' });
  await emptyPage.waitForTimeout(700);
  await emptyPage.screenshot({ path: path.join(OUT_DIR, 'cash_empty_state_390.png'), fullPage: true });
  report.screenshots.push('cash_empty_state_390.png');

  await emptyPage.goto(`${url}/#/accounts?tab=wallets`, { waitUntil: 'networkidle' });
  await emptyPage.waitForTimeout(700);
  await emptyPage.screenshot({ path: path.join(OUT_DIR, 'wallets_empty_state_390.png'), fullPage: true });
  report.screenshots.push('wallets_empty_state_390.png');
  await emptyCtx.close();

  // ---- B. Populated Synthetic Context ----
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await context.addInitScript(() => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
  });
  const page = await context.newPage();

  page.on('dialog', async (d) => {
    report.nativeDialogs.push(d.message());
    await d.dismiss();
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      const locUrl = msg.location()?.url || '';
      if (
        !text.includes('favicon') &&
        !text.includes('WebSocket') &&
        !text.includes('mfapi.in') &&
        !locUrl.includes('mfapi.in') &&
        !locUrl.includes('yahoo') &&
        !locUrl.includes('google')
      ) {
        report.consoleErrors.push(locUrl ? `${text} (${locUrl})` : text);
      }
    }
  });
  page.on('pageerror', (err) => {
    report.pageErrors.push(String(err));
  });

  await page.goto(`${url}/#/accounts?tab=cash`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await seedSyntheticCashAndWalletData(page);
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', walletDisplayMode: 'passes', effectIntensity: 'premium' }, `${url}/#/accounts?tab=cash`);

  // Loaded fonts & text sanity
  report.fontsLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)));
  });

  const cashText = await page.evaluate(() => document.body.innerText);
  report.textChecks.cash = {
    hasDoubleRupee: cashText.includes('₹₹'),
    hasNaN: /\bNaN\b/.test(cashText),
    hasUndefined: /\bundefined\b/.test(cashText),
    has12InrSeries: /12 INR Series/i.test(cashText),
    hasFabricatedTimestamp: cashText.includes('19 Aug 2026'),
    hasTotalCash: cashText.includes('19,320'),
  };

  // 1. Cash Vault Dark 390 + Light 390 + Desktop 1440 Dark/Light
  await page.screenshot({ path: path.join(OUT_DIR, 'cash_full_390_dark.png'), fullPage: true });
  report.screenshots.push('cash_full_390_dark.png');

  // Toggle Denomination Compact View on Breakdown Table
  if ((await page.locator('#btn-denom-view-compact').count()) > 0) {
    await page.locator('#btn-denom-view-compact').scrollIntoViewIfNeeded();
    await page.locator('#btn-denom-view-compact').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'cash_denom_compact_table_390.png'), fullPage: false });
    report.screenshots.push('cash_denom_compact_table_390.png');
    await page.locator('#btn-denom-view-standard').click();
    await page.waitForTimeout(150);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // Cash Denomination Studio (Standard + Compact Fast-Count + Unsaved Diff)
  await page.locator('#btn-cash-count-adjust').click();
  await page.waitForTimeout(400);
  report.workflows.denominationStudioOpens = (await page.locator('#cash-denomination-studio').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cash_studio_standard_390.png'), fullPage: false });
  report.screenshots.push('modal_cash_studio_standard_390.png');

  // Toggle Compact Fast-Count mode in studio
  await page.locator('#btn-studio-compact-toggle').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cash_studio_compact_390.png'), fullPage: false });
  report.screenshots.push('modal_cash_studio_compact_390.png');

  // Increment ₹2000 note (first + button in studio) by 1 to verify exact +₹2,000 persistence & zero dropped ₹5/₹2/₹1 coins!
  const beforeCashSave = await readLedgerSnapshot(page);
  const firstPlusBtn = page.locator('#cash-denomination-studio button:has(svg.lucide-plus)').first();
  if ((await firstPlusBtn.count()) > 0) {
    await firstPlusBtn.click();
    await page.waitForTimeout(250);
  }
  const unsavedVisible = (await page.locator('#studio-unsaved-indicator').count()) > 0;
  report.workflows.studioShowsUnsavedDiff = unsavedVisible;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cash_studio_unsaved_390.png'), fullPage: false });
  report.screenshots.push('modal_cash_studio_unsaved_390.png');

  await page.locator('#btn-save-denominations').click();
  await page.waitForTimeout(500);
  const afterCashSave = await readLedgerSnapshot(page);
  report.workflows.cashRecountPersisted = {
    before: beforeCashSave.cashTotal,
    after: afterCashSave.cashTotal,
    delta: afterCashSave.cashTotal - beforeCashSave.cashTotal,
    passed: afterCashSave.cashTotal === beforeCashSave.cashTotal + 2000,
  };

  // Add Cash Vault Modal
  await page.locator('#btn-cash-new-vault').click();
  await page.waitForTimeout(350);
  report.workflows.addCashVaultModalOpens = (await page.locator('#add-cash-vault-form').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_add_cash_vault_390.png'), fullPage: false });
  report.screenshots.push('modal_add_cash_vault_390.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if ((await page.locator('#add-cash-vault-form').count()) > 0) {
    await page.locator('button[aria-label*="Close"], button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(200);
  }

  // Cash Transfer / ATM Modal
  await page.locator('#btn-cash-transfer').click();
  await page.waitForTimeout(350);
  report.workflows.cashTransferModalOpens = (await page.locator('#cash-transfer-form').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cash_transfer_390.png'), fullPage: false });
  report.screenshots.push('modal_cash_transfer_390.png');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if ((await page.locator('#cash-transfer-form').count()) > 0) {
    await page.locator('button[aria-label*="Close"], button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(200);
  }

  // Privacy Mode ON (Cash)
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', privacyMode: true }, `${url}/#/accounts?tab=cash`);
  const cashPrivacyText = await page.evaluate(() => document.body.innerText);
  report.workflows.privacyMasksCash = cashPrivacyText.includes('•••••') && !cashPrivacyText.includes('19,820') && !cashPrivacyText.includes('19,320');
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_privacy_cash_390.png'), fullPage: false });
  report.screenshots.push('accounts_privacy_cash_390.png');

  // Light Mode Cash 390 + Desktop 1440 Dark/Light
  await setAppearanceAndReload(page, { themeId: 'pearl_light', privacyMode: false }, `${url}/#/accounts?tab=cash`);
  await page.screenshot({ path: path.join(OUT_DIR, 'cash_full_390_light.png'), fullPage: true });
  report.screenshots.push('cash_full_390_light.png');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, 'cash_desktop_1440_light.png'), fullPage: false });
  report.screenshots.push('cash_desktop_1440_light.png');

  await setAppearanceAndReload(page, { themeId: 'titanium_dark', privacyMode: false }, `${url}/#/accounts?tab=cash`);
  await page.screenshot({ path: path.join(OUT_DIR, 'cash_desktop_1440_dark.png'), fullPage: false });
  report.screenshots.push('cash_desktop_1440_dark.png');

  // ---- C. Digital Wallets Section ----
  await page.setViewportSize({ width: 390, height: 844 });
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', walletDisplayMode: 'passes', privacyMode: false }, `${url}/#/accounts?tab=wallets`);

  const walletText = await page.evaluate(() => document.body.innerText);
  report.textChecks.wallets = {
    hasDoubleRupee: walletText.includes('₹₹'),
    hasNaN: /\bNaN\b/.test(walletText),
    hasUndefined: /\bundefined\b/.test(walletText),
    hasAmazonPay: /Amazon Pay/i.test(walletText),
    hasPaytm: /Paytm/i.test(walletText),
    hasExcluded: /Excluded/i.test(walletText),
    hasOverdraft: /Overdraft/i.test(walletText),
    hasCashback: /Cashback/i.test(walletText),
  };

  // Full page Wallets Dark 390
  await page.screenshot({ path: path.join(OUT_DIR, 'wallets_full_390_dark.png'), fullPage: true });
  report.screenshots.push('wallets_full_390_dark.png');

  // Scroll to Cashback Section
  const cbSection = page.locator('#cashback-tracking-section');
  if ((await cbSection.count()) > 0) {
    await cbSection.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'section_cashback_390.png'), fullPage: false });
    report.screenshots.push('section_cashback_390.png');
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // All 3 Wallet Display Modes (`passes`, `ledger`, `compact`)
  for (const mode of ['passes', 'ledger', 'compact']) {
    await page.locator(`#btn-wallet-mode-${mode}`).scrollIntoViewIfNeeded();
    await page.locator(`#btn-wallet-mode-${mode}`).click();
    await page.waitForTimeout(300);
    const persisted = await page.evaluate(() => localStorage.getItem('afinity_wallets_display_mode'));
    report.workflows[`walletDisplayMode_${mode}`] = persisted === mode;
    const filename = `wallets_mode_${mode}_390.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.screenshots.push(filename);
  }
  await page.locator('#btn-wallet-mode-passes').click();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, 0));

  // Privacy Mode ON (Wallets)
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', walletDisplayMode: 'passes', privacyMode: true }, `${url}/#/accounts?tab=wallets`);
  const walletPrivacyText = await page.evaluate(() => document.body.innerText);
  report.workflows.privacyMasksWallets = walletPrivacyText.includes('•••••') && !walletPrivacyText.includes('4,250');
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_privacy_wallets_390.png'), fullPage: false });
  report.screenshots.push('accounts_privacy_wallets_390.png');

  await setAppearanceAndReload(page, { themeId: 'titanium_dark', walletDisplayMode: 'passes', privacyMode: false }, `${url}/#/accounts?tab=wallets`);

  // Light Mode Wallets 390 + Desktop 1440 Light & Dark
  await setAppearanceAndReload(page, { themeId: 'pearl_light', walletDisplayMode: 'passes', privacyMode: false }, `${url}/#/accounts?tab=wallets`);
  await page.screenshot({ path: path.join(OUT_DIR, 'wallets_full_390_light.png'), fullPage: true });
  report.screenshots.push('wallets_full_390_light.png');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, 'wallets_desktop_1440_light.png'), fullPage: false });
  report.screenshots.push('wallets_desktop_1440_light.png');

  await setAppearanceAndReload(page, { themeId: 'titanium_dark', walletDisplayMode: 'passes', privacyMode: false }, `${url}/#/accounts?tab=wallets`);
  await page.screenshot({ path: path.join(OUT_DIR, 'wallets_desktop_1440_dark.png'), fullPage: false });
  report.screenshots.push('wallets_desktop_1440_dark.png');

  // Switch back to 390 for modals & interactive E2E workflows
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);

  // 1) Add Wallet Modal + Real Create Workflow
  const beforeCreateWallet = await readLedgerSnapshot(page);
  await page.locator('#btn-hero-add-wallet').click();
  await page.waitForTimeout(350);
  report.workflows.addWalletModalOpens = (await page.locator('#add-wallet-modal').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_add_wallet_390.png'), fullPage: false });
  report.screenshots.push('modal_add_wallet_390.png');
  await page.locator('#input-wallet-name').fill('Test Fuel Wallet');
  await page.locator('#input-opening-balance').fill('1200');
  await page.locator('#submit-add-wallet-btn').click();
  await page.waitForTimeout(500);
  const afterCreateWallet = await readLedgerSnapshot(page);
  report.workflows.createWallet = {
    beforeCount: beforeCreateWallet.walletCount,
    afterCount: afterCreateWallet.walletCount,
    beforeIncluded: beforeCreateWallet.walletIncludedTotal,
    afterIncluded: afterCreateWallet.walletIncludedTotal,
    passed: afterCreateWallet.walletCount === beforeCreateWallet.walletCount + 1 && afterCreateWallet.walletIncludedTotal === beforeCreateWallet.walletIncludedTotal + 1200,
  };

  // 2) Wallet Transfer Modal + Real Bank → Wallet Transfer (Verify Net Worth Neutrality!)
  const beforeTransfer = await readLedgerSnapshot(page);
  await page.locator('#btn-hero-transfer-wallet').click();
  await page.waitForTimeout(350);
  report.workflows.walletTransferModalOpens = (await page.locator('#wallet-transfer-modal').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_transfer_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_transfer_390.png');
  const amtInput = page.locator('#wallet-transfer-modal input[type="number"]').first();
  if ((await amtInput.count()) > 0) {
    await amtInput.fill('1000');
    await page.waitForTimeout(150);
    await page.locator('#btn-submit-wallet-transfer').click();
    await page.waitForTimeout(600);
  }
  const afterTransfer = await readLedgerSnapshot(page);
  report.workflows.bankToWalletNeutrality = {
    netWorthBefore: beforeTransfer.netWorth,
    netWorthAfter: afterTransfer.netWorth,
    bankBefore: beforeTransfer.bankTotal,
    bankAfter: afterTransfer.bankTotal,
    walletBefore: beforeTransfer.walletIncludedTotal,
    walletAfter: afterTransfer.walletIncludedTotal,
    passed: Math.abs(afterTransfer.netWorth - beforeTransfer.netWorth) < 0.01,
  };
  if ((await page.locator('#wallet-transfer-modal').count()) > 0) {
    await page.locator('#wallet-transfer-modal button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(200);
  }

  // 3) Transfer History Modal
  await page.locator('#btn-hero-history-wallet').click();
  await page.waitForTimeout(350);
  report.workflows.transferHistoryModalOpens = (await page.locator('#wallet-transfer-history-modal').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_transfer_history_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_transfer_history_390.png');
  if ((await page.locator('#wallet-transfer-history-modal').count()) > 0) {
    await page.locator('#wallet-transfer-history-modal button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(200);
  }

  // 4) Cashback Modal (Earn ₹150 + Verify no double-count!) & History Modal
  const beforeCashback = await readLedgerSnapshot(page);
  await page.locator('#btn-add-cashback').scrollIntoViewIfNeeded();
  await page.locator('#btn-add-cashback').click();
  await page.waitForTimeout(350);
  report.workflows.cashbackModalOpens = (await page.locator('#cashback-modal').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cashback_earn_390.png'), fullPage: false });
  report.screenshots.push('modal_cashback_earn_390.png');
  await page.locator('#cashback-amount-input').fill('150');
  await page.locator('#cashback-description-input').fill('E2E Grocery Reward');
  await page.locator('#btn-submit-cashback').click();
  await page.waitForTimeout(500);
  const afterCashback = await readLedgerSnapshot(page);
  report.workflows.cashbackEarnNoDoubleCount = {
    beforeIncluded: beforeCashback.walletIncludedTotal,
    afterIncluded: afterCashback.walletIncludedTotal,
    delta: afterCashback.walletIncludedTotal - beforeCashback.walletIncludedTotal,
    passed: Math.abs((afterCashback.walletIncludedTotal - beforeCashback.walletIncludedTotal) - 150) < 0.01,
  };

  await page.locator('#btn-cashback-history').scrollIntoViewIfNeeded();
  await page.locator('#btn-cashback-history').click();
  await page.waitForTimeout(350);
  report.workflows.cashbackHistoryModalOpens = (await page.locator('#cashback-history-modal').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_cashback_history_390.png'), fullPage: false });
  report.screenshots.push('modal_cashback_history_390.png');
  if ((await page.locator('#cashback-history-modal').count()) > 0) {
    await page.locator('#cashback-history-modal button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(200);
  }

  // 5) Wallet Card Modals: Edit, Update Balance, History, Archive, AND DELETE CONFIRMATION MODAL
  const amazonCard = page.locator('#wallet-card-wal_amazon');
  await amazonCard.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);

  // Update Balance Modal
  await page.locator('#btn-update-wallet-wal_amazon').click();
  await page.waitForTimeout(350);
  report.workflows.updateWalletBalanceModalOpens = (await page.locator('#update-balance-modal-wal_amazon').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_update_balance_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_update_balance_390.png');
  if ((await page.locator('#close-update-balance-modal-btn').count()) > 0) {
    await page.locator('#close-update-balance-modal-btn').click();
    await page.waitForTimeout(200);
  }

  // Wallet History Modal
  await page.locator('#btn-history-wallet-wal_amazon').click();
  await page.waitForTimeout(350);
  report.workflows.walletHistoryModalOpens = (await page.locator('#wallet-history-modal-wal_amazon').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_history_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_history_390.png');
  if ((await page.locator('#close-wallet-history-btn').count()) > 0) {
    await page.locator('#close-wallet-history-btn').click();
    await page.waitForTimeout(200);
  }

  // Edit Wallet Modal
  await page.locator('#wallet-menu-btn-wal_amazon').click();
  await page.waitForTimeout(200);
  await page.locator('#edit-opt-wal_amazon').click();
  await page.waitForTimeout(350);
  report.workflows.editWalletModalOpens = (await page.locator('#edit-wallet-modal-wal_amazon').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_edit_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_edit_390.png');
  if ((await page.locator('#close-edit-wallet-modal-btn').count()) > 0) {
    await page.locator('#close-edit-wallet-modal-btn').click();
    await page.waitForTimeout(200);
  }

  // Archive Wallet Modal
  await page.locator('#wallet-menu-btn-wal_paytm').click();
  await page.waitForTimeout(200);
  await page.locator('#archive-opt-wal_paytm').click();
  await page.waitForTimeout(350);
  report.workflows.archiveWalletModalOpens = (await page.locator('#archive-wallet-modal-wal_paytm').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_archive_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_archive_390.png');
  if ((await page.locator('#close-archive-modal-btn').count()) > 0) {
    await page.locator('#close-archive-modal-btn').click();
    await page.waitForTimeout(200);
  }

  // Wallet Delete Confirmation Modal: capture, cancel (verify preserved), then reopen & execute delete on newly created Test Fuel Wallet!
  const beforeDeleteSnap = await readLedgerSnapshot(page);
  const fuelWallet = beforeDeleteSnap.wallets.find((w) => w.name === 'Test Fuel Wallet');
  const deleteTargetId = fuelWallet ? fuelWallet.id : 'wal_paytm';
  const targetMenuBtn = page.locator(`#wallet-menu-btn-${deleteTargetId}`);
  await targetMenuBtn.scrollIntoViewIfNeeded();
  await targetMenuBtn.click();
  await page.waitForTimeout(200);
  await page.locator(`#delete-opt-${deleteTargetId}`).click();
  await page.waitForTimeout(300);

  const deleteModalVisible = (await page.locator('#modal-confirm-delete-wallet').count()) > 0;
  report.workflows.deleteWalletConfirmModalOpens = deleteModalVisible;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_wallet_delete_confirm_390.png'), fullPage: false });
  report.screenshots.push('modal_wallet_delete_confirm_390.png');

  // Cancel first & verify wallet still exists
  await page.locator('#btn-cancel-delete-wallet').click();
  await page.waitForTimeout(250);
  const afterCancelSnap = await readLedgerSnapshot(page);
  report.workflows.deleteWalletCancelPreserves = afterCancelSnap.walletCount === beforeDeleteSnap.walletCount;

  // Reopen & confirm deletion
  await targetMenuBtn.click();
  await page.waitForTimeout(200);
  await page.locator(`#delete-opt-${deleteTargetId}`).click();
  await page.waitForTimeout(250);
  await page.locator('#btn-confirm-delete-wallet').click();
  await page.waitForTimeout(500);
  const afterConfirmDeleteSnap = await readLedgerSnapshot(page);
  report.workflows.deleteWalletConfirmed = {
    beforeCount: beforeDeleteSnap.walletCount,
    afterCount: afterConfirmDeleteSnap.walletCount,
    passed: afterConfirmDeleteSnap.walletCount === beforeDeleteSnap.walletCount - 1,
  };

  // ---- D. All 9 Viewports Overflow Audit (Wallets & Cash) ----
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(200);
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    const overflow = dims.scrollWidth > dims.innerWidth;
    const filename = `wallets_${vp.name}_dark.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.viewports.push({ tab: 'wallets', ...vp, ...dims, overflow, screenshot: filename });
    report.screenshots.push(filename);
  }

  // Cash viewport check at key widths (320, 390, 768, 1440)
  await page.goto(`${url}/#/accounts?tab=cash`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(200);
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    report.viewports.push({ tab: 'cash', ...vp, ...dims, overflow: dims.scrollWidth > dims.innerWidth });
  }

  // ---- E. All 9 Themes at 390px (Digital Wallets) ----
  await page.setViewportSize({ width: 390, height: 844 });
  for (const themeId of THEMES) {
    await setAppearanceAndReload(
      page,
      { themeId, walletDisplayMode: 'passes', effectIntensity: 'premium' },
      `${url}/#/accounts?tab=wallets`
    );
    const bgInfo = await page.evaluate(() => {
      const html = document.documentElement;
      const cs = getComputedStyle(document.body);
      return {
        dataTheme: html.getAttribute('data-theme'),
        hasLightClass: html.classList.contains('light'),
        bodyBg: cs.backgroundColor,
        bodyColor: cs.color,
      };
    });
    const filename = `theme_${themeId}_wallets_390.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.themes.push({ themeId, ...bgInfo, screenshot: filename });
    report.screenshots.push(filename);
  }

  // Final report.json
  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    totalScreenshots: report.screenshots.length,
    overflowCount: report.viewports.filter((v) => v.overflow).length,
    overflows: report.viewports.filter((v) => v.overflow),
    fontsLoaded: report.fontsLoaded,
    textChecks: report.textChecks,
    workflows: report.workflows,
    nativeDialogsCount: report.nativeDialogs.length,
    consoleErrorCount: report.consoleErrors.length,
    pageErrorCount: report.pageErrors.length,
    consoleErrors: report.consoleErrors,
    pageErrors: report.pageErrors,
    themes: report.themes.map((t) => `${t.themeId} light=${t.hasLightClass} bg=${t.bodyBg}`),
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
