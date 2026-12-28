import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui08-evidence');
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
    if (o.creditMode) localStorage.setItem('afinity_credit_display_mode', o.creditMode);
  }, opts);

  if (page.url() !== `${baseUrl}/#${routePath}`) {
    await page.goto(`${baseUrl}/#${routePath}`, { waitUntil: 'networkidle' });
  }
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
}

async function seedSyntheticCreditData(page, emptyMode = false) {
  await page.evaluate(async (isEmpty) => {
    const now = new Date();
    const daysIso = (d) => new Date(now.getTime() + d * 86400000).toISOString();
    const daysDate = (d) => new Date(now.getTime() + d * 86400000).toISOString().split('T')[0];

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const targets = [
          'banks',
          'bankAccounts',
          'sips',
          'creditLimitGroups',
          'creditCards',
          'creditCardPayments',
          'balanceHistory',
          'snapshots',
          'settings',
        ].filter((s) => db.objectStoreNames.contains(s));

        const tx = db.transaction(targets, 'readwrite');
        for (const s of targets) tx.objectStore(s).clear();

        if (db.objectStoreNames.contains('settings')) {
          tx.objectStore('settings').put({
            id: 'global',
            priceRefreshFrequency: 'manual_only',
            lastMarketPriceRefreshAt: daysIso(0),
            updatedAt: daysIso(0),
          });
        }

        if (!isEmpty) {
          if (db.objectStoreNames.contains('banks')) {
            tx.objectStore('banks').put({ id: 'bank_hdfc', name: 'HDFC Bank', shortCode: 'HDFC', createdAt: daysIso(-300), updatedAt: daysIso(-1) });
            tx.objectStore('banks').put({ id: 'bank_icici', name: 'ICICI Bank', shortCode: 'ICICI', createdAt: daysIso(-300), updatedAt: daysIso(-1) });
            tx.objectStore('banks').put({ id: 'bank_axis', name: 'Axis Bank', shortCode: 'AXIS', createdAt: daysIso(-200), updatedAt: daysIso(-1) });
          }

          if (db.objectStoreNames.contains('bankAccounts')) {
            tx.objectStore('bankAccounts').put({
              id: 'ba_hdfc',
              bankId: 'bank_hdfc',
              name: 'HDFC Salary Account',
              displayName: 'HDFC Salary Account',
              bankName: 'HDFC Bank',
              institutionName: 'HDFC Bank',
              accountType: 'savings',
              last4: '4821',
              accountNumberMasked: '•••• 4821',
              balance: 62000,
              status: 'active',
              lastUpdated: daysIso(-1),
              createdAt: daysIso(-300),
              updatedAt: daysIso(-1),
            });
            tx.objectStore('bankAccounts').put({
              id: 'ba_icici',
              bankId: 'bank_icici',
              name: 'ICICI Wealth Savings',
              displayName: 'ICICI Wealth Savings',
              bankName: 'ICICI Bank',
              institutionName: 'ICICI Bank',
              accountType: 'savings',
              last4: '7294',
              accountNumberMasked: '•••• 7294',
              balance: 185000,
              status: 'active',
              lastUpdated: daysIso(-1),
              createdAt: daysIso(-300),
              updatedAt: daysIso(-1),
            });
          }

          if (db.objectStoreNames.contains('sips')) {
            // Combined with HDFC card dues (48,000 + 25,000 = 73,000 > 62,000) -> 11,000 shortfall!
            tx.objectStore('sips').put({
              id: 'sip_hdfc_1',
              name: 'Parag Parikh Flexi Cap',
              fundName: 'Parag Parikh Flexi Cap Direct Growth',
              amount: 25000,
              deductionDay: 10,
              frequency: 'monthly',
              bankAccountId: 'ba_hdfc',
              bankName: 'HDFC Salary Account',
              sipStatus: 'active',
              status: 'active',
              createdAt: daysIso(-200),
              updatedAt: daysIso(-1),
            });
          }

          if (db.objectStoreNames.contains('creditLimitGroups')) {
            tx.objectStore('creditLimitGroups').put({
              id: 'pool_icici',
              name: 'ICICI Merged Limit Pool',
              issuer: 'ICICI Bank',
              bankName: 'ICICI Bank',
              totalLimit: 400000,
              sharedLimit: 400000,
              cardIds: ['cc_amazon', 'cc_sapphiro'],
              status: 'active',
              createdAt: daysIso(-240),
              updatedAt: daysIso(-1),
            });
          }

          const todayDay = now.getDate();
          const nearDueDay = ((todayDay + 2) % 28) + 1;
          const pastDueDay = ((todayDay + 22) % 28) + 1;

          if (db.objectStoreNames.contains('creditCards')) {
            tx.objectStore('creditCards').put({
              id: 'cc_regalia',
              name: 'HDFC Bank Regalia Gold',
              displayName: 'Regalia Gold',
              cardName: 'Regalia Gold',
              cardNickname: 'Primary Travel',
              issuer: 'HDFC Bank',
              bankName: 'HDFC Bank',
              cardVariant: 'hdfc_regalia_gold',
              lastFourDigits: '4192',
              maskedCardNumber: '•••• •••• •••• 4192',
              cardNetwork: 'visa',
              cardholderName: 'A. VERMA',
              expiryDisplay: '08/29',
              creditLimit: 350000,
              outstanding: 48000,
              outstandingBalance: 48000,
              minAmountDue: 2400,
              minimumDue: 2400,
              paymentBankAccountId: 'ba_hdfc',
              paymentBankName: 'HDFC Salary Account',
              autoPay: true,
              isAutoPayEnabled: true,
              owner: 'SELF',
              managedBy: 'ME',
              includeInNetWorth: true,
              statementDay: Math.max(1, ((nearDueDay + 8) % 28) + 1),
              dueDateType: 'FIXED_DAY',
              dueDay: nearDueDay,
              notes: 'Airport lounge & travel rewards',
              status: 'active',
              createdAt: daysIso(-300),
              updatedAt: daysIso(-1),
            });

            tx.objectStore('creditCards').put({
              id: 'cc_amazon',
              name: 'ICICI Bank Amazon Pay',
              displayName: 'Amazon Pay ICICI',
              cardName: 'Amazon Pay ICICI',
              cardNickname: 'Online Shopping',
              issuer: 'ICICI Bank',
              bankName: 'ICICI Bank',
              cardVariant: 'amazon_pay_icici',
              lastFourDigits: '8821',
              maskedCardNumber: '•••• •••• •••• 8821',
              cardNetwork: 'visa',
              cardholderName: 'A. VERMA',
              expiryDisplay: '11/28',
              creditLimit: 400000,
              outstanding: 34500,
              outstandingBalance: 34500,
              minAmountDue: 1750,
              minimumDue: 1750,
              paymentBankAccountId: 'ba_icici',
              paymentBankName: 'ICICI Wealth Savings',
              autoPay: true,
              isAutoPayEnabled: true,
              owner: 'SELF',
              managedBy: 'ME',
              includeInNetWorth: true,
              statementDay: 12,
              dueDateType: 'DAYS_AFTER_STATEMENT',
              daysAfterStatement: 18,
              sharedLimitGroupId: 'pool_icici',
              creditLimitGroupId: 'pool_icici',
              sharedLimitGroupName: 'ICICI Merged Limit Pool',
              status: 'active',
              createdAt: daysIso(-240),
              updatedAt: daysIso(-1),
            });

            tx.objectStore('creditCards').put({
              id: 'cc_sapphiro',
              name: 'ICICI Bank Sapphiro',
              displayName: 'ICICI Sapphiro',
              cardName: 'ICICI Sapphiro',
              issuer: 'ICICI Bank',
              bankName: 'ICICI Bank',
              cardVariant: 'icici_sapphiro',
              lastFourDigits: '3304',
              maskedCardNumber: '•••• •••• •••• 3304',
              cardNetwork: 'mastercard',
              cardholderName: 'A. VERMA',
              expiryDisplay: '04/30',
              creditLimit: 400000,
              outstanding: 22000,
              outstandingBalance: 22000,
              paymentBankAccountId: 'ba_icici',
              paymentBankName: 'ICICI Wealth Savings',
              autoPay: false,
              isAutoPayEnabled: false,
              owner: 'SELF',
              managedBy: 'ME',
              includeInNetWorth: true,
              statementDay: 15,
              dueDateType: 'DAYS_AFTER_STATEMENT',
              daysAfterStatement: 18,
              sharedLimitGroupId: 'pool_icici',
              creditLimitGroupId: 'pool_icici',
              sharedLimitGroupName: 'ICICI Merged Limit Pool',
              status: 'active',
              createdAt: daysIso(-200),
              updatedAt: daysIso(-1),
            });

            tx.objectStore('creditCards').put({
              id: 'cc_swiggy',
              name: 'HDFC Bank Swiggy',
              displayName: 'Swiggy HDFC',
              cardName: 'Swiggy HDFC',
              issuer: 'HDFC Bank',
              bankName: 'HDFC Bank',
              cardVariant: 'hdfc_swiggy',
              lastFourDigits: '9910',
              maskedCardNumber: '•••• •••• •••• 9910',
              cardNetwork: 'mastercard',
              cardholderName: 'A. VERMA',
              expiryDisplay: '07/29',
              creditLimit: 50000,
              outstanding: 54200,
              outstandingBalance: 54200,
              minAmountDue: 4200,
              minimumDue: 4200,
              autoPay: false,
              isAutoPayEnabled: false,
              owner: 'SELF',
              managedBy: 'ME',
              includeInNetWorth: true,
              statementDay: Math.max(1, ((pastDueDay + 5) % 28) + 1),
              dueDateType: 'FIXED_DAY',
              dueDay: pastDueDay,
              status: 'active',
              createdAt: daysIso(-180),
              updatedAt: daysIso(-1),
            });

            tx.objectStore('creditCards').put({
              id: 'cc_refund',
              name: 'SBI Card Cashback',
              displayName: 'SBI Cashback',
              cardName: 'SBI Cashback',
              issuer: 'SBI Card',
              bankName: 'SBI Card',
              cardVariant: 'sbi_cashback',
              lastFourDigits: '6042',
              maskedCardNumber: '•••• •••• •••• 6042',
              cardNetwork: 'visa',
              cardholderName: "PARENT'S CARD",
              expiryDisplay: '09/28',
              creditLimit: 120000,
              outstanding: -3200,
              outstandingBalance: -3200,
              autoPay: false,
              isAutoPayEnabled: false,
              owner: 'PARENT',
              managedBy: 'PARENT',
              includeInNetWorth: false,
              status: 'active',
              createdAt: daysIso(-160),
              updatedAt: daysIso(-1),
            });

            tx.objectStore('creditCards').put({
              id: 'cc_archived',
              name: 'Axis Bank Magnus',
              displayName: 'Axis Magnus',
              cardName: 'Axis Magnus',
              issuer: 'Axis Bank',
              bankName: 'Axis Bank',
              cardVariant: 'axis_magnus',
              lastFourDigits: '1122',
              maskedCardNumber: '•••• •••• •••• 1122',
              cardNetwork: 'visa',
              creditLimit: 300000,
              outstanding: 0,
              outstandingBalance: 0,
              owner: 'SELF',
              managedBy: 'ME',
              includeInNetWorth: false,
              status: 'archived',
              createdAt: daysIso(-400),
              updatedAt: daysIso(-20),
            });
          }

          if (db.objectStoreNames.contains('creditCardPayments')) {
            tx.objectStore('creditCardPayments').put({
              id: 'ccp_1',
              cardId: 'cc_regalia',
              cardName: 'Regalia Gold',
              amount: 22500,
              previousOutstanding: 70500,
              newOutstanding: 48000,
              paymentDate: daysDate(-12),
              paymentMethod: 'bank_account',
              sourceAccountId: 'ba_hdfc',
              notes: 'Partial settlement via NEFT',
              createdAt: daysIso(-12),
            });
          }

          if (db.objectStoreNames.contains('balanceHistory')) {
            tx.objectStore('balanceHistory').put({
              id: 'bh_1',
              entityType: 'credit_card',
              entityId: 'cc_regalia',
              entityName: 'Regalia Gold',
              previousBalance: 70500,
              newBalance: 48000,
              changeAmount: -22500,
              notes: 'Payment / Bill Settlement',
              timestamp: daysIso(-12),
            });
          }

          if (db.objectStoreNames.contains('snapshots')) {
            const hist = [
              { d: -75, due: 112000 },
              { d: -50, due: 148000 },
              { d: -25, due: 129000 },
              { d: -5, due: 158700 },
            ];
            hist.forEach((pt, idx) => {
              tx.objectStore('snapshots').put({
                id: `snap_ui08_${idx}`,
                timestamp: daysIso(pt.d),
                date: daysDate(pt.d),
                dateString: daysDate(pt.d),
                snapshotType: 'monthly',
                totalAssets: 800000,
                totalLiabilities: pt.due,
                netWorth: 800000 - pt.due,
                totalCash: 25000,
                totalBankBalance: 247000,
                totalFixedDeposits: 200000,
                totalWalletBalance: 8000,
                totalInvestments: 320000,
                totalReceivables: 0,
                totalPayables: 0,
                totalCreditCardDue: pt.due,
                totalOverdraftLiabilities: 0,
                totalIPOBlocked: 0,
                createdAt: daysIso(pt.d),
              });
            });
          }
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

async function run() {
  const { server, url } = await startServer();
  const executablePath = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(executablePath) ? executablePath : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const report = {
    generatedAt: new Date().toISOString(),
    screenshots: [],
    overflowChecks: [],
    workflows: {},
    pageErrors: [],
    nativeDialogs: [],
  };

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await context.newPage();

    page.on('pageerror', (err) => report.pageErrors.push(String(err)));
    page.on('dialog', async (dialog) => {
      report.nativeDialogs.push({ type: dialog.type(), message: dialog.message() });
      await dialog.dismiss();
    });

    await page.goto(`${url}/#/credit`, { waitUntil: 'networkidle' });
    await seedSyntheticCreditData(page, false);
    await setAppearance(page, url, '/credit', { themeId: 'titanium_dark', creditMode: 'signature' });

    const snap = async (file, opts = {}) => {
      const target = path.join(OUT_DIR, file);
      await page.screenshot({ path: target, fullPage: Boolean(opts.fullPage) });
      report.screenshots.push(file);
    };

    // 1. Dark Hero & Signature Collection (390px)
    await snap('01_credit_hero_dark_390.png');
    await page.locator('#credit-cards-signature-view').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await snap('03_credit_signature_cards_dark_390.png');

    // 2. Payment Safety, Historical Utilization, Billing, Shared Pools
    await page.locator('#credit-payment-safety-section').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await snap('09_credit_payment_safety_dark_390.png');

    await page.locator('#credit-view-tab-billing').click();
    await page.waitForTimeout(350);
    await snap('07_credit_billing_cycles_dark_390.png');

    await page.locator('#credit-view-tab-shared_pools').click();
    await page.waitForTimeout(350);
    await snap('08_credit_shared_pools_dark_390.png');

    await page.locator('#credit-view-tab-command_center').click();
    await page.waitForTimeout(350);

    // 3. Modals: Detail, Add, Pay, Adjust, History, Pool, Archive Confirm, Delete Confirm
    await page.locator('#credit-card-item-cc_regalia button:has-text("Details")').click();
    await page.waitForTimeout(350);
    await snap('11_credit_detail_modal_dark_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    await page.locator('#btn-credit-add-card').click();
    await page.waitForTimeout(350);
    await snap('12_credit_add_modal_dark_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    await page.locator('#credit-card-item-cc_regalia button:has-text("Pay Bill")').click();
    await page.waitForTimeout(350);
    await snap('14_credit_pay_modal_dark_390.png');

    // Workflow: Execute real partial payment of ₹5,000 from HDFC Salary Account
    await page.locator('#input-card-payment-amount').fill('5000');
    await page.waitForTimeout(200);
    await page.locator('#record-card-payment-modal button[type="submit"]').click();
    await page.waitForTimeout(600);

    const afterPayCheck = await page.evaluate(async () => {
      return new Promise((resolve) => {
        const req = indexedDB.open('AfinityDB');
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['bankAccounts', 'creditCards', 'creditCardPayments'], 'readonly');
          const bReq = tx.objectStore('bankAccounts').get('ba_hdfc');
          const cReq = tx.objectStore('creditCards').get('cc_regalia');
          const pReq = tx.objectStore('creditCardPayments').getAll();
          tx.oncomplete = () => {
            db.close();
            resolve({
              bankBalance: bReq.result?.balance,
              cardOutstanding: cReq.result?.outstanding,
              paymentCount: pReq.result?.length,
            });
          };
        };
      });
    });
    report.workflows.partialPayment = {
      expectedBankBalance: 57000,
      expectedCardOutstanding: 43000,
      actual: afterPayCheck,
      netWorthNeutral: afterPayCheck.bankBalance === 57000 && afterPayCheck.cardOutstanding === 43000,
    };

    // Adjust Modal
    await page.locator('#credit-card-item-cc_regalia button:has-text("Adjust")').click();
    await page.waitForTimeout(300);
    await snap('15_credit_adjust_modal_dark_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // History Modal
    await page.locator('#credit-card-item-cc_regalia button[aria-label^="History"]').click();
    await page.waitForTimeout(300);
    await snap('16_credit_history_modal_dark_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // Pool Modal
    await page.locator('#btn-credit-shared-pools').click();
    await page.waitForTimeout(300);
    await snap('17_credit_pool_modal_dark_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // Archive Confirm Dialog Cancel & Confirm Workflow
    await page.locator('#credit-card-item-cc_sapphiro button[aria-label^="Archive"]').click();
    await page.waitForTimeout(300);
    await snap('18_credit_archive_confirm_modal_dark_390.png');
    await page.locator('#confirm-archive-card-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(200);
    report.workflows.archiveCancelPreserved = (await page.locator('#credit-card-item-cc_sapphiro').count()) === 1;

    // Delete Confirm Dialog
    await page.locator('#credit-card-item-cc_sapphiro button[aria-label^="Delete"]').click();
    await page.waitForTimeout(300);
    await snap('19_credit_delete_confirm_modal_dark_390.png');
    await page.locator('#confirm-delete-card-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(200);

    // Privacy Mode Screenshot
    await setAppearance(page, url, '/credit', { themeId: 'titanium_dark', creditMode: 'signature', privacyMode: true });
    await snap('20_credit_privacy_mode_dark_390.png');
    const heroTextPrivate = await page.locator('#credit-dashboard-hero').innerText();
    report.workflows.privacyModeMasked = !heroTextPrivate.includes('1,53,700') && !heroTextPrivate.includes('158,700');

    // Light Mode Hero & Edit Modal
    await setAppearance(page, url, '/credit', { themeId: 'pearl_light', creditMode: 'signature', privacyMode: false });
    await snap('02_credit_hero_light_390.png');
    await page.locator('#credit-card-item-cc_regalia button[aria-label^="Edit"]').click();
    await page.waitForTimeout(350);
    await snap('13_credit_edit_modal_light_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Home Dashboard Credit Card Summary (light mode contrast check)
    await setAppearance(page, url, '/', { themeId: 'pearl_light', privacyMode: false });
    const homeCreditHeading = page.locator('text=Credit Cards & Dues').first();
    if (await homeCreditHeading.count()) {
      await homeCreditHeading.scrollIntoViewIfNeeded();
      await page.waitForTimeout(350);
      await snap('24_home_credit_summary_light_390.png');
    }

    // All 9 Themes at 390px
    for (const themeId of THEMES) {
      await setAppearance(page, url, '/credit', { themeId, creditMode: 'signature', privacyMode: false });
      await snap(`theme_${themeId}_390.png`);
    }

    // Desktop 1280px modes & persistence check
    await page.setViewportSize({ width: 1280, height: 800 });
    await setAppearance(page, url, '/credit', { themeId: 'titanium_dark', creditMode: 'ledger', privacyMode: false });
    await page.waitForTimeout(400);
    await page.locator('#credit-cards-ledger-view').scrollIntoViewIfNeeded();
    await snap('04_credit_ledger_mode_dark_1280.png');

    await page.locator('#credit-mode-terminal').click();
    await page.waitForTimeout(350);
    const savedMode = await page.evaluate(() => localStorage.getItem('afinity_credit_display_mode'));
    report.workflows.displayModePersisted = savedMode === 'terminal';
    await page.locator('#credit-cards-terminal-view').scrollIntoViewIfNeeded();
    await snap('05_credit_terminal_mode_dark_1280.png');

    await page.locator('#credit-historical-utilization').scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await snap('10_credit_utilization_history_dark_1280.png');

    await setAppearance(page, url, '/credit', { themeId: 'pearl_light', creditMode: 'groups', privacyMode: false });
    await page.locator('#credit-cards-groups-view').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await snap('06_credit_groups_mode_light_1280.png');

    // Desktop 1440px hero
    await page.setViewportSize({ width: 1440, height: 900 });
    await setAppearance(page, url, '/credit', { themeId: 'titanium_dark', creditMode: 'signature', privacyMode: false });
    await snap('22_credit_desktop_dark_1440.png');
    await setAppearance(page, url, '/credit', { themeId: 'pearl_light', creditMode: 'signature', privacyMode: false });
    await snap('23_credit_desktop_light_1440.png');

    // Responsive Overflow Matrix (9 viewports × 2 modes = 18 checks)
    for (const mode of ['signature', 'ledger']) {
      await setAppearance(page, url, '/credit', { themeId: 'titanium_dark', creditMode: mode, privacyMode: false });
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.waitForTimeout(180);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        report.overflowChecks.push({
          mode,
          viewport: vp.name,
          width: vp.width,
          scrollWidth: overflow.scrollWidth,
          overflowPx: Math.max(0, overflow.scrollWidth - overflow.innerWidth),
        });
      }
    }

    // Empty State
    await page.setViewportSize({ width: 390, height: 844 });
    await seedSyntheticCreditData(page, true);
    await setAppearance(page, url, '/credit', { themeId: 'pearl_light', creditMode: 'signature', privacyMode: false });
    await snap('21_credit_empty_state_light_390.png');

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({
      screenshots: report.screenshots.length,
      maxOverflowPx: Math.max(...report.overflowChecks.map((c) => c.overflowPx)),
      pageErrors: report.pageErrors.length,
      nativeDialogs: report.nativeDialogs.length,
      workflows: report.workflows,
    }, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
