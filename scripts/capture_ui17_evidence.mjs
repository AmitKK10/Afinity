import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.UI17_URL || 'http://127.0.0.1:3000';
const OUT_DIR = path.join(process.cwd(), 'docs', 'ui17-evidence');
const PDF_DIR = path.join(OUT_DIR, 'pdfs');

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(PDF_DIR, { recursive: true });

async function waitAppReady(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(2200);
}

async function seedCleanOnboarding(page, themeId = 'titanium_dark', privacyMode = false) {
  await page.addInitScript(
    ({ themeId, privacyMode }) => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
        localStorage.setItem(
          'afinity_appearance_preferences_v1',
          JSON.stringify({
            version: 1,
            themeId,
            accentPreset: 'theme_default',
            customAccentHex: null,
            fontFamily: 'editorial_luxury',
            fontScale: 'default',
            density: 'comfortable',
            cardStyle: 'glass',
            cardRadius: 'rounded',
            numberDisplayMode: 'exact',
            numberingSystem: 'indian',
            numberDecimals: 2,
            showChartGrid: true,
            showChartLegend: true,
            chartPaletteMode: 'accent',
            animations: 'reduced',
            effectIntensity: 'subtle',
            privacyMode,
            navigationStyle: 'floating_glass',
            showNavLabels: true,
            primaryNavDestinations: ['/', '/accounts', '/investments', '/cashflow'],
            quickActionOrder: ['expense', 'income', 'transfer', 'investment'],
            defaultReportingPeriod: '6M',
          })
        );
      } catch {
        // ignore
      }
    },
    { themeId, privacyMode }
  );
}

async function loadDemoIfEmpty(page) {
  await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
  await waitAppReady(page);
  // Check if welcome/empty demo button exists
  const demoBtn = page.getByRole('button', { name: /load demo|try demo/i }).first();
  if (await demoBtn.isVisible().catch(() => false)) {
    await demoBtn.click();
    await page.waitForTimeout(2000);
  }
}

async function checkOverflow(page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      overflowPx: Math.max(0, doc.scrollWidth - doc.clientWidth),
    };
  });
}

async function run() {
  const fallbackExec = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
  const executablePath = fs.existsSync(fallbackExec) ? fallbackExec : undefined;
  const browser = await chromium.launch({ headless: true, executablePath });
  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    environment: 'Headless Chromium (synthetic/demo local vault)',
    consoleErrors: [],
    pageErrors: [],
    screenshots: [],
    responsiveChecks: [],
    pdfs: [],
  };

  try {
    // ── DARK MODE CONTEXT (390×844 mobile flagship) ──
    const darkCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const darkPage = await darkCtx.newPage();
    darkPage.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('WebSocket') && !text.includes('ERR_CONNECTION_REFUSED')) {
          report.consoleErrors.push(text);
        }
      }
    });
    darkPage.on('pageerror', (err) => report.pageErrors.push(String(err)));

    await seedCleanOnboarding(darkPage, 'titanium_dark', false);
    await loadDemoIfEmpty(darkPage);

    // 1. Category Library (Dark Mobile)
    await darkPage.goto(`${BASE_URL}/#/categories`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(darkPage);
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'categories_dark_390.png') });
    report.screenshots.push('categories_dark_390.png');

    // 2. Wealth Archive (Dark Mobile)
    await darkPage.goto(`${BASE_URL}/#/snapshots`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(darkPage);
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'wealth_archive_dark_390.png') });
    report.screenshots.push('wealth_archive_dark_390.png');

    // 3. Widget Gallery (Dark Mobile - Simulator & Gallery & Privacy Mode)
    await darkPage.goto(`${BASE_URL}/#/widgets`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(darkPage);
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'widgets_dark_390.png') });
    report.screenshots.push('widgets_dark_390.png');

    const galleryTab = darkPage.locator('#widget-tab-gallery');
    if (await galleryTab.isVisible().catch(() => false)) {
      await galleryTab.click();
      await darkPage.waitForTimeout(500);
      await darkPage.screenshot({ path: path.join(OUT_DIR, 'widgets_gallery_dark_390.png') });
      report.screenshots.push('widgets_gallery_dark_390.png');
    }

    const maskBtn = darkPage.locator('#widget-privacy-mask-btn');
    if (await maskBtn.isVisible().catch(() => false)) {
      await maskBtn.click();
      await darkPage.waitForTimeout(400);
      await darkPage.screenshot({ path: path.join(OUT_DIR, 'widgets_masked_dark_390.png') });
      report.screenshots.push('widgets_masked_dark_390.png');
    }

    // 4. Settings -> Data & Backup (Desktop 1280x820 for clean rail + DataManagementCenter)
    await darkPage.setViewportSize({ width: 1280, height: 820 });
    await darkPage.goto(`${BASE_URL}/#/settings`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(darkPage);
    const dataNav = darkPage.locator('#settings-nav-data');
    if (await dataNav.isVisible().catch(() => false)) {
      await dataNav.click();
      await darkPage.waitForTimeout(900);
    }
    await darkPage.screenshot({ path: path.join(OUT_DIR, 'data_management_dark_1280.png'), fullPage: true });
    report.screenshots.push('data_management_dark_1280.png');

    // Open Report Studio PDF Modal
    const pdfBtn = darkPage.locator('#open-pdf-export-modal-btn');
    if (await pdfBtn.isVisible().catch(() => false)) {
      await pdfBtn.click();
      await darkPage.waitForTimeout(800);
      await darkPage.screenshot({ path: path.join(OUT_DIR, 'report_studio_pdf_dark_1280.png') });
      report.screenshots.push('report_studio_pdf_dark_1280.png');
      await darkPage.keyboard.press('Escape');
      await darkPage.waitForTimeout(400);
    }

    // Open Vault Recovery Center Modal
    await darkPage.goto(`${BASE_URL}/#/settings`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(darkPage);
    if (await darkPage.locator('#settings-nav-data').isVisible().catch(() => false)) {
      await darkPage.locator('#settings-nav-data').click();
      await darkPage.waitForTimeout(700);
    }
    const backupBtn = darkPage.locator('#open-backup-modal-btn');
    if (await backupBtn.isVisible().catch(() => false)) {
      await backupBtn.click();
      await darkPage.waitForTimeout(700);
      await darkPage.screenshot({ path: path.join(OUT_DIR, 'vault_recovery_dark_1280.png') });
      report.screenshots.push('vault_recovery_dark_1280.png');
      await darkPage.keyboard.press('Escape');
    }

    // 5. Responsive width sweep (9 canonical widths)
    const widths = [320, 360, 375, 390, 412, 430, 768, 1280, 1440];
    for (const route of ['/categories', '/snapshots', '/widgets']) {
      for (const width of widths) {
        await darkPage.setViewportSize({ width, height: width < 768 ? 844 : 820 });
        await darkPage.goto(`${BASE_URL}/#${route}`, { waitUntil: 'domcontentloaded' });
        await darkPage.waitForTimeout(400);
        const res = await checkOverflow(darkPage);
        report.responsiveChecks.push({ route, width, ...res });
      }
    }

    await darkCtx.close();

    // ── LIGHT MODE CONTEXT (Archival White) ──
    const lightCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const lightPage = await lightCtx.newPage();
    await seedCleanOnboarding(lightPage, 'high_contrast_light', false);
    await loadDemoIfEmpty(lightPage);
    await lightPage.evaluate(() => {
      try {
        const raw = localStorage.getItem('afinity_appearance_preferences_v1');
        const parsed = raw ? JSON.parse(raw) : {};
        parsed.themeId = 'high_contrast_light';
        localStorage.setItem('afinity_appearance_preferences_v1', JSON.stringify(parsed));
      } catch {}
    });

    await lightPage.goto(`${BASE_URL}/#/categories`, { waitUntil: 'domcontentloaded' });
    await lightPage.reload({ waitUntil: 'domcontentloaded' });
    await waitAppReady(lightPage);
    await lightPage.screenshot({ path: path.join(OUT_DIR, 'categories_light_390.png') });
    report.screenshots.push('categories_light_390.png');

    await lightPage.goto(`${BASE_URL}/#/snapshots`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(lightPage);
    await lightPage.screenshot({ path: path.join(OUT_DIR, 'wealth_archive_light_390.png') });
    report.screenshots.push('wealth_archive_light_390.png');

    await lightPage.goto(`${BASE_URL}/#/widgets`, { waitUntil: 'domcontentloaded' });
    await waitAppReady(lightPage);
    await lightPage.screenshot({ path: path.join(OUT_DIR, 'widgets_light_390.png') });
    report.screenshots.push('widgets_light_390.png');

    await lightCtx.close();
  } finally {
    await browser.close();
  }

  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log('UI 17 evidence saved to', OUT_DIR);
  console.log('Screenshots:', report.screenshots.length);
  console.log('Responsive checks:', report.responsiveChecks.length);
  console.log(
    'Overflows > 1px:',
    report.responsiveChecks.filter((c) => c.overflowPx > 1).length
  );
  console.log('Page errors:', report.pageErrors.length);
  console.log('Console errors:', report.consoleErrors.length);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
