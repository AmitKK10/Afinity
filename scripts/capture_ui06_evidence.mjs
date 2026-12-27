import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui06-evidence');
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

async function setAppearance(page, opts) {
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
    if (o.displayMode) {
      localStorage.setItem('afinity_investments_display_mode', o.displayMode);
    }
  }, opts);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(750);
}

async function seedSyntheticInvestments(page) {
  await page.evaluate(async () => {
    const now = new Date();
    const daysAgoIso = (d) => new Date(now.getTime() - d * 86400000).toISOString();
    const formatDateLabel = (d) => {
      const dt = new Date(now.getTime() - d * 86400000);
      return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    };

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

        if (db.objectStoreNames.contains('banks')) {
          tx.objectStore('banks').put({
            id: 'bank_hdfc',
            name: 'HDFC Bank',
            shortCode: 'HDFC',
            createdAt: daysAgoIso(360),
            updatedAt: daysAgoIso(1),
          });
        }

        if (db.objectStoreNames.contains('bankAccounts')) {
          tx.objectStore('bankAccounts').put({
            id: 'ba_hdfc_sav',
            bankId: 'bank_hdfc',
            bankName: 'HDFC Bank',
            accountName: 'HDFC Savings',
            accountType: 'savings',
            accountNumberLast4: '4821',
            balance: 185000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: daysAgoIso(360),
            updatedAt: daysAgoIso(1),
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
            lastUpdated: daysAgoIso(1),
            createdAt: daysAgoIso(200),
          });
        }

        if (db.objectStoreNames.contains('settings')) {
          tx.objectStore('settings').put({
            id: 'global',
            priceRefreshFrequency: 'manual_only',
            lastMarketPriceRefreshAt: daysAgoIso(0),
            updatedAt: daysAgoIso(0),
          });
        }

        if (db.objectStoreNames.contains('investmentHoldings')) {
          const holdings = [
            {
              id: 'stk-tcs',
              name: 'Tata Consultancy Services',
              displayName: 'TCS Ltd',
              symbol: 'TCS',
              assetType: 'STOCK',
              type: 'stock',
              broker: 'Groww',
              platform: 'Groww',
              quantity: 20,
              unitsHeld: 20,
              unit: 'shares',
              averageBuyPrice: 3200,
              currentPrice: 3916,
              investedAmount: 64000,
              currentValue: 78320,
              priceSource: 'NSE',
              priceStatus: 'updated',
              priceUpdatedAt: daysAgoIso(0),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(0),
              isin: 'INE467B01029',
              notes: 'Core IT compounder',
            },
            {
              id: 'stk-infy',
              name: 'Infosys Limited',
              displayName: 'Infosys',
              symbol: 'INFY',
              assetType: 'STOCK',
              type: 'stock',
              broker: 'Zerodha',
              platform: 'Zerodha',
              quantity: 25,
              unitsHeld: 25,
              unit: 'shares',
              averageBuyPrice: 1750,
              currentPrice: 1605,
              investedAmount: 43750,
              currentValue: 40125,
              priceSource: 'NSE',
              priceStatus: 'failed',
              priceFailureReason: 'Upstream quote timeout; retaining previous value.',
              priceUpdatedAt: daysAgoIso(3),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(3),
              isin: 'INE009A01021',
            },
            {
              id: 'etf-nifty',
              name: 'Nippon India ETF Nifty BeES',
              displayName: 'Nifty BeES ETF',
              symbol: 'NIFTYBEES',
              assetType: 'ETF',
              type: 'etf',
              broker: 'Groww',
              platform: 'Groww',
              quantity: 180,
              unitsHeld: 180,
              unit: 'units',
              averageBuyPrice: 230,
              currentPrice: 267.5,
              investedAmount: 41400,
              currentValue: 48150,
              priceSource: 'NSE',
              priceStatus: 'updated',
              priceUpdatedAt: daysAgoIso(0),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(0),
            },
            {
              id: 'mf-ppfas',
              name: 'Parag Parikh Flexi Cap Fund Direct-G',
              displayName: 'PPFAS Flexi Cap',
              symbol: 'PPFAS',
              schemeCode: '122639',
              assetType: 'MUTUAL_FUND',
              type: 'mutual_fund',
              broker: 'Groww',
              platform: 'Groww',
              quantity: 1200,
              unitsHeld: 1200,
              unit: 'units',
              averageBuyPrice: 66.5,
              currentPrice: 84.3,
              investedAmount: 79800,
              currentValue: 101160,
              priceSource: 'AMFI',
              priceStatus: 'updated',
              priceUpdatedAt: daysAgoIso(0),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(0),
            },
            {
              id: 'gold-coin',
              name: '24K Sovereign Gold Coins',
              displayName: '24K Gold Bullion',
              assetType: 'GOLD',
              type: 'gold',
              broker: 'Physical Vault',
              platform: 'Physical Vault',
              quantity: 15,
              unitsHeld: 15,
              unit: 'grams',
              averageBuyPrice: 6400,
              currentPrice: 7610,
              investedAmount: 96000,
              currentValue: 114150,
              priceSource: 'MANUAL',
              priceUpdatedAt: daysAgoIso(2),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(2),
            },
            {
              id: 'jewel-chain',
              name: 'Family Gold Necklace',
              displayName: 'Gold Jewellery',
              assetType: 'JEWELLERY',
              type: 'other',
              broker: 'Physical Vault',
              platform: 'Physical Vault',
              quantity: 24,
              unitsHeld: 24,
              unit: 'grams',
              averageBuyPrice: 5800,
              currentPrice: 6900,
              investedAmount: 139200,
              currentValue: 165600,
              priceSource: 'MANUAL',
              priceUpdatedAt: daysAgoIso(15),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(15),
              notes: 'Heirloom valuation recorded manually',
            },
            {
              id: 'sgb-2028',
              name: 'Sovereign Gold Bond 2028',
              displayName: 'SGB 2028 Series',
              symbol: 'SGB2028',
              assetType: 'SGB',
              type: 'gold',
              broker: 'Direct',
              platform: 'Direct',
              quantity: 5,
              unitsHeld: 5,
              unit: 'units',
              averageBuyPrice: 5900,
              currentPrice: 8230,
              investedAmount: 29500,
              currentValue: 41150,
              priceSource: 'MANUAL',
              priceUpdatedAt: daysAgoIso(5),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(5),
            },
            {
              id: 'unl-sbi',
              name: 'SBI Funds Management',
              displayName: 'SBI AMC Unlisted',
              symbol: 'SBIFML',
              assetType: 'UNLISTED_EQUITY',
              type: 'unlisted_equity',
              broker: 'Direct',
              platform: 'Direct',
              quantity: 10,
              unitsHeld: 10,
              unit: 'shares',
              averageBuyPrice: 1450,
              currentPrice: 1850,
              investedAmount: 14500,
              currentValue: 18500,
              priceSource: 'MANUAL',
              priceStatus: 'unlisted',
              priceUpdatedAt: daysAgoIso(20),
              includeInNetWorth: true,
              status: 'active',
              lastUpdated: daysAgoIso(20),
            },
            {
              id: 'stk-arch',
              name: 'Legacy Exited Equity',
              displayName: 'Legacy Exited Co',
              symbol: 'LEGACY',
              assetType: 'STOCK',
              type: 'stock',
              broker: 'Zerodha',
              platform: 'Zerodha',
              quantity: 5,
              unitsHeld: 5,
              unit: 'shares',
              averageBuyPrice: 1000,
              currentPrice: 1200,
              investedAmount: 5000,
              currentValue: 6000,
              priceSource: 'MANUAL',
              includeInNetWorth: false,
              status: 'archived',
              lastUpdated: daysAgoIso(90),
            },
          ];
          for (const h of holdings) tx.objectStore('investmentHoldings').put(h);
        }

        if (db.objectStoreNames.contains('ipoApplications')) {
          tx.objectStore('ipoApplications').put({
            id: 'ipo-1',
            name: 'Nova Energy Ltd',
            companyName: 'Nova Energy Ltd',
            symbol: 'NOVAEN',
            bankUsed: 'HDFC Bank',
            lotsApplied: 1,
            sharesPerLot: 40,
            bidPrice: 370,
            blockedAmount: 14800,
            ipoStatus: 'applied',
            status: 'active',
            appliedDate: daysAgoIso(2).split('T')[0],
            createdAt: daysAgoIso(2),
            updatedAt: daysAgoIso(2),
          });
        }

        if (db.objectStoreNames.contains('sips')) {
          tx.objectStore('sips').put({
            id: 'sip-1',
            fundName: 'Parag Parikh Flexi Cap Fund',
            amount: 10000,
            deductionDay: 15,
            bankAccountId: 'ba_hdfc_sav',
            bankAccountName: 'HDFC Savings',
            sipStatus: 'active',
            frequency: 'monthly',
            createdAt: daysAgoIso(120),
            updatedAt: daysAgoIso(1),
          });
        }

        if (db.objectStoreNames.contains('snapshots')) {
          const snaps = [
            { id: 'snap-1', dateString: formatDateLabel(150), timestamp: daysAgoIso(150), investmentTotal: 510000, totalNetWorth: 685000 },
            { id: 'snap-2', dateString: formatDateLabel(100), timestamp: daysAgoIso(100), investmentTotal: 542000, totalNetWorth: 722000 },
            { id: 'snap-3', dateString: formatDateLabel(45), timestamp: daysAgoIso(45), investmentTotal: 579500, totalNetWorth: 769000 },
            { id: 'snap-4', dateString: formatDateLabel(2), timestamp: daysAgoIso(2), investmentTotal: 607155, totalNetWorth: 810655 },
          ];
          for (const s of snaps) tx.objectStore('snapshots').put(s);
        }

        if (db.objectStoreNames.contains('auditEvents')) {
          tx.objectStore('auditEvents').put({
            id: 'evt-1',
            type: 'ACCOUNT_UPDATED',
            entityId: 'stk-tcs',
            timestamp: daysAgoIso(10),
            description: 'Market price updated',
            metadata: { holdingId: 'stk-tcs', previousPrice: 3680, newPrice: 3810, priceSource: 'NSE' },
          });
          tx.objectStore('auditEvents').put({
            id: 'evt-2',
            type: 'ACCOUNT_UPDATED',
            entityId: 'stk-tcs',
            timestamp: daysAgoIso(1),
            description: 'Market price updated',
            metadata: { holdingId: 'stk-tcs', previousPrice: 3810, newPrice: 3916, priceSource: 'NSE' },
          });
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  });
}

async function run() {
  const { server, url } = await startServer();
  const executablePath = fs.existsSync('/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell')
    ? '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell'
    : undefined;

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const consoleErrors = [];
  const externalConsoleErrors = [];
  const pageErrors = [];
  const nativeDialogs = [];
  const overflowChecks = [];
  const e2eResults = {};

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (/mfapi\.in|fonts\.googleapis|gstatic|favicon|net::ERR_FAILED|api\/market-price/i.test(text)) {
          externalConsoleErrors.push(text);
        } else {
          consoleErrors.push(text);
        }
      }
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('dialog', async (d) => {
      nativeDialogs.push({ type: d.type(), message: d.message() });
      await d.dismiss();
    });

    await page.goto(`${url}/#/investments`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await seedSyntheticInvestments(page);
    await setAppearance(page, { themeId: 'titanium_dark', displayMode: 'portfolio' });

    // Mobile full-page dark & light
    await page.waitForSelector('#investment-portfolio-hero', { timeout: 10000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_dark_390_full.png'), fullPage: true });

    // Capture top viewport hero cleanly
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_dark_390_hero.png'), fullPage: false });

    // Display modes on 390 dark
    for (const mode of ['portfolio', 'ledger', 'terminal', 'groups']) {
      await page.click(`#btn-inv-mode-${mode}`);
      await page.waitForTimeout(280);
      await page.screenshot({ path: path.join(OUT_DIR, `mode_${mode}.png`), fullPage: true });
    }

    // Verify display mode persistence across reload
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const persistedMode = await page.evaluate(() => localStorage.getItem('afinity_investments_display_mode'));
    e2eResults.displayModePersisted = persistedMode === 'groups';

    // Back to portfolio mode for modal & category shots
    await page.click('#btn-inv-mode-portfolio');
    await page.waitForTimeout(250);

    // Category tabs
    await page.click('#cat-gold');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'cat_gold_390.png'), fullPage: true });

    await page.click('#cat-groww');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'cat_groww_390.png'), fullPage: true });

    await page.click('#cat-all');
    await page.waitForTimeout(300);

    // Search empty state
    const searchInput = page.locator('input[placeholder*="Search company"]');
    await searchInput.fill('ZZZZ_NO_SUCH_STOCK');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_empty_search.png'), fullPage: false });
    await searchInput.fill('');
    await page.waitForTimeout(250);

    // Modals
    await page.click('#holding-card-stk-tcs');
    await page.waitForSelector('#investment-detail-modal', { timeout: 5000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_detail.png') });
    await page.click('button[aria-label="Close detail modal"]');
    await page.waitForTimeout(200);

    await page.click('#btn-hero-add-holding');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_add.png') });

    // E2E 1: Create holding HDFCBANK
    await page.fill('input[placeholder*="Tata Motors"]', 'HDFC Bank Equity');
    await page.fill('input[placeholder*="RELIANCE"]', 'HDFCBANK');
    const numInputs = page.locator('form input[type="number"]');
    await numInputs.nth(0).fill('10');
    await numInputs.nth(1).fill('1500');
    await numInputs.nth(2).fill('1700');
    await page.click('button[type="submit"]:has-text("Add Investment")');
    await page.waitForTimeout(500);
    const createdText = await page.locator('#investments-page-root').innerText();
    e2eResults.createHoldingWorked = createdText.includes('HDFC Bank Equity') && createdText.includes('17,000');

    // E2E 2: Edit holding quantity 10 -> 12 (value 17,000 -> 20,400)
    const hdfcCard = page.locator('article:has-text("HDFC Bank Equity")').first();
    await hdfcCard.locator('button[title="Edit holding"]').click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_edit.png') });
    await page.locator('form input[type="number"]').nth(0).fill('12');
    await page.click('button[type="submit"]:has-text("Save Holding Changes")');
    await page.waitForTimeout(500);
    const editedText = await page.locator('article:has-text("HDFC Bank Equity")').first().innerText();
    e2eResults.editHoldingWorked = editedText.includes('20,400');

    // E2E 3: Update Price 1700 -> 1800 (value 20,400 -> 21,600)
    await page.locator('article:has-text("HDFC Bank Equity")').first().locator('button[aria-label^="More actions"]').click();
    await page.waitForTimeout(150);
    await page.click('button:has-text("Update Price")');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_update_price.png') });
    await page.locator('form input[type="number"]').first().fill('1800');
    await page.click('button[type="submit"]:has-text("Confirm Price Update")');
    await page.waitForTimeout(500);
    const repricedText = await page.locator('article:has-text("HDFC Bank Equity")').first().innerText();
    e2eResults.updatePriceWorked = repricedText.includes('21,600');

    // Price History modal on TCS
    await page.click('#holding-menu-btn-stk-tcs');
    await page.waitForTimeout(150);
    await page.click('button:has-text("Price History")');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_price_history.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    if (await page.locator('button[aria-label="Close modal"], button[aria-label="Close"]').first().isVisible()) {
      await page.locator('button[aria-label="Close modal"], button[aria-label="Close"]').first().click().catch(() => {});
    }

    // Price Settings modal
    await page.click('#btn-price-settings');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_price_settings.png') });
    await page.click('button:has-text("Cancel")');
    await page.waitForTimeout(200);

    // E2E 4: Delete Cancel -> Preserved, Delete Confirm -> Removed (zero native confirm!)
    await page.locator('article:has-text("HDFC Bank Equity")').first().locator('button[aria-label^="More actions"]').click();
    await page.waitForTimeout(150);
    await page.click('button:has-text("Delete Permanently")');
    await page.waitForSelector('#modal-confirm-delete-investment', { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_delete_confirm.png') });

    // Cancel first
    await page.click('#btn-cancel-delete-investment');
    await page.waitForTimeout(250);
    const stillThere = (await page.locator('article:has-text("HDFC Bank Equity")').count()) > 0;
    e2eResults.deleteCancelPreserved = stillThere;

    // Confirm delete
    await page.locator('article:has-text("HDFC Bank Equity")').first().locator('button[aria-label^="More actions"]').click();
    await page.waitForTimeout(150);
    await page.click('button:has-text("Delete Permanently")');
    await page.waitForSelector('#modal-confirm-delete-investment', { timeout: 5000 });
    await page.click('#btn-confirm-delete-investment');
    await page.waitForTimeout(450);
    const removed = (await page.locator('article:has-text("HDFC Bank Equity")').count()) === 0;
    e2eResults.deleteConfirmRemoved = removed;

    // Privacy Mode ON check
    await setAppearance(page, { themeId: 'titanium_dark', displayMode: 'portfolio', privacyMode: true });
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_privacy_390.png'), fullPage: false });
    const heroPrivacyText = await page.locator('#investment-portfolio-hero').innerText();
    const cardPrivacyText = await page.locator('#holding-card-stk-tcs').innerText();
    e2eResults.privacyMaskedHero = heroPrivacyText.includes('•••••') && !heroPrivacyText.includes('6,07,155');
    e2eResults.privacyMaskedCard = cardPrivacyText.includes('•••••') && cardPrivacyText.includes('•• shares');

    // Light Theme 390 full-page
    await setAppearance(page, { themeId: 'pearl_light', displayMode: 'portfolio', privacyMode: false });
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_light_390_full.png'), fullPage: true });

    // All 9 themes at 390px (above-the-fold hero + top analytics)
    for (const themeId of THEMES) {
      await setAppearance(page, { themeId, displayMode: 'portfolio', privacyMode: false });
      await page.screenshot({ path: path.join(OUT_DIR, `theme_${themeId}.png`), fullPage: false });
    }

    // Desktop 1440 dark & light + ledger/terminal modes
    await page.setViewportSize({ width: 1440, height: 900 });
    await setAppearance(page, { themeId: 'titanium_dark', displayMode: 'portfolio', privacyMode: false });
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_dark_1440_full.png'), fullPage: true });

    await page.click('#btn-inv-mode-ledger');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop_mode_ledger.png'), fullPage: false });

    await page.click('#btn-inv-mode-terminal');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'desktop_mode_terminal.png'), fullPage: false });

    await setAppearance(page, { themeId: 'pearl_light', displayMode: 'portfolio', privacyMode: false });
    await page.screenshot({ path: path.join(OUT_DIR, 'investments_light_1440_full.png'), fullPage: true });

    // 9-viewport overflow audit
    await setAppearance(page, { themeId: 'titanium_dark', displayMode: 'portfolio', privacyMode: false });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(250);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      overflowChecks.push({ viewport: vp.name, width: vp.width, ...metrics });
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
