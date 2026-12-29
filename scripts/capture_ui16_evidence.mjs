import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BASE_URL = 'http://127.0.0.1:3000';
const OUT_DIR = path.join(process.cwd(), 'docs', 'ui16-evidence');
const CHROMIUM_EXEC =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';

fs.mkdirSync(OUT_DIR, { recursive: true });

function getBundleSizes() {
  const assetsDir = path.join(process.cwd(), 'dist', 'assets');
  if (!fs.existsSync(assetsDir)) return {};
  const files = fs.readdirSync(assetsDir);
  const report = {};
  for (const f of files) {
    if (!/\.(js|css)$/.test(f)) continue;
    const raw = fs.readFileSync(path.join(assetsDir, f));
    const gz = zlib.gzipSync(raw).length;
    if (
      f.startsWith('index-') ||
      f.includes('AnalysisPage') ||
      f.includes('CashflowPage') ||
      f.includes('DataIntegrityPage') ||
      f.includes('FinancialHealthPage') ||
      f.includes('UpcomingPayments') ||
      f.endsWith('.css')
    ) {
      report[f] = {
        rawKB: Number((raw.length / 1024).toFixed(2)),
        gzKB: Number((gz / 1024).toFixed(2)),
      };
    }
  }
  return report;
}

async function applyTheme(page, themeId, privacyMode = false) {
  await page.evaluate(
    ({ tid, priv }) => {
      const appearance = {
        version: 1,
        themeId: tid,
        accentPreset: 'theme_default',
        customAccentHex: null,
        fontFamily: 'outfit_jakarta',
        fontScale: 'standard',
        density: 'comfortable',
        cardStyle: 'elevated',
        cardRadius: 'rounded',
        numberDisplayMode: 'exact',
        numberingSystem: 'indian',
        numberDecimals: 0,
        showChartGrid: true,
        showChartLegend: true,
        chartPaletteMode: 'theme',
        animations: 'standard',
        effectIntensity: 'balanced',
        navigationStyle: 'floating',
        showNavLabels: true,
      };
      localStorage.setItem('afinity_appearance', JSON.stringify(appearance));
      localStorage.setItem('afinity_theme', tid === 'pearl_light' ? 'light' : tid);
      localStorage.setItem('afinity_privacy_mode', priv ? '1' : '0');
    },
    { tid: themeId, priv: privacyMode }
  );
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
}

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(CHROMIUM_EXEC) ? CHROMIUM_EXEC : undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const consoleErrors = [];
  const pageErrors = [];
  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    viewportDefault: '1280x800',
    widthsChecked: {},
    bundleSizes: getBundleSizes(),
    checks: {},
    navTimingsMs: {},
    jsHeapMB: null,
    consoleErrors,
    pageErrors,
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
      } catch {}
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    // Warm start Home & dismiss any initial onboarding/demo modal
    const dismissModals = async () => {
      for (let i = 0; i < 6; i++) {
        const modal = page.locator('#afinity-modal');
        if ((await modal.count()) === 0) break;
        const skipBtn = modal.getByRole('button', { name: /skip tour/i }).first();
        if ((await skipBtn.count()) > 0 && (await skipBtn.isVisible())) {
          await skipBtn.click();
          await page.waitForTimeout(450);
          continue;
        }
        const closeBtn = modal.locator('button[aria-label="Close dialog"]').first();
        if ((await closeBtn.count()) > 0 && (await closeBtn.isVisible())) {
          await closeBtn.click();
          await page.waitForTimeout(450);
          continue;
        }
        break;
      }
    };
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1200);
    await dismissModals();

    // 1. Navigate to /settings (Dark - Private Obsidian)
    const t0 = Date.now();
    await page.goto(`${BASE_URL}/#/settings`, { waitUntil: 'networkidle' });
    await page.locator('#appearance-studio').waitFor({ state: 'visible', timeout: 10000 });
    await dismissModals();
    report.navTimingsMs.homeToSettings = Date.now() - t0;
    await page.waitForTimeout(450);

    await page.screenshot({ path: path.join(OUT_DIR, 'settings_appearance_dark.png'), fullPage: true });

    // Check Atelier preview label & theme count
    const previewText = await page.locator('#appearance-live-preview').innerText();
    report.checks.previewDisclosesIllustrative = /illustrative only/i.test(previewText);
    report.checks.themeCardsRendered = await page.locator('[id^="settings-theme-"]').count();

    // Accent & Typography tab + invalid hex error check
    await page.locator('#appearance-tab-style').click();
    await page.waitForTimeout(250);
    await page.locator('#appearance-custom-accent-input').fill('invalid-hex');
    await page.locator('#appearance-apply-accent-btn').click();
    await page.waitForTimeout(200);
    const alertText = await page.locator('[role="alert"]').first().innerText().catch(() => '');
    report.checks.invalidHexRejected = alertText.length > 0;
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_accent_typography_dark.png'), fullPage: true });

    // Depth & Density tab
    await page.locator('#appearance-tab-display').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_depth_density_dark.png'), fullPage: true });

    // Numbers & Privacy tab
    await page.locator('#appearance-tab-privacy').click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_numbers_privacy_dark.png'), fullPage: true });

    // Navigation Studio
    await page.locator('#settings-nav-navigation').click();
    await page.locator('#navigation-studio-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_navigation_studio_dark.png'), fullPage: true });

    // Dashboard Composer
    await page.locator('#settings-nav-dashboard').click();
    await page.locator('#dashboard-composer-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_dashboard_composer_dark.png'), fullPage: false });

    // Financial Preferences
    await page.locator('#settings-nav-financial').click();
    await page.locator('#financial-preferences-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_financial_prefs_dark.png'), fullPage: true });

    // Security Center
    await page.locator('#settings-nav-security').click();
    await page.locator('#privacy-security-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_security_dark.png'), fullPage: true });

    // Data & Backup
    await page.locator('#settings-nav-data').click();
    await page.locator('#data-backup-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_data_backup_dark.png'), fullPage: true });

    // App Info & 5 Separated Resets
    await page.locator('#settings-nav-about').click();
    await page.locator('#app-info-resets-panel').waitFor({ state: 'visible' });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_app_info_resets_dark.png'), fullPage: true });

    // Light Mode Settings Appearance (Alabaster Ivory)
    await applyTheme(page, 'pearl_light', false);
    await page.locator('#appearance-studio').waitFor({ state: 'visible', timeout: 10000 });
    await page.screenshot({ path: path.join(OUT_DIR, 'settings_appearance_light.png'), fullPage: true });

    // Restore Dark Mode for Integrity & Analytics checks
    await applyTheme(page, 'titanium_dark', false);

    // Fix A & C: Integrity page Check 6 + verdict verification
    await page.goto(`${BASE_URL}/#/integrity`, { waitUntil: 'networkidle' });
    await page.locator('#afinity-integrity-hero').waitFor({ state: 'visible', timeout: 10000 });
    await page.waitForTimeout(500);
    const heroText = await page.locator('#afinity-integrity-hero').innerText();
    report.checks.integrityVerdictText = heroText.split('\n').find((l) => l.includes('passed')) || '';

    // Open Reconciliation Studio tab
    const reconBtn = page.locator('button:has-text("Reconciliation")').first();
    if (await reconBtn.count()) {
      await reconBtn.click();
      await page.waitForTimeout(450);
    }
    const reconText = await page.locator('#reconciliation-studio-panel').innerText().catch(() => '');
    const check6Match = reconText.match(/Holding[\s\S]{0,260}/i);
    report.checks.check6Snippet = check6Match ? check6Match[0].replace(/\s+/g, ' ').slice(0, 220) : '';
    report.checks.check6NoRupeeEight = !/₹8\b/.test(report.checks.check6Snippet);
    await page.screenshot({ path: path.join(OUT_DIR, 'integrity_check6_fix_dark.png'), fullPage: true });

    // Fix B: Analytics BarChart hover cursor (Dark)
    await page.goto(`${BASE_URL}/#/analysis`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const barChart = page.locator('.recharts-wrapper').first();
    if (await barChart.count()) {
      await barChart.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const box = await barChart.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.55);
        await page.waitForTimeout(350);
      }
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'analysis_hover_cursor_dark.png'), fullPage: false });

    // Fix B: Analytics BarChart hover cursor (Light)
    await applyTheme(page, 'pearl_light', false);
    await page.waitForTimeout(700);
    const barChartLight = page.locator('.recharts-wrapper').first();
    if (await barChartLight.count()) {
      await barChartLight.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      const box = await barChartLight.boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.55);
        await page.waitForTimeout(350);
      }
    }
    await page.screenshot({ path: path.join(OUT_DIR, 'analysis_hover_cursor_light.png'), fullPage: false });

    // Restore Dark & check 9 responsive widths on /settings
    await applyTheme(page, 'titanium_dark', false);
    await page.goto(`${BASE_URL}/#/settings`, { waitUntil: 'networkidle' });
    await page.locator('#appearance-studio').waitFor({ state: 'visible', timeout: 10000 });

    const widths = [320, 360, 390, 412, 430, 768, 1024, 1280, 1440];
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(180);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      }));
      report.widthsChecked[String(w)] = metrics;
      if (w === 320) {
        await page.screenshot({ path: path.join(OUT_DIR, 'settings_width_320.png'), fullPage: true });
      }
    }

    // JS Heap
    const heap = await page.evaluate(() => {
      const mem = performance && performance.memory;
      return mem ? Number((mem.usedJSHeapSize / (1024 * 1024)).toFixed(2)) : null;
    });
    report.jsHeapMB = heap;

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
