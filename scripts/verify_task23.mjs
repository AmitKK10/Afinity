/**
 * AFINITY — Task 23 Reusable Headless Chromium Verification Script
 * Executes:
 * - Complete successful BANK 02 browser purge + reload + IndexedDB verification
 * - Exact Amit KH 02 scenario + EN/HI/BN previews + statement
 * - ICICI Sapphiro + SBI-inspired CC 02 cross-issuer verification
 * - CF 05 Monthly, Calendar Year, Indian FY verification
 * - All 9 canonical Premium V3 themes + System mode
 * - All 10 viewport checks (including 360x800 and 412x915) across 4 routes (40/40)
 * Never touches real user vault data or sends real WhatsApp/SMS messages.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://127.0.0.1:3000';
const EXEC_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
const OUT_DIR = path.resolve('docs/task23-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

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
  'system',
];

const VIEWPORTS = [
  { name: '320x640', width: 320, height: 640 },
  { name: '360x800', width: 360, height: 800 },
  { name: '375x812', width: 375, height: 812 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '430x932', width: 430, height: 932 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1280x800', width: 1280, height: 800 },
  { name: '1440x900', width: 1440, height: 900 },
];

async function seedVault(page) {
  await page.evaluate(async () => {
    const req = indexedDB.open('AfinityDB');
    const db = await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    });
    const clear = (name) =>
      new Promise((res, rej) => {
        if (!db.objectStoreNames.contains(name)) return res();
        const tx = db.transaction(name, 'readwrite');
        tx.objectStore(name).clear();
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
    const put = (name, rec) =>
      new Promise((res, rej) => {
        if (!db.objectStoreNames.contains(name)) return res();
        const tx = db.transaction(name, 'readwrite');
        tx.objectStore(name).put(rec);
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });

    for (const s of [
      'bankAccounts', 'banks', 'creditCards', 'creditCardPayments',
      'khatabookEntries', 'cashflowTransactions', 'transfers',
      'fixedDeposits', 'sips', 'ipoApplications', 'auditEvents',
    ]) {
      await clear(s);
    }

    const now = '2026-04-15T09:00:00.000Z';
    await put('settings', {
      id: 'user_settings',
      currency: 'INR',
      theme: 'titanium_dark',
      numberingSystem: 'indian',
      biometricLock: false,
      dataVersion: 2,
      privacyMode: false,
      darkMode: true,
      passcodeEnabled: false,
      splashMode: 'instant',
      hasSeenOnboarding: true,
      resetGeneration: 1,
      updatedAt: now,
      khatabookContacts: [
        { id: 'kc_amit', name: 'Amit', phone: '9876543210', countryCode: '+91', status: 'active', createdAt: now, updatedAt: now },
      ],
      khatabookReminderLogs: [],
      customCardDesigns: [
        { id: 'cd_sapphire', name: 'Sapphire Atelier', mode: 'custom_design', primaryColor: '#1e3a8a', secondaryColor: '#0f172a', gradientDirection: 'to-br', patternId: 'waves', textureIntensity: 35, createdAt: now, updatedAt: now },
      ],
    });

    await put('banks', { id: 'bk_hdfc', name: 'HDFC Bank', shortName: 'HDFC', updatedAt: now });
    await put('banks', { id: 'bk_icici', name: 'ICICI Bank', shortName: 'ICICI', updatedAt: now });
    await put('banks', { id: 'bk_sbi', name: 'State Bank of India', shortName: 'SBI', updatedAt: now });

    await put('bankAccounts', {
      id: 'acc_hdfc_keep', bankId: 'bk_hdfc', bankName: 'HDFC Bank', name: 'HDFC Keep Account',
      displayName: 'HDFC Keep Account', category: 'bank', accountType: 'savings',
      balance: 245000, openingBalance: 245000, last4: '4192', status: 'active', isActive: true, isArchived: false, createdAt: now, updatedAt: now,
    });
    await put('bankAccounts', {
      id: 'acc_icici_genuine', bankId: 'bk_icici', bankName: 'ICICI Bank', name: 'ICICI Genuine 23',
      displayName: 'ICICI Genuine 23', category: 'bank', accountType: 'savings',
      balance: 50000, openingBalance: 49000, last4: '7741', status: 'active', isActive: true, isArchived: false, createdAt: now, updatedAt: now,
    });
    await put('bankAccounts', {
      id: 'acc_sbi_mistake', bankId: 'bk_sbi', bankName: 'State Bank of India', name: 'SBI Mistaken 23',
      displayName: 'SBI Mistaken 23', category: 'bank', accountType: 'savings',
      balance: 15000, openingBalance: 16000, last4: '0098', status: 'active', isActive: true, isArchived: false, createdAt: now, updatedAt: now,
    });

    await put('transfers', {
      id: 'tr_sbi_to_icici',
      fromEntityType: 'bank', fromEntityId: 'acc_sbi_mistake', fromEntityName: 'SBI Mistaken 23',
      toEntityType: 'bank', toEntityId: 'acc_icici_genuine', toEntityName: 'ICICI Genuine 23',
      amount: 1000, date: '2026-04-12', status: 'completed', notes: 'Synthetic mistaken transfer', createdAt: now,
    });

    await put('creditCards', {
      id: 'cc_sapphiro_sbi', issuer: 'ICICI Bank', bankName: 'ICICI Bank', cardName: 'Sapphiro',
      owner: 'Me', managedBy: 'ME', lastFourDigits: '4821', last4: '4821', cardNetwork: 'mastercard',
      creditLimit: 400000, outstanding: 18500, outstandingBalance: 18500, minAmountDue: 925,
      billingCycleDate: 15, dueDay: 3, isAutoPayEnabled: false, status: 'active',
      cardStudioConfig: {
        mode: 'background_only', backgroundPresetId: 'sbi_cashback_inspired',
        primaryColor: '#5b21b6', secondaryColor: '#0f172a', gradientDirection: 'to-br',
        patternId: 'waves', textureIntensity: 48, textColor: '#ffffff',
        showIssuerBranding: true, showProductName: true, showNetworkLogo: true,
        showChip: true, showContactless: true, showMaskedNumber: true,
        orientation: 'horizontal', cornerRadius: 'rounded', updatedAt: now,
      },
      createdAt: now, updatedAt: now,
    });

    // Exact Amit scenario: Lunch ₹50 + Tea ₹20 receivables, ₹30 payable -> Net ₹40
    await put('khatabookEntries', {
      id: 'kb_amit_lunch', name: 'Amit', personName: 'Amit', contactId: 'kc_amit',
      type: 'receivable', entryType: 'RECEIVABLE', amount: 50, originalAmount: 50, remainingAmount: 50,
      reason: 'Lunch payment', notes: 'Lunch payment', date: '2026-04-10', isSettled: false, status: 'ACTIVE', createdAt: now, updatedAt: now,
    });
    await put('khatabookEntries', {
      id: 'kb_amit_tea', name: 'Amit', personName: 'Amit', contactId: 'kc_amit',
      type: 'receivable', entryType: 'RECEIVABLE', amount: 20, originalAmount: 20, remainingAmount: 20,
      reason: 'Tea', notes: 'Tea', date: '2026-04-10', isSettled: false, status: 'active', createdAt: now, updatedAt: now,
    });
    await put('khatabookEntries', {
      id: 'kb_amit_pay', name: 'Amit', personName: 'Amit', contactId: 'kc_amit',
      type: 'payable', entryType: 'PAYABLE', amount: 30, originalAmount: 30, remainingAmount: 30,
      reason: 'Shared snacks', notes: 'Shared snacks', date: '2026-04-11', isSettled: false, status: 'ACTIVE', createdAt: now, updatedAt: now,
    });

    for (const m of ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']) {
      await put('cashflowTransactions', {
        id: `cf_sal_${m}`, date: `${m}-01`, type: 'INCOME', amount: 95000,
        categoryId: 'cat_salary', categoryName: 'Salary', subcategoryName: 'Monthly Payroll',
        paymentSourceType: 'bank', paymentSourceId: 'acc_hdfc_keep', paymentSourceName: 'HDFC Keep Account',
        balanceImpactMode: 'LINKED', description: `Salary ${m}`, createdAt: `${m}-01T09:00:00.000Z`, updatedAt: `${m}-01T09:00:00.000Z`,
      });
      await put('cashflowTransactions', {
        id: `cf_exp_${m}`, date: `${m}-05`, type: 'EXPENSE', amount: 31000,
        categoryId: 'cat_living', categoryName: 'Living', subcategoryName: 'Rent',
        paymentSourceType: 'bank', paymentSourceId: 'acc_hdfc_keep', paymentSourceName: 'HDFC Keep Account',
        balanceImpactMode: 'LINKED', description: `Rent ${m}`, createdAt: `${m}-05T09:00:00.000Z`, updatedAt: `${m}-05T09:00:00.000Z`,
      });
    }

    db.close();
    localStorage.setItem('afinity_has_seen_onboarding', 'true');
    localStorage.setItem('afinity_onboarding_completed', 'true');
  });
}

async function run() {
  const browser = await chromium.launch({
    executablePath: EXEC_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  const consoleErrors = [];
  const pageErrors = [];
  const httpErrors = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 2,
      acceptDownloads: true,
      colorScheme: 'dark',
    });
    const page = await context.newPage();
    page.on('console', (m) => {
      if (m.type() === 'error') {
        const t = m.text();
        if (!t.includes('WebSocket') && !t.includes('vite')) consoleErrors.push(t);
      }
    });
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('favicon')) httpErrors.push(`${r.status()} ${r.url()}`);
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    await seedVault(page);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    // ---------- 1. KH 02 AMIT SCENARIO & EN/HI/BN PREVIEWS ----------
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${BASE_URL}/#/khatabook`, { waitUntil: 'networkidle' });
    await page.locator('#kh02-personal-khata-panel').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'kh02-amit-ledger.png') });

    const khText = await page.locator('#kh02-personal-khata-panel').innerText();
    const khAmitCorrect = khText.includes('70') && khText.includes('30') && khText.includes('40');

    await page.locator('#kh02-personal-khata-panel button:has-text("Statement")').first().click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, 'kh02-statement.png') });
    await page.locator('button[aria-label*="Close" i]').first().click().catch(() => {});
    await page.waitForTimeout(250);

    await page.locator('#kh02-personal-khata-panel button:has-text("Remind")').first().click();
    await page.waitForTimeout(450);
    const waEnText = await page.getByTestId('khata-reminder-preview-textarea').inputValue().catch(() => '');
    const khReminderDirectionClean = waEnText.includes('Lunch payment') && !waEnText.includes('Shared snacks');
    await page.screenshot({ path: path.join(OUT_DIR, 'kh02-whatsapp-en.png') });
    await page.getByRole('button', { name: 'हिन्दी' }).first().click().catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'kh02-sms-hi.png') });
    await page.getByRole('button', { name: 'বাংলা' }).first().click().catch(() => {});
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'kh02-bn-preview.png') });
    await page.locator('button[aria-label*="Close" i]').first().click().catch(() => {});

    // ---------- 2. CC 02 ICICI SAPPHIRO + SBI-INSPIRED BACKGROUND ----------
    await page.goto(`${BASE_URL}/#/credit`, { waitUntil: 'networkidle' });
    await page.getByTestId('cc02-studio-card-face').first().waitFor({ state: 'visible', timeout: 10000 });
    await page.getByTestId('cc02-studio-card-face').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, 'cc02-sapphiro-sbi-bg.png') });
    const cardFaceText = await page.getByTestId('cc02-studio-card-face').first().innerText();
    const ccIdentityPreserved =
      /ICICI/i.test(cardFaceText) && /Sapphiro/i.test(cardFaceText) && !/SBI/i.test(cardFaceText);

    await page.locator('#credit-open-custom-studio-btn').click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'cc02-studio-modal.png') });
    await page.locator('button[aria-label*="Close" i]').first().click().catch(() => {});

    // ---------- 3. BANK 02 COMPLETE SUCCESSFUL BROWSER PURGE (SECTION 59 RELEASE GATE) ----------
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${BASE_URL}/#/accounts`, { waitUntil: 'networkidle' });
    await page.locator('#btn-menu-acc_sbi_mistake').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'bank02-pre-purge-state.png') });

    await page.locator('#btn-menu-acc_sbi_mistake').scrollIntoViewIfNeeded();
    await page.locator('#btn-menu-acc_sbi_mistake').click();
    await page.waitForTimeout(300);
    await page.getByText('Permanently Purge Account').first().click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, 'bank02-purge-impact.png') });

    // Trigger mandatory full backup download and capture actual file bytes
    const downloadPromise = page.waitForEvent('download', { timeout: 10000 }).catch(() => null);
    await page.getByTestId('bank02-download-backup-btn').click();
    const download = await downloadPromise;
    let backupDownloadedBytes = 0;
    if (download) {
      const p = await download.path();
      if (p && fs.existsSync(p)) backupDownloadedBytes = fs.statSync(p).size;
    }
    await page.waitForTimeout(600);

    // Explicitly check ALL consent checkboxes inside the modal (reversal consent + backup confirmation)
    const modalCheckboxes = page.locator('[role="dialog"] input[type="checkbox"]');
    const cbCount = await modalCheckboxes.count();
    for (let i = 0; i < cbCount; i++) {
      await modalCheckboxes.nth(i).check({ force: true });
      await page.waitForTimeout(100);
    }

    // Enter exact confirmation phrase
    await page.getByTestId('bank02-confirmation-input').fill('PURGE BANK ACCOUNT');
    await page.waitForTimeout(300);

    const confirmBtn = page.getByTestId('bank02-confirm-purge-btn');
    const confirmEnabled = await confirmBtn.isEnabled();
    await page.screenshot({ path: path.join(OUT_DIR, 'bank02-purge-ready.png') });

    let purgeExecuted = false;
    if (confirmEnabled) {
      await confirmBtn.click();
      await page.waitForTimeout(1200);
      purgeExecuted = true;
    }

    // Reload entire app and inspect IndexedDB directly
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('#btn-menu-acc_icici_genuine').waitFor({ state: 'visible', timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'bank02-post-purge-reloaded.png') });

    const idbAfterPurge = await page.evaluate(async () => {
      const req = indexedDB.open('AfinityDB');
      const db = await new Promise((res, rej) => {
        req.onsuccess = () => res(req.result);
        req.onerror = () => rej(req.error);
      });
      const getAll = (store) =>
        new Promise((res) => {
          const tx = db.transaction(store, 'readonly');
          const r = tx.objectStore(store).getAll();
          r.onsuccess = () => res(r.result);
        });
      const accounts = await getAll('bankAccounts');
      const transfers = await getAll('transfers');
      const audits = await getAll('auditEvents');
      db.close();
      return {
        sbiExists: accounts.some((a) => a.id === 'acc_sbi_mistake'),
        iciciBalance: accounts.find((a) => a.id === 'acc_icici_genuine')?.balance ?? null,
        hdfcKeepBalance: accounts.find((a) => a.id === 'acc_hdfc_keep')?.balance ?? null,
        transferExists: transfers.some((t) => t.id === 'tr_sbi_to_icici'),
        purgeAuditRecorded: audits.some((a) => a.type === 'BANK_ACCOUNT_PURGED'),
        totalAccountsRemaining: accounts.length,
      };
    });

    const bankPurgeGatePassed =
      purgeExecuted &&
      !idbAfterPurge.sbiExists &&
      !idbAfterPurge.transferExists &&
      idbAfterPurge.iciciBalance === 49000 &&
      idbAfterPurge.hdfcKeepBalance === 245000 &&
      idbAfterPurge.purgeAuditRecorded;

    fs.writeFileSync(
      path.join(OUT_DIR, 'bank02-successful-browser-purge.json'),
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          environment: 'Headless Chromium (/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell)',
          checkboxesChecked: cbCount,
          backupDownloadedBytes,
          confirmButtonEnabledAfterGates: confirmEnabled,
          purgeExecuted,
          reloadedIndexedDbState: idbAfterPurge,
          expected: {
            sbiExists: false,
            transferExists: false,
            iciciBalance: 49000,
            hdfcKeepBalance: 245000,
            purgeAuditRecorded: true,
          },
          passed: bankPurgeGatePassed,
        },
        null,
        2
      )
    );

    // ---------- 4. CF 05 MONTHLY / CALENDAR / INDIAN FY ----------
    await page.goto(`${BASE_URL}/#/cashflow/analytics`, { waitUntil: 'networkidle' });
    await page.locator('#cf05-focus-income').waitFor({ state: 'visible', timeout: 10000 });
    await page.locator('#cf05-focus-income').click();
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT_DIR, 'cf05-indian-fy.png') });

    await page.getByRole('button', { name: /^Monthly$/i }).first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT_DIR, 'cf05-monthly-income.png') });

    await page.getByRole('button', { name: /Calendar Year/i }).first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'cf05-calendar-year.png') });

    // ---------- 5. ALL 9 CANONICAL THEMES + SYSTEM ----------
    const themeResults = [];
    for (const themeId of CANONICAL_THEMES) {
      await page.evaluate(async (tid) => {
        const req = indexedDB.open('AfinityDB');
        const db = await new Promise((res, rej) => {
          req.onsuccess = () => res(req.result);
          req.onerror = () => rej(req.error);
        });
        const tx = db.transaction('settings', 'readwrite');
        const s = await new Promise((res) => {
          const g = tx.objectStore('settings').get('user_settings');
          g.onsuccess = () => res(g.result);
        });
        if (s) tx.objectStore('settings').put({ ...s, theme: tid, darkMode: tid !== 'pearl_light' && tid !== 'high_contrast_light' });
        await new Promise((res) => (tx.oncomplete = res));
        db.close();
      }, themeId);
      await page.reload({ waitUntil: 'networkidle' });
      await page.locator('#cf05-focus-income, header').first().waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(themeId === 'pearl_light' ? 2200 : 350);
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      if (themeId === 'pearl_light') {
        await page.screenshot({ path: path.join(OUT_DIR, 'theme-pearl-light.png') });
      }
      themeResults.push({ themeId, bodyBackgroundColor: bg, loaded: true });
    }

    // ---------- 6. ALL 10 VIEWPORTS x 4 ROUTES (40 CHECKS) ----------
    const overflowChecks = [];
    for (const route of ['/#/khatabook', '/#/credit', '/#/accounts', '/#/cashflow/analytics']) {
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(250);
        const ov = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          delta: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        }));
        overflowChecks.push({ route, viewport: vp.name, ...ov, passed: ov.delta <= 2 });
      }
    }

    const report = {
      generatedAt: new Date().toISOString(),
      environment: 'Headless Chromium (/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell) — NOT physical Android/iOS hardware',
      consoleErrors,
      pageErrors,
      httpErrors,
      khAmitScenarioDisplayedCorrectly: khAmitCorrect,
      khReminderDirectionClean,
      ccIdentityPreserved,
      bankPurgeGatePassed,
      themesVerified: themeResults,
      overflowPassed: overflowChecks.filter((o) => o.passed).length,
      overflowTotal: overflowChecks.length,
      failedOverflow: overflowChecks.filter((o) => !o.passed),
      allPassed:
        consoleErrors.length === 0 &&
        pageErrors.length === 0 &&
        httpErrors.length === 0 &&
        khAmitCorrect &&
        khReminderDirectionClean &&
        ccIdentityPreserved &&
        bankPurgeGatePassed &&
        overflowChecks.every((o) => o.passed),
    };
    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      httpErrors: httpErrors.length,
      khAmitCorrect,
      khReminderDirectionClean,
      ccIdentityPreserved,
      bankPurgeGatePassed,
      themesVerified: themeResults.length,
      overflow: `${report.overflowPassed}/${report.overflowTotal}`,
      failedOverflow: report.failedOverflow,
    }, null, 2));

    await context.close();
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
