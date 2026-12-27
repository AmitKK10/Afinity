import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui07-evidence');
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

async function setAppearance(page, baseUrl, routePath, opts) {
  await page.evaluate((o) => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
    localStorage.setItem('afinity_privacy_mode', o.privacyMode ? 'true' : 'false');
    localStorage.setItem(
      'afinity_appearance',
      JSON.stringify({
        themeId: o.themeId,
        accentPreset: 'theme_default',
        fontPreset: 'outfit_jakarta',
        cardStyle: 'glass',
        density: 'comfortable',
        cornerRadius: 'rounded',
        effectIntensity: o.effectIntensity || 'premium',
        navigationStyle: 'floating',
        showNavLabels: true,
        enableAnimations: false,
        numberDisplayMode: 'exact',
        numberingSystem: 'indian',
        numberDecimals: 'auto',
        showChartGrid: true,
        showChartLegend: true,
      })
    );
    localStorage.setItem(
      'afinity_theme',
      o.themeId === 'pearl_light'
        ? 'light'
        : o.themeId === 'high_contrast_light'
        ? 'light_contrast'
        : o.themeId
    );
    if (o.ipoMode) localStorage.setItem('afinity_ipo_display_mode', o.ipoMode);
    if (o.sipMode) localStorage.setItem('afinity_sip_display_mode', o.sipMode);
  }, opts);

  if (page.url() !== `${baseUrl}/#${routePath}`) {
    await page.goto(`${baseUrl}/#${routePath}`, { waitUntil: 'networkidle' });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(750);
}

async function seedSyntheticData(page, emptyMode = false) {
  await page.evaluate(async (isEmpty) => {
    const now = new Date();
    const daysOffsetIso = (d) => new Date(now.getTime() + d * 86400000).toISOString();
    const daysOffsetDate = (d) => new Date(now.getTime() + d * 86400000).toISOString().split('T')[0];

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const targets = [
          'banks',
          'bankAccounts',
          'wallets',
          'investmentHoldings',
          'ipoApplications',
          'sips',
          'snapshots',
          'auditEvents',
          'settings',
        ].filter((s) => db.objectStoreNames.contains(s));

        const tx = db.transaction(targets, 'readwrite');
        for (const s of targets) tx.objectStore(s).clear();

        if (db.objectStoreNames.contains('settings')) {
          tx.objectStore('settings').put({
            id: 'global',
            priceRefreshFrequency: 'manual_only',
            lastMarketPriceRefreshAt: daysOffsetIso(0),
            updatedAt: daysOffsetIso(0),
          });
        }

        if (db.objectStoreNames.contains('banks')) {
          tx.objectStore('banks').put({
            id: 'bank_hdfc',
            name: 'HDFC Bank',
            shortCode: 'HDFC',
            createdAt: daysOffsetIso(-360),
            updatedAt: daysOffsetIso(-1),
          });
          tx.objectStore('banks').put({
            id: 'bank_icici',
            name: 'ICICI Bank',
            shortCode: 'ICICI',
            createdAt: daysOffsetIso(-240),
            updatedAt: daysOffsetIso(-1),
          });
          tx.objectStore('banks').put({
            id: 'bank_sbi',
            name: 'State Bank of India',
            shortCode: 'SBI',
            createdAt: daysOffsetIso(-200),
            updatedAt: daysOffsetIso(-1),
          });
        }

        if (db.objectStoreNames.contains('bankAccounts')) {
          tx.objectStore('bankAccounts').put({
            id: 'ba_hdfc_sav',
            bankId: 'bank_hdfc',
            name: 'HDFC Primary Savings',
            displayName: 'HDFC Primary Savings',
            bankName: 'HDFC Bank',
            institutionName: 'HDFC Bank',
            accountName: 'HDFC Primary Savings',
            accountType: 'savings',
            last4: '4821',
            accountNumberMasked: '•••• 4821',
            accountNumberLast4: '4821',
            balance: 145000,
            currency: 'INR',
            category: 'bank',
            status: 'active',
            lastUpdated: daysOffsetIso(-1),
            createdAt: daysOffsetIso(-360),
            updatedAt: daysOffsetIso(-1),
          });
          tx.objectStore('bankAccounts').put({
            id: 'ba_icici_sav',
            bankId: 'bank_icici',
            name: 'ICICI Wealth Account',
            displayName: 'ICICI Wealth Account',
            bankName: 'ICICI Bank',
            institutionName: 'ICICI Bank',
            accountName: 'ICICI Wealth Account',
            accountType: 'savings',
            last4: '7294',
            accountNumberMasked: '•••• 7294',
            accountNumberLast4: '7294',
            balance: 11200,
            currency: 'INR',
            category: 'bank',
            status: 'active',
            lastUpdated: daysOffsetIso(-1),
            createdAt: daysOffsetIso(-240),
            updatedAt: daysOffsetIso(-1),
          });
          tx.objectStore('bankAccounts').put({
            id: 'ba_sbi_sav',
            bankId: 'bank_sbi',
            name: 'SBI Core Savings',
            displayName: 'SBI Core Savings',
            bankName: 'State Bank of India',
            institutionName: 'State Bank of India',
            accountName: 'SBI Core Savings',
            accountType: 'savings',
            last4: '1103',
            accountNumberMasked: '•••• 1103',
            accountNumberLast4: '1103',
            balance: 4500,
            currency: 'INR',
            category: 'bank',
            status: 'active',
            lastUpdated: daysOffsetIso(-1),
            createdAt: daysOffsetIso(-200),
            updatedAt: daysOffsetIso(-1),
          });
        }

        if (db.objectStoreNames.contains('wallets')) {
          tx.objectStore('wallets').put({
            id: 'wal_groww',
            name: 'Groww Wallet',
            provider: 'Groww',
            balance: 18500,
            status: 'active',
            includeInNetWorth: true,
            lastUpdated: daysOffsetIso(-1),
            createdAt: daysOffsetIso(-200),
          });
        }

        if (!isEmpty && db.objectStoreNames.contains('ipoApplications')) {
          const ipos = [
            {
              id: 'ipo-bajaj-hfl',
              name: 'Bajaj Housing Finance IPO',
              companyName: 'Bajaj Housing Finance Ltd',
              symbol: 'BAJAJHFL',
              bidPrice: 70,
              lotsApplied: 2,
              sharesPerLot: 214,
              blockedAmount: 29960,
              applicationAmount: 29960,
              ipoStatus: 'applied',
              applicationDate: daysOffsetDate(-3),
              allotmentDate: daysOffsetDate(2),
              bankUsed: 'HDFC Primary Savings',
              bankAccountId: 'ba_hdfc_sav',
              applicationNumber: 'ASBA202691827',
              isDeductedFromBank: true,
              includeInNetWorth: false,
              status: 'active',
              lastUpdated: daysOffsetIso(-3),
              createdAt: daysOffsetIso(-3),
            },
            {
              id: 'ipo-waaree',
              name: 'Waaree Energies IPO',
              companyName: 'Waaree Energies Limited',
              symbol: 'WAAREEENER',
              bidPrice: 1503,
              lotsApplied: 2,
              sharesPerLot: 9,
              blockedAmount: 0,
              applicationAmount: 27054,
              allottedLots: 1,
              allottedQuantity: 9,
              allottedPrice: 1503,
              allottedAmount: 13527,
              refundAmount: 13527,
              ipoStatus: 'allotted',
              applicationDate: daysOffsetDate(-16),
              allotmentDate: daysOffsetDate(-10),
              bankUsed: 'HDFC Primary Savings',
              bankAccountId: 'ba_hdfc_sav',
              applicationNumber: 'ASBA202684412',
              isDeductedFromBank: true,
              includeInNetWorth: false,
              convertedHoldingId: 'stk-waaree',
              status: 'active',
              lastUpdated: daysOffsetIso(-10),
              createdAt: daysOffsetIso(-16),
            },
            {
              id: 'ipo-swiggy',
              name: 'Swiggy Limited IPO',
              companyName: 'Swiggy Limited',
              symbol: 'SWIGGY',
              bidPrice: 390,
              lotsApplied: 1,
              sharesPerLot: 38,
              blockedAmount: 0,
              applicationAmount: 14820,
              allottedLots: 1,
              allottedQuantity: 38,
              allottedPrice: 390,
              allottedAmount: 14820,
              refundAmount: 0,
              ipoStatus: 'listed',
              applicationDate: daysOffsetDate(-38),
              allotmentDate: daysOffsetDate(-32),
              listingDate: daysOffsetDate(-29),
              bankUsed: 'ICICI Wealth Account',
              bankAccountId: 'ba_icici_sav',
              applicationNumber: 'ASBA202677301',
              isDeductedFromBank: true,
              includeInNetWorth: false,
              convertedHoldingId: 'stk-swiggy',
              status: 'active',
              lastUpdated: daysOffsetIso(-29),
              createdAt: daysOffsetIso(-38),
            },
            {
              id: 'ipo-hyundai',
              name: 'Hyundai Motor India IPO',
              companyName: 'Hyundai Motor India Ltd',
              symbol: 'HYUNDAI',
              bidPrice: 1960,
              lotsApplied: 1,
              sharesPerLot: 7,
              blockedAmount: 0,
              applicationAmount: 13720,
              allottedLots: 0,
              allottedQuantity: 0,
              allottedAmount: 0,
              refundAmount: 13720,
              ipoStatus: 'refunded',
              applicationDate: daysOffsetDate(-52),
              allotmentDate: daysOffsetDate(-47),
              bankUsed: 'HDFC Primary Savings',
              bankAccountId: 'ba_hdfc_sav',
              applicationNumber: 'ASBA202660119',
              isDeductedFromBank: true,
              includeInNetWorth: false,
              status: 'active',
              lastUpdated: daysOffsetIso(-45),
              createdAt: daysOffsetIso(-52),
            },
          ];
          for (const ipo of ipos) tx.objectStore('ipoApplications').put(ipo);
        }

        if (!isEmpty && db.objectStoreNames.contains('sips')) {
          const dayPlus = (offset) => {
            const dt = new Date(now.getTime() + offset * 86400000);
            return Math.min(28, dt.getDate());
          };
          const sips = [
            {
              id: 'sip-ppfas',
              name: 'Parag Parikh Flexi Cap Direct Growth',
              fundName: 'Parag Parikh Flexi Cap Direct Growth',
              amcName: 'PPFAS Mutual Fund',
              amount: 15000,
              deductionDay: dayPlus(2),
              frequency: 'monthly',
              bankAccountId: 'ba_hdfc_sav',
              bankName: 'HDFC Bank',
              accountName: 'HDFC Primary Savings',
              accountNumberMasked: '•••• 4821',
              platform: 'Groww',
              sipStatus: 'active',
              status: 'active',
              reminderEnabled: true,
              createdAt: daysOffsetIso(-180),
              updatedAt: daysOffsetIso(-1),
            },
            {
              id: 'sip-uti-nifty',
              name: 'UTI Nifty 50 Index Fund Direct Plan Growth',
              fundName: 'UTI Nifty 50 Index Fund Direct Plan Growth',
              amcName: 'UTI Mutual Fund',
              amount: 10000,
              deductionDay: dayPlus(4),
              frequency: 'monthly',
              bankAccountId: 'ba_icici_sav',
              bankName: 'ICICI Bank',
              accountName: 'ICICI Wealth Account',
              accountNumberMasked: '•••• 7294',
              platform: 'Coin by Zerodha',
              sipStatus: 'active',
              status: 'active',
              reminderEnabled: true,
              createdAt: daysOffsetIso(-150),
              updatedAt: daysOffsetIso(-1),
            },
            {
              id: 'sip-hdfc-midcap',
              name: 'HDFC Mid-Cap Opportunities Direct Growth',
              fundName: 'HDFC Mid-Cap Opportunities Direct Growth',
              amcName: 'HDFC Mutual Fund',
              amount: 8000,
              deductionDay: dayPlus(3),
              frequency: 'monthly',
              bankAccountId: 'ba_sbi_sav',
              bankName: 'State Bank of India',
              accountName: 'SBI Core Savings',
              accountNumberMasked: '•••• 1103',
              platform: 'Groww',
              sipStatus: 'active',
              status: 'active',
              reminderEnabled: true,
              createdAt: daysOffsetIso(-90),
              updatedAt: daysOffsetIso(-1),
            },
            {
              id: 'sip-gold-qtr',
              name: 'SBI Gold Savings Fund Direct Growth',
              fundName: 'SBI Gold Savings Fund Direct Growth',
              amcName: 'SBI Mutual Fund',
              amount: 9000,
              deductionDay: dayPlus(14),
              frequency: 'quarterly',
              bankAccountId: 'ba_hdfc_sav',
              bankName: 'HDFC Bank',
              accountName: 'HDFC Primary Savings',
              accountNumberMasked: '•••• 4821',
              platform: 'Kuvera',
              sipStatus: 'active',
              status: 'active',
              reminderEnabled: false,
              createdAt: daysOffsetIso(-120),
              updatedAt: daysOffsetIso(-1),
            },
            {
              id: 'sip-nifty-weekly',
              name: 'ICICI Prudential Nifty Next 50 Direct',
              fundName: 'ICICI Prudential Nifty Next 50 Direct',
              amcName: 'ICICI Prudential MF',
              amount: 1500,
              deductionDay: dayPlus(6),
              frequency: 'weekly',
              bankAccountId: 'ba_hdfc_sav',
              bankName: 'HDFC Bank',
              accountName: 'HDFC Primary Savings',
              accountNumberMasked: '•••• 4821',
              platform: 'Groww',
              sipStatus: 'active',
              status: 'active',
              reminderEnabled: false,
              createdAt: daysOffsetIso(-60),
              updatedAt: daysOffsetIso(-1),
            },
            {
              id: 'sip-stopped',
              name: 'Axis Small Cap Fund Direct Growth',
              fundName: 'Axis Small Cap Fund Direct Growth',
              amcName: 'Axis Mutual Fund',
              amount: 5000,
              deductionDay: dayPlus(22),
              frequency: 'monthly',
              bankAccountId: 'ba_hdfc_sav',
              bankName: 'HDFC Bank',
              accountName: 'HDFC Primary Savings',
              accountNumberMasked: '•••• 4821',
              platform: 'Groww',
              sipStatus: 'stopped',
              status: 'active',
              reminderEnabled: false,
              createdAt: daysOffsetIso(-210),
              updatedAt: daysOffsetIso(-30),
            },
          ];
          for (const sip of sips) tx.objectStore('sips').put(sip);
        }

        if (!isEmpty && db.objectStoreNames.contains('investmentHoldings')) {
          tx.objectStore('investmentHoldings').put({
            id: 'stk-waaree',
            name: 'Waaree Energies Limited',
            displayName: 'Waaree Energies',
            symbol: 'WAAREEENER',
            assetType: 'STOCK',
            type: 'stock',
            broker: 'Groww',
            quantity: 9,
            unitsHeld: 9,
            unit: 'shares',
            averageBuyPrice: 1503,
            currentPrice: 2450,
            investedAmount: 13527,
            currentValue: 22050,
            priceSource: 'NSE',
            priceStatus: 'updated',
            priceUpdatedAt: daysOffsetIso(-1),
            includeInNetWorth: true,
            status: 'active',
            lastUpdated: daysOffsetIso(-1),
          });
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, emptyMode);
}

async function run() {
  const { server, url } = await startServer();
  const executablePath = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(executablePath) ? executablePath : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const consoleErrors = [];
  const externalConsoleErrors = [];
  const pageErrors = [];
  const nativeDialogs = [];
  const e2eResults = {};
  const overflowChecks = [];

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (text.includes('127.0.0.1') || !/fonts\.|api\.|yahoo|fetch|ERR_NAME_NOT_RESOLVED/i.test(text)) {
          consoleErrors.push(text);
        } else {
          externalConsoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('dialog', async (d) => {
      nativeDialogs.push(d.message());
      await d.dismiss();
    });

    // Boot once so Dexie creates AfinityDB v11 schema
    await page.goto(`${url}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await seedSyntheticData(page, false);

    // ==================== IPO INTELLIGENCE CENTER ====================
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'titanium_dark',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.waitForSelector('#ipo-intelligence-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_dark_390_dossiers.png'), fullPage: true });

    // Light mode dossiers
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'pearl_light',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.waitForSelector('#ipo-intelligence-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_light_390_dossiers.png'), fullPage: true });

    // Dark mode timeline & ledger + persistence check
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'titanium_dark',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.click('#btn-ipo-mode-timeline');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_dark_390_timeline.png'), fullPage: false });
    const persistedIpoTimeline = await page.evaluate(() => localStorage.getItem('afinity_ipo_display_mode'));
    e2eResults.ipoModePersistedTimeline = persistedIpoTimeline === 'timeline';

    await page.click('#btn-ipo-mode-ledger');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_dark_390_ledger.png'), fullPage: false });

    // Add IPO Modal (Dark & Light) + ASBA preview
    await page.click('#btn-ipo-add');
    await page.waitForSelector('#modal-add-ipo', { timeout: 5000 });
    await page.fill('#ipo-company-name', 'Hexaware Technologies');
    await page.fill('#ipo-symbol', 'HEXAWARE');
    await page.fill('#ipo-bid-price', '708');
    await page.fill('#ipo-lots-applied', '1');
    await page.fill('#ipo-shares-per-lot', '21');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_modal_add_dark_390.png'), fullPage: false });

    // Save IPO & verify ASBA bank debit
    await page.click('#btn-save-ipo');
    await page.waitForTimeout(550);
    const createdCardVisible = (await page.locator('article:has-text("Hexaware"), div:has-text("Hexaware Technologies")').count()) > 0;
    const hdfcAfterApply = await page.evaluate(() => {
      return new Promise((res) => {
        const req = indexedDB.open('AfinityDB');
        req.onsuccess = () => {
          const tx = req.result.transaction(['bankAccounts'], 'readonly');
          const g = tx.objectStore('bankAccounts').get('ba_hdfc_sav');
          g.onsuccess = () => res(g.result?.balance ?? null);
        };
      });
    });
    e2eResults.ipoCreateVisible = createdCardVisible;
    e2eResults.hdfcBalanceAfterIpoApply = hdfcAfterApply;
    e2eResults.asbaLienDebited = hdfcAfterApply === 145000 - 708 * 21;

    // Privacy Mode ON check (IPO)
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'titanium_dark',
      ipoMode: 'dossiers',
      privacyMode: true,
    });
    await page.waitForSelector('#ipo-intelligence-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_privacy_390.png'), fullPage: false });
    const ipoPrivacyText = await page.locator('#ipo-intelligence-hero').innerText();
    e2eResults.ipoPrivacyMasked = ipoPrivacyText.includes('•••••') && !ipoPrivacyText.includes('29,960');

    // Light AddIPOModal preview
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'pearl_light',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.click('#btn-ipo-add');
    await page.waitForSelector('#modal-add-ipo', { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_modal_add_light_390.png'), fullPage: false });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // ==================== SIP INVESTMENT PLANNER ====================
    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'titanium_dark',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.waitForSelector('#sip-planner-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_dark_390_planner.png'), fullPage: true });

    // Light mode planner
    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'pearl_light',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.waitForSelector('#sip-planner-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_light_390_planner.png'), fullPage: true });

    // Toggle SIP Analytics breakdown
    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'titanium_dark',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.waitForSelector('#btn-toggle-sip-analytics-hero', { timeout: 6000 });
    await page.click('#btn-toggle-sip-analytics-hero');
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_analytics_donut_390.png'), fullPage: false });

    // SIP Schedule mode + persistence check
    await page.click('#btn-sip-mode-schedule');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_dark_390_schedule.png'), fullPage: false });
    const persistedSipSchedule = await page.evaluate(() => localStorage.getItem('afinity_sip_display_mode'));
    e2eResults.sipModePersistedSchedule = persistedSipSchedule === 'schedule';

    // SIP Bank Safety mode
    await page.click('#btn-sip-mode-bank_safety');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_dark_390_bank_safety.png'), fullPage: false });

    // Return to planner for modal checks
    await page.click('#btn-sip-mode-planner');
    await page.waitForTimeout(300);

    // Add SIP Modal (Dark & Light)
    await page.click('#btn-add-sip-hero');
    await page.waitForSelector('#sip-management-modal', { timeout: 5000 });
    await page.fill('#sip-fund-name', 'Nippon India Small Cap Direct');
    await page.fill('#sip-amount', '2500');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_modal_add_dark_390.png'), fullPage: false });
    await page.click('#btn-save-sip');
    await page.waitForTimeout(550);
    e2eResults.sipCreateVisible = (await page.locator('text=Nippon India Small Cap Direct').count()) > 0;

    // Open SIP Detail modal via SIPCard more-actions menu
    await page.locator('button[aria-label="More actions for Parag Parikh Flexi Cap Direct Growth"]').first().click();
    await page.waitForTimeout(200);
    await page.locator('button:has-text("View Details"), button:has-text("Details")').first().click();
    await page.waitForSelector('#sip-detail-modal', { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_detail_modal_390.png'), fullPage: false });
    await page.locator('#sip-detail-modal button[aria-label="Close modal"]').click();
    await page.waitForTimeout(250);

    // Open Delete SIP modal on newly created SIP & verify cancel + confirm
    const newSipMore = page.locator('button[aria-label="More actions for Nippon India Small Cap Direct"]').first();
    if ((await newSipMore.count()) > 0) {
      await newSipMore.click();
      await page.waitForTimeout(200);
      await page.locator('button:has-text("Delete")').first().click();
      await page.waitForSelector('#modal-delete-sip', { timeout: 5000 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT_DIR, 'sip_delete_modal_390.png'), fullPage: false });
      await page.locator('#modal-delete-sip button:has-text("Cancel")').click();
      await page.waitForTimeout(200);
      e2eResults.sipDeleteCancelPreserved = (await page.locator('text=Nippon India Small Cap Direct').count()) > 0;

      await newSipMore.click();
      await page.waitForTimeout(200);
      await page.locator('button:has-text("Delete")').first().click();
      await page.waitForSelector('#modal-delete-sip', { timeout: 5000 });
      await page.click('#btn-confirm-delete-sip');
      await page.waitForTimeout(450);
      e2eResults.sipDeleteConfirmRemoved = (await newSipMore.count()) === 0;
    }

    // Open RecordInvestmentModal via SIPCard direct Record button or more-actions menu
    const recordBtn = page.locator('button:has-text("Record Contribution"), button:has-text("Record SIP"), button:has-text("Record")').first();
    if ((await recordBtn.count()) > 0) {
      await recordBtn.click();
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT_DIR, 'sip_record_investment_modal_390.png'), fullPage: false });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }

    // Light Add SIP Modal
    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'pearl_light',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.click('#btn-add-sip-hero');
    await page.waitForSelector('#sip-management-modal', { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_modal_add_light_390.png'), fullPage: false });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Privacy Mode ON check (SIP)
    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'titanium_dark',
      sipMode: 'planner',
      privacyMode: true,
    });
    await page.waitForSelector('#sip-planner-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_privacy_390.png'), fullPage: false });
    const sipPrivacyText = await page.locator('#sip-planner-hero').innerText();
    e2eResults.sipPrivacyMasked = sipPrivacyText.includes('•••••') && !sipPrivacyText.includes('15,000');

    // Empty state screenshots
    await seedSyntheticData(page, true);
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'titanium_dark',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.waitForSelector('#ipo-intelligence-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_empty_390.png'), fullPage: false });

    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'titanium_dark',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.waitForSelector('#sip-planner-hero', { timeout: 8000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_empty_390.png'), fullPage: false });

    // Re-seed full data for desktop + 9-theme + viewport overflow audit
    await seedSyntheticData(page, false);

    // 9-theme spot checks (IPO & SIP alternating)
    for (let i = 0; i < THEMES.length; i++) {
      const themeId = THEMES[i];
      const route = i % 2 === 0 ? '/investments?tab=ipo' : '/investments?tab=sips';
      await setAppearance(page, url, route, {
        themeId,
        ipoMode: 'dossiers',
        sipMode: 'planner',
        privacyMode: false,
      });
      await page.screenshot({ path: path.join(OUT_DIR, `theme_${themeId}.png`), fullPage: false });
    }

    // Desktop 1440 dark & light
    await page.setViewportSize({ width: 1440, height: 900 });
    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'titanium_dark',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_dark_1440_full.png'), fullPage: true });

    await setAppearance(page, url, '/investments?tab=ipo', {
      themeId: 'pearl_light',
      ipoMode: 'dossiers',
      privacyMode: false,
    });
    await page.screenshot({ path: path.join(OUT_DIR, 'ipo_light_1440_full.png'), fullPage: true });

    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'titanium_dark',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_dark_1440_full.png'), fullPage: true });

    await setAppearance(page, url, '/investments?tab=sips', {
      themeId: 'pearl_light',
      sipMode: 'planner',
      privacyMode: false,
    });
    await page.waitForSelector('#sip-planner-hero', { timeout: 8000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, 'sip_light_1440_full.png'), fullPage: true });

    // 9-viewport responsive overflow audit across both modules
    for (const mod of [
      { key: 'ipo', route: '/investments?tab=ipo' },
      { key: 'sip', route: '/investments?tab=sips' },
    ]) {
      await setAppearance(page, url, mod.route, {
        themeId: 'titanium_dark',
        ipoMode: 'dossiers',
        sipMode: 'planner',
        privacyMode: false,
      });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(220);
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        }));
        overflowChecks.push({ module: mod.key, viewport: vp.name, width: vp.width, ...metrics });
      }
    }

    const report = {
      timestamp: new Date().toISOString(),
      e2eResults,
      consoleErrors,
      externalConsoleErrorsCount: externalConsoleErrors.length,
      pageErrors,
      nativeDialogs,
      overflowChecks,
      overflowCount: overflowChecks.filter((c) => c.overflow).length,
      screenshotCount: fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png')).length,
    };

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));

    if (pageErrors.length > 0 || nativeDialogs.length > 0 || report.overflowCount > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
