import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui10-evidence');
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
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

async function setAppearance(page, themeId, privacyMode = false) {
  await page.evaluate(
    ({ tid, priv }) => {
      localStorage.setItem('afinity_onboarding_completed', 'true');
      localStorage.setItem('afinity_privacy_mode', priv ? 'true' : 'false');
      localStorage.setItem(
        'afinity_appearance',
        JSON.stringify({
          themeId: tid,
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
      localStorage.setItem('afinity_theme', tid === 'pearl_light' ? 'light' : tid);
    },
    { tid: themeId, priv: privacyMode }
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
}

async function seedSyntheticVault(page) {
  await page.evaluate(async () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const today = `${y}-${m}-${d}`;
    const iso = now.toISOString();

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const stores = [
          'bankAccounts',
          'cashHoldings',
          'wallets',
          'creditCards',
          'investmentHoldings',
          'sips',
          'financialGoals',
          'cashflowTransactions',
        ].filter((n) => db.objectStoreNames.contains(n));
        const tx = db.transaction(stores, 'readwrite');
        tx.onerror = () => reject(tx.error);
        tx.oncomplete = () => resolve();

        if (stores.includes('bankAccounts')) {
          const s = tx.objectStore('bankAccounts');
          s.put({
            id: 'ui10-bank-1',
            name: 'HDFC Imperia Savings',
            displayName: 'HDFC Imperia',
            bankName: 'HDFC Bank',
            accountType: 'savings',
            last4: '4821',
            balance: 125000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
          s.put({
            id: 'ui10-bank-2',
            name: 'ICICI Wealth Account',
            displayName: 'ICICI Wealth',
            bankName: 'ICICI Bank',
            accountType: 'savings',
            last4: '9012',
            balance: 64000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('cashHoldings')) {
          tx.objectStore('cashHoldings').put({
            id: 'ui10-cash-1',
            name: 'Home Cash Vault',
            displayName: 'Home Cash Vault',
            location: 'Safe',
            balance: 15000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('wallets')) {
          tx.objectStore('wallets').put({
            id: 'ui10-wallet-1',
            name: 'Amazon Pay Balance',
            displayName: 'Amazon Pay',
            provider: 'Amazon Pay',
            balance: 4500,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('creditCards')) {
          tx.objectStore('creditCards').put({
            id: 'ui10-card-1',
            issuer: 'HDFC Bank',
            bankName: 'HDFC Bank',
            cardName: 'Infinia Metal',
            displayName: 'Infinia Metal',
            owner: 'ME',
            lastFourDigits: '7842',
            creditLimit: 500000,
            outstanding: 28450,
            outstandingBalance: 28450,
            minAmountDue: 1450,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('investmentHoldings')) {
          tx.objectStore('investmentHoldings').put({
            id: 'ui10-inv-1',
            name: 'Parag Parikh Flexi Cap',
            assetType: 'MUTUAL_FUND',
            investedAmount: 200000,
            currentValue: 245000,
            includeInNetWorth: true,
            status: 'ACTIVE',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('sips')) {
          tx.objectStore('sips').put({
            id: 'ui10-sip-1',
            fundName: 'Parag Parikh Flexi Cap',
            holdingId: 'ui10-inv-1',
            amount: 10000,
            deductionDay: 5,
            bankAccountId: 'ui10-bank-1',
            bankName: 'HDFC Imperia',
            platform: 'Coin',
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('financialGoals')) {
          tx.objectStore('financialGoals').put({
            id: 'ui10-goal-1',
            name: 'Emergency Reserve',
            targetAmount: 500000,
            currentAmount: 180000,
            status: 'ACTIVE',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('cashflowTransactions')) {
          const s = tx.objectStore('cashflowTransactions');
          s.put({
            id: 'ui10-tx-linked',
            type: 'EXPENSE',
            categoryId: 'cat_shopping',
            categoryName: 'Shopping',
            subcategoryId: 'sub_electronics',
            subcategoryName: 'Electronics',
            amount: 4200,
            totalAmount: 4200,
            date: today,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui10-bank-1',
            paymentSourceName: 'HDFC Imperia',
            merchant: 'Croma Retail',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            createdAt: iso,
            updatedAt: iso,
          });
          s.put({
            id: 'ui10-tx-tracking',
            type: 'EXPENSE',
            categoryId: 'cat_food',
            categoryName: 'Food',
            subcategoryId: 'sub_dining',
            subcategoryName: 'Dining',
            amount: 850,
            date: today,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui10-bank-1',
            paymentSourceName: 'HDFC Imperia',
            merchant: 'Blue Tokai Roasters',
            notes: 'Imported coffee record',
            balanceImpactMode: 'TRACKING_ONLY',
            source: 'MONEY_MANAGER',
            createdAt: iso,
            updatedAt: iso,
          });
        }
      };
    });
  });
}

async function readBankBalance(page, id) {
  return await page.evaluate(async (bankId) => {
    return await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('bankAccounts', 'readonly');
        const g = tx.objectStore('bankAccounts').get(bankId);
        g.onsuccess = () => resolve(g.result ? Number(g.result.balance) : null);
        g.onerror = () => reject(g.error);
      };
    });
  }, id);
}

async function openCashflow(page, baseUrl) {
  await page.goto(`${baseUrl}/#/cashflow`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
}

async function main() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({
    headless: true,
    executablePath: '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
  });

  const pageErrors = [];
  const nativeDialogs = [];
  let maxOverflowPx = 0;

  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('dialog', async (d) => {
      nativeDialogs.push(d.message());
      await d.dismiss();
    });

    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await seedSyntheticVault(page);
    await setAppearance(page, 'obsidian_emerald', false);
    await openCashflow(page, url);

    const bankBefore = await readBankBalance(page, 'ui10-bank-1');

    // 1. Open Expense Studio (Dark Theme)
    await page.locator('button:has-text("Add Expense"), button:has-text("Expense")').first().click();
    await page.waitForSelector('#cashflow-add-expense-modal');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '01_expense_studio_dark.png') });

    // 2. Open Calculator helper & evaluate 250 + 120 + 80 = 450
    await page.click('#expense-calculator-toggle');
    await page.fill('#studio-calculator-expression', '250 + 120 + 80');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, '02_expense_studio_calc_open.png') });
    await page.click('#studio-calculator-apply');
    await page.waitForTimeout(150);

    // 3. Switch to Linked Accounting & open Smart Split
    await page.click('#expense-mode-linked');
    await page.click('#split-expense-toggle');
    await page.waitForTimeout(200);
    await page.fill('#split-person-input-0', 'Rohan');
    await page.locator('#cashflow-add-expense-modal .overflow-y-auto').first().evaluate((el) => (el.scrollTop = el.scrollHeight));
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, '06_expense_split_and_impact.png') });
    // Toggle split off so we save a clean ₹450 expense
    await page.click('#split-expense-toggle');

    // 4. Category nested picker
    await page.locator('#cashflow-add-expense-modal .overflow-y-auto').first().evaluate((el) => (el.scrollTop = 0));
    await page.click('#expense-category-trigger');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '04_expense_category_picker.png') });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // 5. Account nested picker & select HDFC Imperia (ui10-bank-1)
    await page.click('#expense-payment-source-select');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '05_expense_account_picker.png') });
    await page.locator('[role="dialog"][aria-label^="Select "] button:has-text("HDFC Imperia")').first().click();
    await page.waitForTimeout(200);

    // 6. Unsaved change discard banner
    await page.click('#cashflow-add-expense-modal button[aria-label="Close dialog"]');
    await page.waitForSelector('#studio-discard-confirm-banner');
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, '07_expense_unsaved_confirm.png') });
    await page.click('#studio-discard-confirm-banner button:has-text("Keep Editing")');
    await page.waitForTimeout(150);

    // 7. Submit real Linked Accounting ₹450 expense & verify IndexedDB delta
    await page.click('#save-expense-btn');
    await page.waitForSelector('#studio-success-state', { timeout: 6000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '08_expense_success_receipt.png') });
    const bankAfterExpense = await readBankBalance(page, 'ui10-bank-1');
    await page.click('#studio-done-btn');
    await page.waitForTimeout(300);

    // 8. Income Studio (Dark Theme)
    await page.locator('button:has-text("Add Income"), button:has-text("Income")').first().click();
    await page.waitForSelector('#cashflow-add-income-modal');
    await page.fill('#income-amount-input', '25000');
    await page.click('#allocate-to-goal-toggle');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '09_income_studio_dark.png') });
    await page.click('#cashflow-add-income-modal button[aria-label="Close dialog"]');
    if (await page.locator('#studio-confirm-discard-btn').count()) {
      await page.click('#studio-confirm-discard-btn');
    }
    await page.waitForTimeout(250);

    // 9. Transfer Studio (Dark Theme) + real ₹1000 transfer check (HDFC Imperia -> ICICI Wealth)
    await page.locator('button:has-text("Transfer")').first().click();
    await page.waitForSelector('#cashflow-transfer-modal');
    await page.fill('#transfer-amount-input', '1000');
    await page.click('#transfer-mode-linked');
    await page.click('#transfer-source-select');
    await page.waitForTimeout(200);
    await page.locator('[role="dialog"][aria-label^="Select "] button:has-text("HDFC Imperia")').first().click();
    await page.waitForTimeout(200);
    const destText = await page.locator('#transfer-dest-select').innerText().catch(() => '');
    if (destText.includes('HDFC Imperia')) {
      await page.click('#transfer-dest-select');
      await page.waitForTimeout(200);
      await page.locator('[role="dialog"][aria-label^="Select "] button:has-text("ICICI Wealth")').first().click();
      await page.waitForTimeout(200);
    }
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, '10_transfer_studio_dark.png') });
    await page.click('#confirm-transfer-btn');
    await page.waitForSelector('#studio-success-state', { timeout: 6000 });
    const bankAfterTransfer = await readBankBalance(page, 'ui10-bank-1');
    await page.click('#studio-done-btn');
    await page.waitForTimeout(250);

    // 10. Card Payment Studio (from Cashflow Hero)
    await page.click('#cashflow-pay-card-btn');
    await page.waitForSelector('#record-card-payment-modal', { timeout: 6000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '11_card_payment_studio.png') });
    await page.click('#record-card-payment-modal button[aria-label="Close dialog"]');
    await page.waitForTimeout(200);

    // 11. Investment Studio (from Cashflow Hero)
    await page.click('#cashflow-record-investment-btn');
    await page.waitForSelector('#record-investment-contribution-modal', { timeout: 6000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '12_investment_studio.png') });
    await page.click('#close-record-investment-modal-btn');
    await page.waitForTimeout(200);

    // 12. Return to Cashflow: Tracking-Only Edit Studio & Refund Studio
    await openCashflow(page, url);
    await page.locator('text=Blue Tokai Roasters').first().click();
    await page.waitForSelector('#inspector-edit-tracking-btn', { timeout: 5000 });
    await page.click('#inspector-edit-tracking-btn');
    await page.waitForSelector('#edit-tracking-only-modal');
    await page.fill('#edit-tracking-amount-input', '920');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '14_tracking_edit_studio.png') });
    await page.click('#save-tracking-edit-btn');
    await page.waitForSelector('#studio-success-state', { timeout: 5000 });
    const bankAfterTrackingEdit = await readBankBalance(page, 'ui10-bank-1');
    await page.click('#studio-done-btn');
    await page.waitForTimeout(250);

    // Refund Studio (Linked Expense)
    await page.locator('text=Croma Retail').first().click();
    await page.waitForSelector('button:has-text("Record Refund")', { timeout: 5000 });
    await page.click('button:has-text("Record Refund")');
    await page.waitForSelector('#cashflow-refund-expense-modal');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '13_refund_studio.png') });
    await page.click('#cashflow-refund-expense-modal button[aria-label="Close dialog"]');
    await page.waitForTimeout(200);

    // 13. Light Theme (`pearl_light`) Expense Studio
    await setAppearance(page, 'pearl_light', false);
    await openCashflow(page, url);
    await page.locator('button:has-text("Add Expense"), button:has-text("Expense")').first().click();
    await page.waitForSelector('#cashflow-add-expense-modal');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '03_expense_studio_light.png') });
    await page.click('#cashflow-add-expense-modal button[aria-label="Close dialog"]');
    await page.waitForTimeout(200);

    // 14. Privacy Mode Expense Studio
    await setAppearance(page, 'obsidian_emerald', true);
    await openCashflow(page, url);
    await page.locator('button:has-text("Add Expense"), button:has-text("Expense")').first().click();
    await page.waitForSelector('#cashflow-add-expense-modal');
    await page.fill('#expense-amount-input', '600');
    await page.click('#expense-mode-linked');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '15_privacy_mode_expense.png') });
    await page.click('#cashflow-add-expense-modal button[aria-label="Close dialog"]');
    if (await page.locator('#studio-confirm-discard-btn').count()) {
      await page.click('#studio-confirm-discard-btn');
    }

    // 15. Responsive overflow sweep across 9 viewports (320-1440px)
    await setAppearance(page, 'obsidian_emerald', false);
    await openCashflow(page, url);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      await page.locator('button:has-text("Add Expense"), button:has-text("Expense")').first().click();
      await page.waitForSelector('#cashflow-add-expense-modal');
      await page.waitForTimeout(180);
      const overflow = await page.evaluate(() => {
        return Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
      });
      if (overflow > maxOverflowPx) maxOverflowPx = overflow;
      if (vp.width === 390) {
        await page.screenshot({ path: path.join(OUT_DIR, '16_mobile_390_expense.png') });
      }
      await page.click('#cashflow-add-expense-modal button[aria-label="Close dialog"]');
      await page.waitForTimeout(150);
    }

    const report = {
      bankBefore,
      bankAfterExpense,
      expenseDelta: bankBefore !== null && bankAfterExpense !== null ? bankAfterExpense - bankBefore : null,
      bankAfterTransfer,
      transferSourceDelta:
        bankAfterExpense !== null && bankAfterTransfer !== null ? bankAfterTransfer - bankAfterExpense : null,
      bankAfterTrackingEdit,
      trackingEditDelta:
        bankAfterTransfer !== null && bankAfterTrackingEdit !== null ? bankAfterTrackingEdit - bankAfterTransfer : null,
      maxOverflowPx,
      pageErrors,
      nativeDialogs,
      screenshots: fs.readdirSync(OUT_DIR).filter((f) => f.endsWith('.png')).sort(),
    };
    console.log(JSON.stringify(report, null, 2));

    if (pageErrors.length > 0) process.exitCode = 1;
    if (nativeDialogs.length > 0) process.exitCode = 1;
    if (maxOverflowPx > 0) process.exitCode = 1;
    if (report.expenseDelta !== -450) process.exitCode = 1;
    if (report.transferSourceDelta !== -1000) process.exitCode = 1;
    if (report.trackingEditDelta !== 0) process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
