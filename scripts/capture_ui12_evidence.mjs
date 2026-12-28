import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui12-evidence');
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

function localDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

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
  await page.waitForTimeout(550);
}

async function readDbSnapshot(page) {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const getAll = (storeName) =>
          new Promise((res) => {
            if (!db.objectStoreNames.contains(storeName)) return res([]);
            const tx = db.transaction(storeName, 'readonly');
            const r = tx.objectStore(storeName).getAll();
            r.onsuccess = () => res(r.result || []);
            r.onerror = () => res([]);
          });
        Promise.all([
          getAll('bankAccounts'),
          getAll('cashflowTransactions'),
          getAll('settings'),
        ]).then(([banks, txs, settingsList]) => {
          const settings = settingsList[0] || {};
          const bankTotal = banks.reduce((s, b) => s + Number(b.balance || 0), 0);
          resolve({
            bankTotal,
            bankCount: banks.length,
            txCount: txs.length,
            budgetCount: (settings.categoryBudgets || []).length,
            goalCount: (settings.financialGoals || []).length,
            budgets: settings.categoryBudgets || [],
            goals: settings.financialGoals || [],
            txs,
          });
        });
      };
    });
  });
}

async function seedSyntheticData(page) {
  const today = localDateOffset(0);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const day2 = `${today.slice(0, 7)}-02`;
  const day3 = `${today.slice(0, 7)}-03`;

  await page.evaluate(async ({ today, firstOfMonth, day2, day3 }) => {
    const iso = new Date().toISOString();
    await new Promise((resolve, reject) => {
      const req = indexedDB.open('AfinityDB');
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const storeNames = ['bankAccounts', 'cashflowTransactions', 'settings'].filter((s) =>
          db.objectStoreNames.contains(s)
        );
        const tx = db.transaction(storeNames, 'readwrite');

        if (db.objectStoreNames.contains('bankAccounts')) {
          tx.objectStore('bankAccounts').put({
            id: 'ui12-bank-1',
            name: 'HDFC Savings',
            institutionName: 'HDFC Bank',
            accountNumber: '****4421',
            balance: 100000,
            accountType: 'SAVINGS',
            isPrimary: true,
            status: 'active',
            createdAt: iso,
            updatedAt: iso,
          });
        }

        if (db.objectStoreNames.contains('cashflowTransactions')) {
          const cf = tx.objectStore('cashflowTransactions');
          cf.clear();
          // Ordinary Food expense (over budget: 6000 / 5000 = 120%)
          cf.put({
            id: 'ui12-tx-food-1',
            type: 'EXPENSE',
            categoryId: 'cat_exp_food',
            categoryName: 'Food & Dining',
            subcategoryId: 'sub_exp_food_restaurant',
            subcategoryName: 'Restaurant',
            amount: 4500,
            date: firstOfMonth,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Team dinner & dining',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            source: 'AFINITY_NATIVE',
            refundDetails: { totalRefunded: 500, remainingRefundable: 4000, refunds: [] },
            cashbackDetails: {
              enabled: true,
              amount: 100,
              destinationType: 'bank',
              destinationId: 'ui12-bank-1',
              destinationName: 'HDFC Savings',
            },
            createdAt: iso,
            updatedAt: iso,
          });
          // Second Food expense pushing net spend to 6000 (120%)
          cf.put({
            id: 'ui12-tx-food-2',
            type: 'EXPENSE',
            categoryId: 'cat_exp_food',
            categoryName: 'Food & Dining',
            subcategoryId: 'sub_exp_food_groceries',
            subcategoryName: 'Groceries',
            amount: 2100,
            date: day2,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Monthly pantry stock',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            source: 'AFINITY_NATIVE',
            createdAt: iso,
            updatedAt: iso,
          });
          // Transport expense (approaching limit: 2550 / 3000 = 85%)
          cf.put({
            id: 'ui12-tx-tr-1',
            type: 'EXPENSE',
            categoryId: 'cat_exp_transport',
            categoryName: 'Transport',
            subcategoryId: 'sub_exp_transport_fuel',
            subcategoryName: 'Fuel',
            amount: 2550,
            date: day3,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Fuel refill',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            source: 'AFINITY_NATIVE',
            createdAt: iso,
            updatedAt: iso,
          });
          // Smart Split expense (personal share 600, total 1800)
          cf.put({
            id: 'ui12-tx-shop-split',
            type: 'EXPENSE',
            categoryId: 'cat_exp_shopping',
            categoryName: 'Shopping',
            subcategoryId: 'sub_exp_shopping_electronics',
            subcategoryName: 'Electronics',
            amount: 600,
            date: today,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Shared cable kit',
            isSplit: true,
            splitDetails: { isSplit: true, totalAmount: 1800, myShare: 600, theirShare: 1200, participants: [] },
            balanceImpactMode: 'LINKED_ACCOUNTING',
            source: 'AFINITY_NATIVE',
            createdAt: iso,
            updatedAt: iso,
          });
          // Tracking-only income with goal metadata (must NOT credit goal!)
          cf.put({
            id: 'ui12-tx-inc-tracking',
            type: 'INCOME',
            categoryId: 'cat_inc_salary',
            categoryName: 'Salary',
            subcategoryId: 'sub_inc_salary_primary',
            subcategoryName: 'Primary Salary',
            amount: 20000,
            date: firstOfMonth,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Legacy MM salary record',
            balanceImpactMode: 'TRACKING_ONLY',
            source: 'MONEY_MANAGER',
            goalContributionDetails: {
              goalId: 'goal_emergency_fund',
              goalName: 'Emergency Fund',
              contributionAmount: 5000,
            },
            createdAt: iso,
            updatedAt: iso,
          });
          // Linked Accounting income ₹15,000 with ₹3,000 goal attribution
          cf.put({
            id: 'ui12-tx-inc-linked',
            type: 'INCOME',
            categoryId: 'cat_inc_salary',
            categoryName: 'Salary',
            subcategoryId: 'sub_inc_salary_primary',
            subcategoryName: 'Primary Salary',
            amount: 15000,
            date: day2,
            paymentSourceType: 'bank',
            paymentSourceId: 'ui12-bank-1',
            paymentSourceName: 'HDFC Savings',
            description: 'Consulting milestone payout',
            balanceImpactMode: 'LINKED_ACCOUNTING',
            source: 'AFINITY_NATIVE',
            goalContributionDetails: {
              goalId: 'goal_emergency_fund',
              goalName: 'Emergency Fund',
              contributionAmount: 3000,
            },
            createdAt: iso,
            updatedAt: iso,
          });
        }

        if (db.objectStoreNames.contains('settings')) {
          const sStore = tx.objectStore('settings');
          const gReq = sStore.getAll();
          gReq.onsuccess = () => {
            const base = (gReq.result && gReq.result[0]) || { id: 'default' };
            sStore.put({
              ...base,
              categoryBudgets: [
                {
                  id: 'bgt_food',
                  categoryId: 'cat_exp_food',
                  categoryName: 'Food & Dining',
                  period: 'MONTHLY',
                  limitAmount: 5000,
                  warningThresholdPercentage: 80,
                  subcategories: [
                    { subcategoryId: 'sub_exp_food_restaurant', subcategoryName: 'Restaurant', limitAmount: 2500 },
                    { subcategoryId: 'sub_exp_food_groceries', subcategoryName: 'Groceries', limitAmount: 2500 },
                  ],
                  status: 'ACTIVE',
                  notes: 'Monthly dining guardrail',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'bgt_transport',
                  categoryId: 'cat_exp_transport',
                  categoryName: 'Transport',
                  period: 'MONTHLY',
                  limitAmount: 3000,
                  warningThresholdPercentage: 80,
                  subcategories: [],
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'bgt_shopping',
                  categoryId: 'cat_exp_shopping',
                  categoryName: 'Shopping',
                  period: 'MONTHLY',
                  limitAmount: 4000,
                  warningThresholdPercentage: 80,
                  subcategories: [],
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'bgt_bills',
                  categoryId: 'cat_exp_bills',
                  categoryName: 'Bills & Utilities',
                  period: 'MONTHLY',
                  limitAmount: 8000,
                  warningThresholdPercentage: 80,
                  subcategories: [],
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
              ],
              financialGoals: [
                {
                  id: 'goal_emergency_fund',
                  name: 'Emergency Fund',
                  category: 'EMERGENCY',
                  targetAmount: 100000,
                  baselineAmount: 25000,
                  targetDate: '2027-06-30',
                  color: '#10b981',
                  icon: 'ShieldCheck',
                  notes: '6 months liquid survival reserve',
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'goal_travel_japan',
                  name: 'Kyoto Autumn Escape',
                  category: 'TRAVEL',
                  targetAmount: 80000,
                  baselineAmount: 64000,
                  targetDate: '2027-10-31',
                  color: '#3b82f6',
                  icon: 'Plane',
                  notes: 'Flights & ryokan stay',
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'goal_tech_done',
                  name: 'Workstation Display',
                  category: 'PURCHASE',
                  targetAmount: 40000,
                  baselineAmount: 45000,
                  targetDate: '2026-09-30',
                  color: '#8b5cf6',
                  icon: 'Laptop',
                  notes: 'Target exceeded — ready to purchase',
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
                {
                  id: 'goal_open_timeline',
                  name: 'Long-Term Reserve',
                  category: 'SAVINGS',
                  targetAmount: 250000,
                  baselineAmount: 0,
                  color: '#06b6d4',
                  icon: 'Target',
                  status: 'ACTIVE',
                  createdAt: iso,
                  updatedAt: iso,
                },
              ],
            });
          };
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
    });
  }, { today, firstOfMonth, day2, day3 });
}

async function measureOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    return Math.max(0, doc.scrollWidth - window.innerWidth);
  });
}

async function run() {
  const { server, url } = await startServer();
  const fallbackBin = '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
  const browser = await chromium.launch(
    fs.existsSync(fallbackBin) ? { executablePath: fallbackBin } : undefined
  );
  const report = {
    timestamp: new Date().toISOString(),
    pageErrors: [],
    nativeDialogs: [],
    workflows: {},
    viewports: [],
    themes: [],
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();

    page.on('pageerror', (err) => report.pageErrors.push(String(err)));
    page.on('dialog', async (d) => {
      report.nativeDialogs.push(`${d.type()}: ${d.message()}`);
      await d.dismiss();
    });

    await page.goto(`${url}/#/`, { waitUntil: 'networkidle' });
    await page.evaluate(() => localStorage.setItem('afinity_onboarding_completed', 'true'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await seedSyntheticData(page);
    await setAppearance(page, 'titanium_dark', false);

    // 1. Navigate to Cashflow & capture cards
    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);

    // Open Budget Intelligence Center
    await page.locator('#cashflow-view-all-budgets-btn').click();
    await page.waitForSelector('#budget-command-center-modal', { state: 'visible' });
    await page.waitForTimeout(400);

    const beforeBudgetCrud = await readDbSnapshot(page);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_intelligence_desktop.png') });

    // Switch across all 4 budget display modes & persist check
    await page.locator('#budget-mode-ledger').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_ledger_desktop.png') });

    await page.locator('#budget-mode-groups').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_groups_desktop.png') });

    await page.locator('#budget-mode-focus').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_focus_desktop.png') });

    const persistedBudgetMode = await page.evaluate(() =>
      localStorage.getItem('afinity_budget_display_mode')
    );

    // Return to intelligence mode & verify Budget Form + Editing Preview + Neutrality
    await page.locator('#budget-mode-intelligence').click();
    await page.waitForTimeout(200);
    await page.locator('#budget-create-new-btn').click();
    await page.waitForSelector('#category-budget-form-modal', { state: 'visible' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_form_desktop.png') });
    await page.locator('#category-budget-form-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(200);

    // Verify Cancel Delete keeps budget & balances unchanged
    await page.locator('#budget-dossier-cat_exp_bills button[title="Remove Budget Limit"]').click();
    await page.waitForSelector('#budget-delete-confirm-modal', { state: 'visible' });
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_delete_confirm.png') });
    await page.locator('#budget-delete-confirm-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(200);

    const afterCancelDeleteBudget = await readDbSnapshot(page);
    // Confirm Delete removes only planning limit; bank balances & txCount untouched
    await page.locator('#budget-dossier-cat_exp_bills button[title="Remove Budget Limit"]').click();
    await page.waitForSelector('#confirm-delete-budget-btn', { state: 'visible' });
    await page.locator('#confirm-delete-budget-btn').click();
    await page.waitForTimeout(350);
    const afterDeleteBudget = await readDbSnapshot(page);

    report.workflows.budget = {
      persistedBudgetMode,
      cancelDeletePreservedCount: afterCancelDeleteBudget.budgetCount === beforeBudgetCrud.budgetCount,
      deleteRemovedOnlyLimit: afterDeleteBudget.budgetCount === beforeBudgetCrud.budgetCount - 1,
      bankDeltaAfterDelete: afterDeleteBudget.bankTotal - beforeBudgetCrud.bankTotal,
      txDeltaAfterDelete: afterDeleteBudget.txCount - beforeBudgetCrud.txCount,
      heroText: await page.locator('#budget-hero-remaining').textContent(),
    };

    // Privacy Mode screenshot on Budget Intelligence Center
    await page.evaluate(() => localStorage.setItem('afinity_privacy_mode', 'true'));
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.locator('#cashflow-view-all-budgets-btn').click();
    await page.waitForSelector('#budget-command-center-modal', { state: 'visible' });
    await page.waitForTimeout(350);
    const privacyHero = await page.locator('#budget-hero-remaining').textContent();
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_privacy_desktop.png') });
    report.workflows.budgetPrivacyMasked = Boolean(privacyHero && privacyHero.includes('•'));
    await page.evaluate(() => localStorage.setItem('afinity_privacy_mode', 'false'));

    // Close modal & reload cleanly
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // 2. Open Financial Ambition Studio
    await page.locator('#cashflow-goals-hub-btn').click();
    await page.waitForSelector('#cashflow-financial-goals-hub-modal', { state: 'visible' });
    await page.waitForTimeout(400);

    const beforeGoalCrud = await readDbSnapshot(page);
    await page.screenshot({ path: path.join(OUT_DIR, 'goals_collection_desktop.png') });

    // Switch through all 4 Goal display modes
    await page.locator('#goal-mode-ledger').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'goals_ledger_desktop.png') });

    await page.locator('#goal-mode-timeline').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'goals_timeline_desktop.png') });

    await page.locator('#goal-mode-completed').click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'goals_completed_desktop.png') });

    const persistedGoalMode = await page.evaluate(() =>
      localStorage.getItem('afinity_goal_display_mode')
    );

    // Return to collection, check emergency fund text excludes tracking-only ₹5,000
    await page.locator('#goal-mode-collection').click();
    await page.waitForTimeout(200);
    await page.locator('#goal-dossier-goal_emergency_fund button:has-text("contribution")').click();
    await page.waitForTimeout(250);
    const emergencyCardText = await page.locator('#goal-dossier-goal_emergency_fund').textContent();

    // Verify Goal Form screenshot
    await page.locator('#goals-create-new-btn').click();
    await page.waitForSelector('#cashflow-goal-form-modal', { state: 'visible' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'goal_form_desktop.png') });
    await page.locator('#cashflow-goal-form-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(200);

    // Verify Cancel Delete + Confirm Delete preserves bank balances & income tx
    await page.locator('#goal-dossier-goal_open_timeline button[title="Delete Goal"]').click();
    await page.waitForSelector('#goal-delete-confirm-modal', { state: 'visible' });
    await page.screenshot({ path: path.join(OUT_DIR, 'goal_delete_confirm.png') });
    await page.locator('#goal-delete-confirm-modal button:has-text("Cancel")').click();
    await page.waitForTimeout(150);
    const afterGoalCancel = await readDbSnapshot(page);

    await page.locator('#goal-dossier-goal_open_timeline button[title="Delete Goal"]').click();
    await page.waitForSelector('#confirm-delete-goal-btn', { state: 'visible' });
    await page.locator('#confirm-delete-goal-btn').click();
    await page.waitForTimeout(350);
    const afterGoalDelete = await readDbSnapshot(page);

    report.workflows.goals = {
      persistedGoalMode,
      emergencyShows28kNot33k: Boolean(
        emergencyCardText && emergencyCardText.includes('28,000') && !emergencyCardText.includes('33,000')
      ),
      cancelDeletePreservedCount: afterGoalCancel.goalCount === beforeGoalCrud.goalCount,
      deleteRemovedOnlyGoal: afterGoalDelete.goalCount === beforeGoalCrud.goalCount - 1,
      bankDeltaAfterDelete: afterGoalDelete.bankTotal - beforeGoalCrud.bankTotal,
      txDeltaAfterDelete: afterGoalDelete.txCount - beforeGoalCrud.txCount,
    };

    // 3. Mobile 390px screenshots for both studios
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'goals_collection_mobile_390.png') });

    await page.locator('#cashflow-financial-goals-hub-modal button[aria-label="Close modal"]').click().catch(() => page.keyboard.press('Escape'));
    await page.waitForTimeout(250);
    await page.locator('#cashflow-view-all-budgets-btn').click();
    await page.waitForSelector('#budget-command-center-modal', { state: 'visible' });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'budget_intelligence_mobile_390.png') });

    // 4. 9-viewport overflow sweep on Budget Intelligence Center
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      const overflowPx = await measureOverflow(page);
      report.viewports.push({ ...vp, overflowPx });
    }

    // 5. All 9 canonical themes verification (capture pearl_light, emerald_wealth, luxury_gold samples)
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const tid of CANONICAL_THEMES) {
      await setAppearance(page, tid, false);
      await page.goto(`${url}/#/cashflow`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(350);
      await page.locator('#cashflow-view-all-budgets-btn').click();
      await page.waitForSelector('#budget-command-center-modal', { state: 'visible' });
      await page.waitForTimeout(250);
      const overflowPx = await measureOverflow(page);
      report.themes.push({ themeId: tid, overflowPx });
      if (tid === 'pearl_light' || tid === 'luxury_gold') {
        await page.screenshot({ path: path.join(OUT_DIR, `budget_theme_${tid}.png`) });
      }
      if (tid === 'pearl_light') {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        await page.locator('#cashflow-goals-hub-btn').click();
        await page.waitForSelector('#cashflow-financial-goals-hub-modal', { state: 'visible' });
        await page.waitForTimeout(250);
        await page.screenshot({ path: path.join(OUT_DIR, 'goals_theme_pearl_light.png') });
      }
    }

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log('UI 12 Evidence Captured:', JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
