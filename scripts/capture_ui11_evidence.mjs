import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui11-evidence');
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

const CANONICAL_THEMES = [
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
      localStorage.setItem('afinity_theme', tid === 'pearl_light' || tid === 'high_contrast_light' ? 'light' : tid);
    },
    { tid: themeId, priv: privacyMode }
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
}

function localDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function seedSyntheticVault(page) {
  const today = localDateOffset(0);
  const past10 = localDateOffset(-10);
  const past5 = localDateOffset(-5);
  const future7 = localDateOffset(7);
  const past20 = localDateOffset(-20);

  await page.evaluate(async ({ today, past10, past5, future7, past20 }) => {
    const iso = new Date().toISOString();
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const stores = [
          'bankAccounts',
          'cashHoldings',
          'wallets',
          'khatabookEntries',
          'balanceHistory',
          'cashflowTransactions',
        ].filter((n) => db.objectStoreNames.contains(n));
        const tx = db.transaction(stores, 'readwrite');
        tx.onerror = () => reject(tx.error);
        tx.oncomplete = () => resolve();

        if (stores.includes('bankAccounts')) {
          tx.objectStore('bankAccounts').put({
            id: 'ui11-bank-1',
            name: 'HDFC Imperia Savings',
            displayName: 'HDFC Imperia',
            bankName: 'HDFC Bank',
            institutionName: 'HDFC Bank',
            accountType: 'savings',
            last4: '4821',
            balance: 150000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('cashHoldings')) {
          tx.objectStore('cashHoldings').put({
            id: 'ui11-cash-1',
            name: 'Home Cash Vault',
            displayName: 'Home Cash Vault',
            location: 'Safe',
            balance: 18000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('wallets')) {
          tx.objectStore('wallets').put({
            id: 'ui11-wallet-1',
            name: 'Paytm Wallet',
            displayName: 'Paytm Wallet',
            providerName: 'Paytm',
            balance: 5000,
            includeInNetWorth: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('khatabookEntries')) {
          const kb = tx.objectStore('khatabookEntries');
          kb.put({
            id: 'ui11-kb-rohan-rec',
            name: 'Rohan Kulkarni',
            displayName: 'Rohan Kulkarni',
            personName: 'Rohan Kulkarni',
            entryType: 'RECEIVABLE',
            type: 'receivable',
            originalAmount: 6000,
            paidAmount: 2000,
            remainingAmount: 4000,
            amount: 4000,
            date: past10,
            dueDate: future7,
            notes: 'Alibaug villa booking split',
            isSmartSplit: true,
            includeInNetWorth: true,
            status: 'PARTIALLY_PAID',
            isSettled: false,
            createdAt: iso,
            updatedAt: iso,
          });
          kb.put({
            id: 'ui11-kb-rohan-pay',
            name: 'Rohan Kulkarni',
            displayName: 'Rohan Kulkarni',
            personName: 'Rohan Kulkarni',
            entryType: 'PAYABLE',
            type: 'payable',
            originalAmount: 1500,
            paidAmount: 0,
            remainingAmount: 1500,
            amount: 1500,
            date: past5,
            dueDate: future7,
            notes: 'Concert tickets paid by Rohan',
            isSmartSplit: false,
            includeInNetWorth: true,
            status: 'OPEN',
            isSettled: false,
            createdAt: iso,
            updatedAt: iso,
          });
          kb.put({
            id: 'ui11-kb-ananya-overdue',
            name: 'Ananya Iyer',
            displayName: 'Ananya Iyer',
            personName: 'Ananya Iyer',
            entryType: 'RECEIVABLE',
            type: 'receivable',
            originalAmount: 3500,
            paidAmount: 0,
            remainingAmount: 3500,
            amount: 3500,
            date: past20,
            dueDate: past5,
            notes: 'Weekend dinner advance',
            isSmartSplit: true,
            includeInNetWorth: true,
            status: 'OPEN',
            isSettled: false,
            createdAt: iso,
            updatedAt: iso,
          });
          kb.put({
            id: 'ui11-kb-vikram-settled',
            name: 'Vikram Rao',
            displayName: 'Vikram Rao',
            personName: 'Vikram Rao',
            entryType: 'RECEIVABLE',
            type: 'receivable',
            originalAmount: 1200,
            paidAmount: 1200,
            remainingAmount: 0,
            amount: 0,
            date: past20,
            notes: 'Airport cab share',
            isSmartSplit: false,
            includeInNetWorth: true,
            status: 'PAID',
            isSettled: true,
            createdAt: iso,
            updatedAt: iso,
          });
          kb.put({
            id: 'ui11-kb-kabir-pay',
            name: 'Kabir Deshmukh',
            displayName: 'Kabir Deshmukh',
            personName: 'Kabir Deshmukh',
            entryType: 'PAYABLE',
            type: 'payable',
            originalAmount: 4000,
            paidAmount: 0,
            remainingAmount: 4000,
            amount: 4000,
            date: today,
            dueDate: future7,
            notes: 'Shared office equipment',
            isSmartSplit: false,
            includeInNetWorth: true,
            status: 'OPEN',
            isSettled: false,
            createdAt: iso,
            updatedAt: iso,
          });
        }
        if (stores.includes('balanceHistory')) {
          tx.objectStore('balanceHistory').put({
            id: 'ui11-bh-1',
            entityType: 'khatabook',
            entityId: 'ui11-kb-rohan-rec',
            entityName: 'Rohan Kulkarni',
            previousBalance: 6000,
            newBalance: 4000,
            changeAmount: -2000,
            notes: 'Partial UPI settlement',
            timestamp: iso,
          });
        }
      };
    });
  }, { today, past10, past5, future7, past20 });
}

async function readDbSnapshot(page) {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(['bankAccounts', 'khatabookEntries', 'cashflowTransactions'], 'readonly');
        const out = {};
        let pending = 3;
        const done = (k, val) => {
          out[k] = val;
          pending -= 1;
          if (pending === 0) resolve(out);
        };
        tx.objectStore('bankAccounts').getAll().onsuccess = (e) => done('bankAccounts', e.target.result);
        tx.objectStore('khatabookEntries').getAll().onsuccess = (e) => done('khatabookEntries', e.target.result);
        tx.objectStore('cashflowTransactions').getAll().onsuccess = (e) => done('cashflowTransactions', e.target.result);
      };
    });
  });
}

function calcNetLiquid(snap) {
  const bank = (snap.bankAccounts || []).reduce((s, b) => s + (b.balance || 0), 0);
  const rec = (snap.khatabookEntries || [])
    .filter((k) => (k.status || '').toUpperCase() !== 'ARCHIVED' && (k.entryType || k.type || '').toUpperCase() === 'RECEIVABLE')
    .reduce((s, k) => s + (k.remainingAmount || 0), 0);
  const pay = (snap.khatabookEntries || [])
    .filter((k) => (k.status || '').toUpperCase() !== 'ARCHIVED' && (k.entryType || k.type || '').toUpperCase() === 'PAYABLE')
    .reduce((s, k) => s + (k.remainingAmount || 0), 0);
  return { bank, rec, pay, net: bank + rec - pay };
}

async function main() {
  const { server, url } = await startServer();
  const executablePath = fs.existsSync('/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell')
    ? '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell'
    : undefined;

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const report = {
    pageErrors: [],
    nativeDialogs: [],
    assertions: {},
    viewports: [],
    themes: [],
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('mfapi')) {
        console.error('CONSOLE_ERR:', msg.text());
      }
    });
    page.on('pageerror', (err) => {
      console.error('PAGEERROR:', err.stack || err.message);
      report.pageErrors.push(String(err));
    });
    page.on('dialog', async (dlg) => {
      report.nativeDialogs.push(`${dlg.type()}: ${dlg.message()}`);
      await dlg.dismiss();
    });

    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await seedSyntheticVault(page);
    await setAppearance(page, 'titanium_dark', false);

    // 1. Open Khatabook Personal Relationship Ledger
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    const hasKc = await page.isVisible('#khatabook-command-center');
    if (!hasKc) {
      const txt = await page.evaluate(() => document.body.innerText);
      console.error('MISSING #khatabook-command-center. BODY:', txt.slice(0, 1200));
    }
    await page.waitForSelector('#khatabook-command-center', { timeout: 15000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, '01-khatabook-dossiers-titanium.png'), fullPage: false });

    // 2. Display mode switching & reload persistence
    await page.click('#khatabook-mode-ledger');
    await page.waitForTimeout(300);
    const savedMode = await page.evaluate(() => localStorage.getItem('afinity_khatabook_display_mode'));
    await setAppearance(page, 'emerald_wealth', false);
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-command-center', { timeout: 10000 });
    await page.waitForTimeout(400);
    const persistedMode = await page.evaluate(() => localStorage.getItem('afinity_khatabook_display_mode'));
    report.assertions.displayModePersisted = savedMode === 'ledger' && persistedMode === 'ledger';
    await page.screenshot({ path: path.join(OUT_DIR, '02-khatabook-ledger-emerald.png'), fullPage: false });

    // Timeline mode (pearl_light)
    await setAppearance(page, 'pearl_light', false);
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-mode-timeline', { timeout: 10000 });
    await page.click('#khatabook-mode-timeline');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '03-khatabook-timeline-pearl.png'), fullPage: false });

    // Grouped mode (titanium_dark)
    await setAppearance(page, 'titanium_dark', false);
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-mode-grouped', { timeout: 10000 });
    await page.click('#khatabook-mode-grouped');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '04-khatabook-grouped-titanium.png'), fullPage: false });

    // Switch back to dossiers & open Rohan Kulkarni dossier (both directions)
    await page.click('#khatabook-mode-dossiers');
    await page.waitForTimeout(300);
    await page.locator('#khatabook-dossiers-view').getByText('Rohan Kulkarni').first().click();
    await page.waitForSelector('#khatabook-person-detail-modal', { timeout: 8000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '05-person-detail-modal.png'), fullPage: false });

    // Close dossier & open Add Entry modal screenshot
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.click('#khatabook-add-entry-btn');
    await page.waitForSelector('#add-khatabook-entry-modal', { timeout: 6000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '08-add-khatabook-modal.png'), fullPage: false });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    // Real DB Workflow A: Partial Receivable Settlement (₹1,500) + Over-settlement check
    const beforeRecSnap = await readDbSnapshot(page);
    const beforeRec = calcNetLiquid(beforeRecSnap);

    await page.click('#khatabook-mode-ledger');
    await page.waitForTimeout(300);
    await page.locator('[id="settle-khatabook-ui11-kb-rohan-rec"], [id^="settle-khatabook-"]').first().click();
    await page.waitForSelector('#khatabook-settlement-modal', { timeout: 6000 });
    await page.waitForTimeout(300);

    // Over-settlement rejection test
    await page.fill('#khatabook-settle-amount-input', '99999');
    await page.waitForTimeout(200);
    const overSettleDisabled = await page.isDisabled('#khatabook-confirm-settle-btn');
    report.assertions.overSettlementRejected = overSettleDisabled === true;

    // Valid partial settlement ₹1,500
    await page.fill('#khatabook-settle-amount-input', '1500');
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, '06-settlement-studio-modal.png'), fullPage: false });
    await page.click('#khatabook-confirm-settle-btn');
    await page.waitForSelector('#studio-success-state', { timeout: 8000 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '07-settlement-success-receipt.png'), fullPage: false });
    await page.click('#studio-done-btn');
    await page.waitForTimeout(400);

    const afterRecSnap = await readDbSnapshot(page);
    const afterRec = calcNetLiquid(afterRecSnap);
    report.assertions.receivablePartialSettlement = {
      bankDelta: afterRec.bank - beforeRec.bank,
      receivableDelta: afterRec.rec - beforeRec.rec,
      netWorthDelta: afterRec.net - beforeRec.net,
    };

    // Real DB Workflow B: Delete cancellation preserves record count
    const countBeforeCancel = afterRecSnap.khatabookEntries.length;
    await page.click('#khatabook-mode-grouped');
    await page.waitForTimeout(300);
    const delBtn = page.locator('[id^="delete-khatabook-"]').first();
    if (await delBtn.count()) {
      await delBtn.click();
      await page.waitForSelector('#khatabook-delete-confirm-modal', { timeout: 6000 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: path.join(OUT_DIR, '09-delete-confirm-modal.png'), fullPage: false });
      await page.click('#khatabook-cancel-delete-btn');
      await page.waitForTimeout(250);
    }
    const afterCancelSnap = await readDbSnapshot(page);
    report.assertions.deleteCancelPreserved = afterCancelSnap.khatabookEntries.length === countBeforeCancel;

    // Real DB Workflow C: Privacy Mode screenshot
    await setAppearance(page, 'titanium_dark', true);
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-command-center', { timeout: 10000 });
    await page.click('#khatabook-mode-dossiers');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '11-khatabook-privacy-mode.png'), fullPage: false });

    // Real DB Workflow D: Smart Split Studio inside AddExpenseModal (3-person equal split ₹1,000 exact paise rounding!)
    await setAppearance(page, 'titanium_dark', false);
    const beforeSplitSnap = await readDbSnapshot(page);
    const beforeSplit = calcNetLiquid(beforeSplitSnap);

    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    const addExpBtn = page.locator('#cashflow-add-expense-btn, button:has-text("Add Expense"), button:has-text("Expense")').first();
    await addExpBtn.click();
    await page.waitForSelector('#expense-amount-input', { timeout: 8000 });
    await page.fill('#expense-amount-input', '1000');
    await page.click('#split-expense-toggle');
    await page.click('#split-add-person-btn');
    await page.fill('#split-person-input-0', 'Rohan Kulkarni');
    await page.fill('#split-person-input-1', 'Meera Joshi');
    await page.click('#split-equally-btn');
    await page.waitForTimeout(300);

    // Verify exact-paise rounding disclosure appears for ₹1,000 ÷ 3
    const roundingVisible = await page.isVisible('#split-rounding-note');
    report.assertions.smartSplitRoundingNoteVisible = roundingVisible;
    await page.screenshot({ path: path.join(OUT_DIR, '10-smart-split-studio-modal.png'), fullPage: false });

    // Save split in Linked Accounting mode so bank + receivables update atomically
    const linkedBtn = page.locator('button:has-text("Linked Accounting")').first();
    if (await linkedBtn.count()) {
      await linkedBtn.click();
      await page.waitForTimeout(200);
    }
    const submitExpBtn = page.locator('button[type="submit"]:has-text("Save Split Expense")').first();
    await submitExpBtn.click();
    await page.waitForTimeout(700);
    const afterSplitSnap = await readDbSnapshot(page);
    const afterSplit = calcNetLiquid(afterSplitSnap);
    report.assertions.smartSplitEqual3Way = {
      bankDelta: afterSplit.bank - beforeSplit.bank,
      receivableDelta: Math.round((afterSplit.rec - beforeSplit.rec) * 100) / 100,
      netWorthDelta: Math.round((afterSplit.net - beforeSplit.net) * 100) / 100,
      newKhatabookCount: afterSplitSnap.khatabookEntries.length - beforeSplitSnap.khatabookEntries.length,
    };

    // Mobile 390×844 screenshots
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-command-center', { timeout: 10000 });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT_DIR, '12-khatabook-mobile-390.png'), fullPage: false });

    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.locator('#cashflow-add-expense-btn, button:has-text("Add Expense"), button:has-text("Expense")').first().click();
    await page.waitForSelector('#split-expense-toggle', { timeout: 8000 });
    await page.fill('#expense-amount-input', '2500');
    await page.click('#split-expense-toggle');
    await page.fill('#split-person-input-0', 'Ananya Iyer');
    await page.click('#split-equally-btn');
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, '13-smart-split-mobile-390.png'), fullPage: false });
    await page.keyboard.press('Escape');

    // 9-viewport overflow sweep on Khatabook
    await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#khatabook-command-center', { timeout: 10000 });
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(200);
      const overflowPx = await page.evaluate(
        () => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)
      );
      report.viewports.push({ ...vp, overflowPx });
    }
    report.maxOverflowPx = Math.max(...report.viewports.map((v) => v.overflowPx));

    // Verify all 9 canonical themes render cleanly
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const tid of CANONICAL_THEMES) {
      await setAppearance(page, tid, false);
      await page.goto(`${url}/#/khatabook`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#khatabook-command-center', { timeout: 10000 });
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      report.themes.push({ themeId: tid, bodyBg: bg });
    }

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
