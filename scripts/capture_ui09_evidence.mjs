import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui09-evidence');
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
        effectIntensity: 'premium',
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
    if (o.displayMode) localStorage.setItem('afinity_cashflow_display_mode', o.displayMode);
  }, opts);

  if (page.url() !== `${baseUrl}/#${routePath}`) {
    await page.goto(`${baseUrl}/#${routePath}`, { waitUntil: 'networkidle' });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
}

async function seedSyntheticCashflowData(page, emptyMode = false) {
  await page.evaluate(async (isEmpty) => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 15);
    const pym = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const iso = now.toISOString();

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const targets = [
          'cashflowTransactions',
          'bankAccounts',
          'creditCards',
          'investmentHoldings',
          'khatabookEntries',
          'categoryBudgets',
          'financialGoals',
          'settings',
        ].filter((n) => db.objectStoreNames.contains(n));
        const tx = db.transaction(targets, 'readwrite');
        for (const name of targets) {
          if (name !== 'settings') tx.objectStore(name).clear();
        }

        if (!isEmpty) {
          if (db.objectStoreNames.contains('bankAccounts')) {
            tx.objectStore('bankAccounts').put({
              id: 'bank_hdfc',
              bankName: 'HDFC Bank',
              accountName: 'HDFC Imperia Savings',
              accountType: 'savings',
              currentBalance: 245000,
              isPrimary: true,
              isArchived: false,
              createdAt: iso,
              updatedAt: iso,
            });
          }

          if (db.objectStoreNames.contains('investmentHoldings')) {
            // Exact +22.58% gain (100000 -> 122580) to verify single '+' regression fix!
            tx.objectStore('investmentHoldings').put({
              id: 'inv_nifty',
              name: 'Nifty 50 Index Fund',
              assetType: 'MUTUAL_FUND',
              type: 'mutual_fund',
              symbol: 'NIFTY50',
              investedAmount: 100000,
              currentValue: 122580,
              quantity: 500,
              units: 500,
              averageBuyPrice: 200,
              currentPrice: 245.16,
              includeInNetWorth: true,
              status: 'ACTIVE',
              createdAt: iso,
              updatedAt: iso,
            });
          }

          if (db.objectStoreNames.contains('khatabookEntries')) {
            tx.objectStore('khatabookEntries').put({
              id: 'kb_rahul',
              personName: 'Rahul Verma',
              type: 'receivable',
              originalAmount: 1200,
              paidAmount: 0,
              remainingAmount: 1200,
              isSettled: false,
              cashflowTransactionId: 'tx_split_1',
              date: `${ym}-12`,
              notes: 'Dinner split',
              createdAt: iso,
              updatedAt: iso,
            });
          }

          const cfStore = tx.objectStore('cashflowTransactions');
          const rows = [
            {
              id: 'tx_inc_1',
              type: 'INCOME',
              categoryId: 'cat_salary',
              categoryName: 'Salary',
              subcategoryId: 'sub_monthly',
              subcategoryName: 'Monthly Pay',
              amount: 125000,
              date: `${ym}-01`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              description: 'December Salary Credit',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-01T09:00:00.000Z`,
              updatedAt: `${ym}-01T09:00:00.000Z`,
            },
            {
              id: 'tx_exp_rent',
              type: 'EXPENSE',
              categoryId: 'cat_housing',
              categoryName: 'Housing',
              subcategoryId: 'sub_rent',
              subcategoryName: 'Apartment Rent',
              amount: 28000,
              date: `${ym}-03`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              merchant: 'Prestige Residences',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-03T10:15:00.000Z`,
              updatedAt: `${ym}-03T10:15:00.000Z`,
            },
            {
              id: 'tx_split_1',
              type: 'EXPENSE',
              categoryId: 'cat_food',
              categoryName: 'Food & Dining',
              subcategoryId: 'sub_rest',
              subcategoryName: 'Fine Dining',
              amount: 1800,
              totalAmount: 3000,
              isSplit: true,
              splitDetails: {
                totalAmount: 3000,
                myShare: 1800,
                participants: [{ personName: 'Rahul Verma', share: 1200, khatabookEntryId: 'kb_rahul', isSettled: false }],
              },
              date: `${ym}-12`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              merchant: 'Bastian Bistro',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-12T21:10:00.000Z`,
              updatedAt: `${ym}-12T21:10:00.000Z`,
            },
            {
              id: 'tx_mm_1',
              type: 'EXPENSE',
              categoryId: 'cat_groc',
              categoryName: 'Groceries',
              subcategoryId: 'sub_online',
              subcategoryName: 'Instamart',
              amount: 1450.75,
              date: `${ym}-14`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              sourceAccountName: 'HDFC Checking',
              merchant: 'Swiggy Instamart',
              source: 'MONEY_MANAGER',
              balanceImpactMode: 'TRACKING_ONLY',
              importBatchId: 'mm_batch_synth_01',
              sourceTransactionType: 'Exp.',
              sourceCategoryName: 'Food',
              sourceSubcategoryName: 'Groceries',
              sourceFingerprint: 'fp_synth_mm_001',
              refundDetails: {
                totalRefunded: 200,
                myTotalRefundShare: 200,
                remainingRefundable: 1250.75,
                refunds: [{ id: 'ref_1', amount: 200, date: `${ym}-15`, destinationType: 'bank', destinationId: 'bank_hdfc', destinationName: 'HDFC Imperia', notes: 'Missing item' }],
              },
              createdAt: `${ym}-14T18:20:00.000Z`,
              updatedAt: `${ym}-14T18:20:00.000Z`,
            },
            {
              id: 'tx_shop_cb',
              type: 'EXPENSE',
              categoryId: 'cat_shop',
              categoryName: 'Shopping',
              subcategoryId: 'sub_elec',
              subcategoryName: 'Electronics',
              amount: 4500,
              date: `${ym}-15`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              merchant: 'Croma Retail',
              cashbackDetails: {
                enabled: true,
                amount: 250,
                destinationType: 'bank',
                destinationId: 'bank_hdfc',
                destinationName: 'HDFC Imperia',
              },
              balanceImpactMode: 'TRACKING_ONLY',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-15T14:00:00.000Z`,
              updatedAt: `${ym}-15T14:00:00.000Z`,
            },
            {
              id: 'tx_trf_1',
              type: 'TRANSFER',
              categoryId: 'cat_transfer',
              categoryName: 'Transfer',
              subcategoryId: 'sub_self',
              subcategoryName: 'Self Transfer',
              amount: 20000,
              date: `${ym}-08`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              destinationType: 'wallet',
              destinationId: 'wallet_1',
              destinationName: 'UPI Lite Reserve',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-08T12:00:00.000Z`,
              updatedAt: `${ym}-08T12:00:00.000Z`,
            },
            {
              id: 'tx_cc_pay',
              type: 'CARD_PAYMENT',
              categoryId: 'cat_card',
              categoryName: 'Card Payment',
              subcategoryId: 'sub_bill',
              subcategoryName: 'Bill Settlement',
              amount: 14200,
              date: `${ym}-10`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              destinationType: 'credit_card',
              destinationId: 'cc_1',
              destinationName: 'Regalia Gold',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-10T11:30:00.000Z`,
              updatedAt: `${ym}-10T11:30:00.000Z`,
            },
            {
              id: 'tx_sip_1',
              type: 'INVESTMENT',
              categoryId: 'cat_inv',
              categoryName: 'Investment',
              subcategoryId: 'sub_sip',
              subcategoryName: 'Mutual Fund SIP',
              amount: 15000,
              date: `${ym}-05`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              destinationName: 'Nifty 50 Index Fund',
              investmentDetails: {
                investmentId: 'inv_nifty',
                investmentName: 'Nifty 50 Index Fund',
                sipId: 'sip_1',
                unitsPurchased: 61.18,
                purchaseNav: 245.16,
              },
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${ym}-05T07:00:00.000Z`,
              updatedAt: `${ym}-05T07:00:00.000Z`,
            },
            // Previous month records for honest MoM comparison
            {
              id: 'tx_prev_inc',
              type: 'INCOME',
              categoryId: 'cat_salary',
              categoryName: 'Salary',
              subcategoryId: 'sub_monthly',
              subcategoryName: 'Monthly Pay',
              amount: 120000,
              date: `${pym}-01`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              description: 'November Salary Credit',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${pym}-01T09:00:00.000Z`,
              updatedAt: `${pym}-01T09:00:00.000Z`,
            },
            {
              id: 'tx_prev_exp',
              type: 'EXPENSE',
              categoryId: 'cat_housing',
              categoryName: 'Housing',
              subcategoryId: 'sub_rent',
              subcategoryName: 'Apartment Rent',
              amount: 31000,
              date: `${pym}-03`,
              paymentSourceType: 'bank',
              paymentSourceId: 'bank_hdfc',
              paymentSourceName: 'HDFC Imperia',
              merchant: 'Prestige Residences',
              balanceImpactMode: 'LINKED_ACCOUNTING',
              source: 'AFINITY_NATIVE',
              createdAt: `${pym}-03T10:00:00.000Z`,
              updatedAt: `${pym}-03T10:00:00.000Z`,
            },
          ];

          for (const row of rows) cfStore.put(row);
        }

        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }, emptyMode);
}

async function main() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({
    executablePath: '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const pageErrors = [];
  const nativeDialogs = [];
  const overflowReport = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('dialog', async (d) => {
      nativeDialogs.push(d.message());
      await d.dismiss();
    });

    // Boot app & initialize IndexedDB schema
    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await seedSyntheticCashflowData(page, false);

    // 1. Editorial Dark 1280
    await setAppearance(page, url, '/cashflow', { themeId: 'luxury_gold', displayMode: 'editorial' });
    await page.screenshot({ path: path.join(OUT_DIR, '01_cashflow_editorial_dark_1280.png'), fullPage: true });

    // 2. Editorial Light 1280
    await setAppearance(page, url, '/cashflow', { themeId: 'pearl_light', displayMode: 'editorial' });
    await page.screenshot({ path: path.join(OUT_DIR, '02_cashflow_editorial_light_1280.png'), fullPage: true });

    // 3. Journal Mode Dark 1280
    await page.click('#cashflow-mode-journal-btn');
    await setAppearance(page, url, '/cashflow', { themeId: 'royal_sapphire', displayMode: 'journal' });
    const persistedMode = await page.evaluate(() => localStorage.getItem('afinity_cashflow_display_mode'));
    await page.screenshot({ path: path.join(OUT_DIR, '03_cashflow_journal_dark_1280.png'), fullPage: true });

    // 4. Terminal Mode Dark 1280
    await page.click('#cashflow-mode-terminal-btn');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '04_cashflow_terminal_dark_1280.png'), fullPage: true });

    // 5. Category Groups Light 1280
    await setAppearance(page, url, '/cashflow', { themeId: 'high_contrast_light', displayMode: 'category_groups' });
    await page.screenshot({ path: path.join(OUT_DIR, '05_cashflow_groups_light_1280.png'), fullPage: true });

    // 6. Audit Receipt Modal
    await setAppearance(page, url, '/cashflow', { themeId: 'titanium_dark', displayMode: 'editorial' });
    await page.click('#cashflow-inspect-btn-tx_mm_1');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '09_cashflow_audit_receipt_dark_1280.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 7. Filter Sheet Modal (light)
    await setAppearance(page, url, '/cashflow', { themeId: 'pearl_light', displayMode: 'editorial' });
    await page.click('#cashflow-open-filters-btn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '10_cashflow_filter_sheet_light_1280.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 8. Money Manager Import Modal
    await setAppearance(page, url, '/cashflow', { themeId: 'luxury_gold', displayMode: 'editorial' });
    await page.click('#cashflow-mm-import-btn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '11_cashflow_mm_import_dark_1280.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 9. Money Manager Reconciliation Modal (light)
    await setAppearance(page, url, '/cashflow', { themeId: 'pearl_light', displayMode: 'editorial' });
    await page.click('#cashflow-mm-recon-btn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '12_cashflow_mm_reconcile_light_1280.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 10. Privacy Mode
    await setAppearance(page, url, '/cashflow', { themeId: 'emerald_wealth', displayMode: 'editorial', privacyMode: true });
    await page.screenshot({ path: path.join(OUT_DIR, '13_cashflow_privacy_mode_1280.png') });

    // 11. Viewport overflow sweep (320px to 1440px)
    await setAppearance(page, url, '/cashflow', { themeId: 'luxury_gold', displayMode: 'editorial', privacyMode: false });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(220);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      overflowReport.push({ viewport: vp.name, width: vp.width, overflowPx: Math.max(0, metrics.scrollWidth - metrics.clientWidth) });
      if (vp.width === 390) {
        await page.screenshot({ path: path.join(OUT_DIR, '06_cashflow_mobile_390_dark.png'), fullPage: true });
      }
      if (vp.width === 320) {
        await page.screenshot({ path: path.join(OUT_DIR, '08_cashflow_mobile_320_dark.png'), fullPage: true });
      }
    }

    // Mobile 390 Light
    await page.setViewportSize({ width: 390, height: 844 });
    await setAppearance(page, url, '/cashflow', { themeId: 'pearl_light', displayMode: 'editorial' });
    await page.screenshot({ path: path.join(OUT_DIR, '07_cashflow_mobile_390_light.png'), fullPage: true });

    // 12. Verify Home Investment Badge shows single '+22.58%' (NOT '++22.58%')
    await page.setViewportSize({ width: 1280, height: 800 });
    await setAppearance(page, url, '/', { themeId: 'luxury_gold', privacyMode: false });
    const homeBadgeText = await page.evaluate(() => {
      const txt = document.body.innerText;
      return {
        hasSinglePlus: txt.includes('+22.58%'),
        hasDoublePlus: txt.includes('++22.58%'),
      };
    });
    await page.screenshot({ path: path.join(OUT_DIR, '15_home_investment_badge_1280.png'), fullPage: true });

    // 13. Empty State
    await seedSyntheticCashflowData(page, true);
    await setAppearance(page, url, '/cashflow', { themeId: 'pearl_light', displayMode: 'editorial' });
    await page.screenshot({ path: path.join(OUT_DIR, '14_cashflow_empty_state_1280.png'), fullPage: true });

    const maxOverflowPx = Math.max(...overflowReport.map((r) => r.overflowPx));
    const summary = {
      screenshotsCaptured: fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png')).length,
      persistedMode,
      homeBadgeText,
      maxOverflowPx,
      overflowReport,
      pageErrors,
      nativeDialogs,
    };
    fs.writeFileSync(path.join(OUT_DIR, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));

    if (pageErrors.length > 0 || nativeDialogs.length > 0 || maxOverflowPx > 0 || !homeBadgeText.hasSinglePlus || homeBadgeText.hasDoublePlus) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
