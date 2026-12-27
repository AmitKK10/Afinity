import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui04-evidence');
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

async function setAppearanceAndReload(page, opts) {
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
    if (appearanceOpts.displayMode) {
      localStorage.setItem('afinity_accounts_display_mode', appearanceOpts.displayMode);
    }
  }, opts);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(750);
}

async function seedSyntheticBankingData(page) {
  await page.evaluate(async () => {
    const now = new Date();
    const daysFromNow = (d) => new Date(now.getTime() + d * 86400000).toISOString().split('T')[0];
    const daysAgoIso = (d) => new Date(now.getTime() - d * 86400000).toISOString();

    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const storeNames = ['banks', 'bankAccounts', 'fixedDeposits', 'balanceHistory', 'transfers', 'snapshots'].filter((s) =>
          db.objectStoreNames.contains(s)
        );
        const tx = db.transaction(storeNames, 'readwrite');
        for (const s of storeNames) {
          tx.objectStore(s).clear();
        }

        if (db.objectStoreNames.contains('banks')) {
          const banks = [
            { id: 'bank_hdfc', name: 'HDFC Bank', shortName: 'HDFC', code: 'HDFC', isCustom: false, createdAt: daysAgoIso(365), updatedAt: daysAgoIso(1) },
            { id: 'bank_icici', name: 'ICICI Bank', shortName: 'ICICI', code: 'ICICI', isCustom: false, createdAt: daysAgoIso(300), updatedAt: daysAgoIso(2) },
            { id: 'bank_axis', name: 'Axis Bank', shortName: 'Axis', code: 'AXIS', isCustom: false, createdAt: daysAgoIso(250), updatedAt: daysAgoIso(1) },
          ];
          banks.forEach((b) => tx.objectStore('banks').put(b));
        }

        if (db.objectStoreNames.contains('bankAccounts')) {
          const accounts = [
            {
              id: 'acc_hdfc_sal',
              bankId: 'bank_hdfc',
              institutionName: 'HDFC Bank',
              bankName: 'HDFC Bank',
              name: 'Imperia Salary',
              displayName: 'HDFC Imperia Salary',
              accountType: 'salary',
              accountNumberMasked: '•••• 4821',
              last4: '4821',
              balance: 245800.5,
              isZeroBalance: true,
              hasDebitCard: true,
              status: 'active',
              branchName: 'MG Road, Bengaluru',
              ifscCode: 'HDFC0000053',
              notes: 'Primary salary credit & wealth sweeps',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(365),
              updatedAt: daysAgoIso(1),
            },
            {
              id: 'acc_hdfc_sav',
              bankId: 'bank_hdfc',
              institutionName: 'HDFC Bank',
              bankName: 'HDFC Bank',
              name: 'Emergency Reserve',
              displayName: 'HDFC Emergency Reserve',
              accountType: 'savings',
              accountNumberMasked: '•••• 9104',
              last4: '9104',
              balance: 185000,
              requiredAverageBalance: 25000,
              avgBalanceType: 'MAB',
              currentAverageBalance: 185000,
              status: 'active',
              notes: 'Liquid 6-month reserve fund',
              lastUpdated: daysAgoIso(3),
              createdAt: daysAgoIso(300),
              updatedAt: daysAgoIso(3),
            },
            {
              id: 'acc_icici_sav',
              bankId: 'bank_icici',
              institutionName: 'ICICI Bank',
              bankName: 'ICICI Bank',
              name: 'Wealth Savings',
              displayName: 'ICICI Wealth Savings',
              accountType: 'savings',
              accountNumberMasked: '•••• 3319',
              last4: '3319',
              balance: 18400,
              requiredAverageBalance: 25000,
              avgBalanceType: 'QAB',
              currentAverageBalance: 19200,
              status: 'active',
              notes: 'Below QAB threshold — top up scheduled',
              lastUpdated: daysAgoIso(2),
              createdAt: daysAgoIso(280),
              updatedAt: daysAgoIso(2),
            },
            {
              id: 'acc_axis_od',
              bankId: 'bank_axis',
              institutionName: 'Axis Bank',
              bankName: 'Axis Bank',
              name: 'Secured Overdraft Line',
              displayName: 'Axis Overdraft Facility',
              accountType: 'overdraft',
              accountNumberMasked: '•••• 7752',
              last4: '7752',
              balance: -18500,
              status: 'active',
              notes: 'Short-term working liquidity utilisation',
              lastUpdated: daysAgoIso(1),
              createdAt: daysAgoIso(200),
              updatedAt: daysAgoIso(1),
            },
          ];
          accounts.forEach((a) => tx.objectStore('bankAccounts').put(a));
        }

        if (db.objectStoreNames.contains('fixedDeposits')) {
          const fds = [
            {
              id: 'fd_hdfc_1',
              bankId: 'bank_hdfc',
              linkedBankAccountId: 'acc_hdfc_sal',
              institutionName: 'HDFC Bank',
              bankName: 'HDFC Bank',
              name: '18M Core Reserve FD',
              displayName: 'HDFC 18M Core Reserve FD',
              principal: 300000,
              balance: 300000,
              estimatedCurrentValue: 317400,
              interestRate: 7.4,
              interestType: 'compound_quarterly',
              compoundingFrequency: 'quarterly',
              startDate: daysFromNow(-270),
              maturityDate: daysFromNow(275),
              autoRenew: true,
              status: 'active',
              notes: 'Auto-renew principal only',
              createdAt: daysAgoIso(270),
              updatedAt: daysAgoIso(1),
            },
            {
              id: 'fd_icici_2',
              bankId: 'bank_icici',
              linkedBankAccountId: 'acc_icici_sav',
              institutionName: 'ICICI Bank',
              bankName: 'ICICI Bank',
              name: 'Short-Term Maturity FD',
              displayName: 'ICICI Short-Term FD',
              principal: 150000,
              balance: 150000,
              estimatedCurrentValue: 159800,
              interestRate: 7.1,
              interestType: 'compound_quarterly',
              compoundingFrequency: 'quarterly',
              startDate: daysFromNow(-345),
              maturityDate: daysFromNow(20),
              autoRenew: false,
              status: 'active',
              notes: 'Near maturity — evaluate renewal',
              createdAt: daysAgoIso(345),
              updatedAt: daysAgoIso(1),
            },
          ];
          fds.forEach((f) => tx.objectStore('fixedDeposits').put(f));
        }

        if (db.objectStoreNames.contains('balanceHistory')) {
          const hist = [
            { id: 'bh_1', entityType: 'bank', entityId: 'acc_hdfc_sal', entityName: 'HDFC Imperia Salary', previousBalance: 195800.5, newBalance: 245800.5, timestamp: daysAgoIso(1), notes: 'Monthly salary credit' },
            { id: 'bh_2', entityType: 'bank', entityId: 'acc_hdfc_sav', entityName: 'HDFC Emergency Reserve', previousBalance: 160000, newBalance: 185000, timestamp: daysAgoIso(4), notes: 'Reserve sweep' },
            { id: 'bh_3', entityType: 'bank', entityId: 'acc_axis_od', entityName: 'Axis Overdraft Facility', previousBalance: -12000, newBalance: -18500, timestamp: daysAgoIso(6), notes: 'Short-term draw' },
            { id: 'bh_4', entityType: 'bank', entityId: 'acc_icici_sav', entityName: 'ICICI Wealth Savings', previousBalance: 28400, newBalance: 18400, timestamp: daysAgoIso(9), notes: 'Brokerage transfer' },
          ];
          hist.forEach((h) => tx.objectStore('balanceHistory').put(h));
        }

        if (db.objectStoreNames.contains('transfers')) {
          const trfs = [
            { id: 'trf_1', date: daysAgoIso(4), timestamp: daysAgoIso(4), type: 'bank_to_bank', sourceId: 'acc_hdfc_sal', sourceName: 'HDFC Imperia Salary', destinationId: 'acc_hdfc_sav', destinationName: 'HDFC Emergency Reserve', amount: 25000, status: 'completed', notes: 'Monthly emergency sweep' },
          ];
          trfs.forEach((t) => tx.objectStore('transfers').put(t));
        }

        if (db.objectStoreNames.contains('snapshots')) {
          const snaps = [
            { id: 'snap_1', date: daysFromNow(-60), dateString: 'Oct 2026', label: 'Month Close', netWorth: 812400, totalAssets: 836900, totalLiabilities: 24500 },
            { id: 'snap_2', date: daysFromNow(-30), dateString: 'Nov 2026', label: 'Month Close', netWorth: 858200, totalAssets: 874700, totalLiabilities: 16500 },
            { id: 'snap_3', date: daysFromNow(-1), dateString: 'Dec 2026', label: 'Latest Audit', netWorth: 907900, totalAssets: 926400, totalLiabilities: 18500 },
          ];
          snaps.forEach((s) => tx.objectStore('snapshots').put(s));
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
  // ---- A. Fresh Empty-State Capture ----
  const emptyCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await emptyCtx.addInitScript(() => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
  });
  const emptyPage = await emptyCtx.newPage();
  emptyPage.on('pageerror', (err) => report.pageErrors.push(`empty:${String(err)}`));
  await emptyPage.goto(`${url}/#/accounts?tab=banks`, { waitUntil: 'networkidle' });
  await emptyPage.waitForTimeout(800);
  // Ensure empty state if app auto-seeded default accounts: clear banks/FDs inside isolated context
  await emptyPage.evaluate(async () => {
    await new Promise((resolve) => {
      const req = indexedDB.open('AfinityDB');
      req.onsuccess = () => {
        const db = req.result;
        const names = ['bankAccounts', 'fixedDeposits', 'balanceHistory', 'snapshots'].filter((n) => db.objectStoreNames.contains(n));
        const tx = db.transaction(names, 'readwrite');
        names.forEach((n) => tx.objectStore(n).clear());
        tx.oncomplete = () => { db.close(); resolve(true); };
        tx.onerror = () => { db.close(); resolve(false); };
      };
      req.onerror = () => resolve(false);
    });
  });
  await emptyPage.reload({ waitUntil: 'networkidle' });
  await emptyPage.waitForTimeout(750);
  await emptyPage.screenshot({ path: path.join(OUT_DIR, 'accounts_empty_state_390.png'), fullPage: true });
  report.screenshots.push('accounts_empty_state_390.png');
  await emptyCtx.close();

  // ---- B. Populated Synthetic Banking Context ----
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
      if (!text.includes('favicon') && !text.includes('WebSocket')) {
        report.consoleErrors.push(text);
      }
    }
  });
  page.on('pageerror', (err) => {
    report.pageErrors.push(String(err));
  });

  await page.goto(`${url}/#/accounts?tab=banks`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  await seedSyntheticBankingData(page);
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', displayMode: 'groups', effectIntensity: 'premium' });

  // Loaded fonts & text sanity checks
  report.fontsLoaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)));
  });
  const bodyText = await page.evaluate(() => document.body.innerText);
  report.textChecks = {
    hasDoubleRupee: bodyText.includes('₹₹'),
    hasNaN: /\bNaN\b/.test(bodyText),
    hasUndefined: /\bundefined\b/.test(bodyText),
    hasHDFC: /HDFC/i.test(bodyText),
    hasOverdraft: /Overdraft/i.test(bodyText),
    hasFixedDeposit: /Fixed Deposit|FD/i.test(bodyText),
  };

  // 1. Full page Dark 390 + Desktop 1440 Dark
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_full_390_dark.png'), fullPage: true });
  report.screenshots.push('accounts_full_390_dark.png');

  // Scroll to History section
  const historyEl = page.locator('#bank-history-section');
  if ((await historyEl.count()) > 0) {
    await historyEl.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'section_history_390.png'), fullPage: false });
    report.screenshots.push('section_history_390.png');
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);

  // 2. All 4 Display Modes (390px) + Ledger 1280px
  for (const mode of ['groups', 'cards', 'ledger', 'compact']) {
    await page.locator(`#btn-display-mode-${mode}`).click();
    await page.waitForTimeout(350);
    const filename = `mode_${mode}_390.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: true });
    report.screenshots.push(filename);
    const persisted = await page.evaluate(() => localStorage.getItem('afinity_accounts_display_mode'));
    report.workflows[`displayMode_${mode}`] = persisted === mode;
  }

  // Ledger desktop 1280
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.locator('#btn-display-mode-ledger').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, 'mode_ledger_1280.png'), fullPage: false });
  report.screenshots.push('mode_ledger_1280.png');

  // Back to 390 groups for filter/modal captures
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#btn-display-mode-groups').click();
  await page.waitForTimeout(250);

  // 3. Overdraft & Fixed Deposits filtered views
  await page.locator('#btn-bank-filter-overdraft').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'bank_overdraft_390.png'), fullPage: false });
  report.screenshots.push('bank_overdraft_390.png');

  await page.locator('#btn-bank-filter-fd').click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'fixed_deposits_390.png'), fullPage: true });
  report.screenshots.push('fixed_deposits_390.png');

  await page.locator('#btn-bank-filter-all').click();
  await page.waitForTimeout(250);

  // 4. Privacy Mode ON
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', displayMode: 'groups', privacyMode: true });
  const privacyText = await page.evaluate(() => document.body.innerText);
  report.workflows.privacyMasksBalances = privacyText.includes('•••••') && !privacyText.includes('2,45,800');
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_privacy_mode_390.png'), fullPage: false });
  report.screenshots.push('accounts_privacy_mode_390.png');
  await setAppearanceAndReload(page, { themeId: 'titanium_dark', displayMode: 'groups', privacyMode: false });

  // 5. Key Modals
  // Add Account Modal
  await page.locator('#btn-add-account').click();
  await page.waitForTimeout(350);
  report.workflows.addAccountModalOpens = (await page.locator('#modal-add-bank-account').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_add_account_390.png'), fullPage: false });
  report.screenshots.push('modal_add_account_390.png');
  // Test adding an account inside UI
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  if ((await page.locator('#modal-add-bank-account').count()) > 0) {
    await page.locator('#modal-add-bank-account button[aria-label*="Close"], #modal-add-bank-account button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(250);
  }

  // Add FD Modal
  await page.locator('#btn-add-fd').click();
  await page.waitForTimeout(350);
  report.workflows.addFDModalOpens = (await page.locator('#modal-add-fixed-deposit').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_add_fd_390.png'), fullPage: false });
  report.screenshots.push('modal_add_fd_390.png');
  if ((await page.locator('#modal-add-fixed-deposit').count()) > 0) {
    await page.locator('#modal-add-fixed-deposit button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(250);
  }

  // Transfer Modal
  await page.locator('#btn-bank-transfer').click();
  await page.waitForTimeout(350);
  report.workflows.transferModalOpens = (await page.locator('#modal-bank-transfer').count()) > 0;
  await page.screenshot({ path: path.join(OUT_DIR, 'modal_transfer_390.png'), fullPage: false });
  report.screenshots.push('modal_transfer_390.png');
  if ((await page.locator('#modal-bank-transfer').count()) > 0) {
    await page.locator('#modal-bank-transfer button:has(svg.lucide-x)').first().click();
    await page.waitForTimeout(250);
  }

  // Account Detail Modal (click first bank card header/title)
  const firstCard = page.locator('#bank-account-card-acc_hdfc_sal');
  if ((await firstCard.count()) > 0) {
    await firstCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    // Open via context menu or clicking card title
    const detailsBtn = firstCard.locator('button:has-text("Details")');
    if ((await detailsBtn.count()) > 0) {
      await detailsBtn.click();
    } else {
      await firstCard.locator('h4, button').first().click();
    }
    await page.waitForTimeout(350);
    if ((await page.locator('#modal-bank-account-detail').count()) > 0) {
      report.workflows.accountDetailModalOpens = true;
      await page.screenshot({ path: path.join(OUT_DIR, 'modal_account_detail_390.png'), fullPage: false });
      report.screenshots.push('modal_account_detail_390.png');

      // Open Update Balance from footer
      await page.locator('#btn-footer-update-balance').click();
      await page.waitForTimeout(350);
      if ((await page.locator('#modal-update-bank-balance').count()) > 0) {
        report.workflows.updateBalanceModalOpens = true;
        await page.screenshot({ path: path.join(OUT_DIR, 'modal_update_balance_390.png'), fullPage: false });
        report.screenshots.push('modal_update_balance_390.png');
        await page.locator('#modal-update-bank-balance button:has(svg.lucide-x)').first().click();
        await page.waitForTimeout(200);
      }
      if ((await page.locator('#btn-close-bank-detail').count()) > 0) {
        await page.locator('#btn-close-bank-detail').click();
        await page.waitForTimeout(200);
      }
    }
  }

  // FD Action Modal
  const fdWithdrawBtn = page.locator('#btn-withdraw-fd_hdfc_1');
  if ((await fdWithdrawBtn.count()) > 0) {
    await fdWithdrawBtn.scrollIntoViewIfNeeded();
    await fdWithdrawBtn.click();
    await page.waitForTimeout(350);
    report.workflows.fdActionModalOpens = (await page.locator('#modal-fd-action').count()) > 0;
    await page.screenshot({ path: path.join(OUT_DIR, 'modal_fd_action_390.png'), fullPage: false });
    report.screenshots.push('modal_fd_action_390.png');
    if ((await page.locator('#modal-fd-action button:has(svg.lucide-x)').count()) > 0) {
      await page.locator('#modal-fd-action button:has(svg.lucide-x)').first().click();
      await page.waitForTimeout(200);
    }
  }

  // 6. All 9 viewports overflow audit
  await page.evaluate(() => window.scrollTo(0, 0));
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(250);
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
    }));
    const overflow = dims.scrollWidth > dims.innerWidth;
    const filename = `${vp.name}_dark.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.viewports.push({ ...vp, ...dims, overflow, screenshot: filename });
    report.screenshots.push(filename);
  }

  // 7. All 9 themes at 390px
  await page.setViewportSize({ width: 390, height: 844 });
  for (const themeId of THEMES) {
    await setAppearanceAndReload(page, { themeId, displayMode: 'groups', effectIntensity: 'premium' });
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
    const filename = `theme_${themeId}_390.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.themes.push({ themeId, ...bgInfo, screenshot: filename });
    report.screenshots.push(filename);
  }

  // 8. Full-page Light 390 + Desktop 1440 Light & Dark
  await setAppearanceAndReload(page, { themeId: 'pearl_light', displayMode: 'groups', effectIntensity: 'premium' });
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_full_390_light.png'), fullPage: true });
  report.screenshots.push('accounts_full_390_light.png');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_desktop_1440_light.png'), fullPage: false });
  report.screenshots.push('accounts_desktop_1440_light.png');

  await setAppearanceAndReload(page, { themeId: 'titanium_dark', displayMode: 'groups', effectIntensity: 'premium' });
  await page.screenshot({ path: path.join(OUT_DIR, 'accounts_desktop_1440_dark.png'), fullPage: false });
  report.screenshots.push('accounts_desktop_1440_dark.png');

  // 9. Verify V3 Delete Confirmation modal triggers cleanly (NO native window.confirm!)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  const firstMenuBtn = page.locator('#bank-account-card-acc_hdfc_sal button[aria-label*="More"], #bank-account-card-acc_hdfc_sal button[title*="More"]').first();
  if ((await firstMenuBtn.count()) > 0) {
    await firstMenuBtn.click();
    await page.waitForTimeout(200);
    const delBtn = page.locator('#bank-account-card-acc_hdfc_sal button:has-text("Delete")').first();
    if ((await delBtn.count()) > 0) {
      await delBtn.click();
      await page.waitForTimeout(250);
      report.workflows.deleteConfirmModalOpens = (await page.locator('#modal-confirm-delete-banking').count()) > 0;
      await page.screenshot({ path: path.join(OUT_DIR, 'modal_delete_confirm_390.png'), fullPage: false });
      report.screenshots.push('modal_delete_confirm_390.png');
      await page.locator('#btn-cancel-delete-banking').click();
      await page.waitForTimeout(150);
    }
  }

  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    totalScreenshots: report.screenshots.length,
    overflowCount: report.viewports.filter((v) => v.overflow).length,
    viewports: report.viewports.map((v) => `${v.name}:${v.scrollWidth}/${v.innerWidth}${v.overflow ? ' OVERFLOW' : ' OK'}`),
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
