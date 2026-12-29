import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/ui13-evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

const FALLBACK_BIN =
  '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const LAUNCH_OPTS = {
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--enable-precise-memory-info',
  ],
  ...(fs.existsSync(FALLBACK_BIN) ? { executablePath: FALLBACK_BIN } : {}),
};

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ico': 'image/x-icon',
};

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

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath.startsWith('/api/')) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Offline static server' }));
        return;
      }
      let filePath = path.join(DIST_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(DIST_DIR, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': urlPath.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function waitForUpcomingReady(page) {
  await page.waitForFunction(
    () => {
      const hero = document.querySelector('#financial-horizon-hero');
      const skel = document.querySelector('.af-skeleton');
      return Boolean(hero && !skel);
    },
    { timeout: 30000 }
  );
  await page.evaluate(() => {
    const splash = document.querySelector('[data-testid="splash-screen"]');
    if (splash) splash.remove();
  });
  await page.waitForTimeout(300);
}

async function applyTheme(page, themeId, options = {}) {
  const { privacyMode = false, reload = true } = options;
  await page.evaluate(async ({ tid, priv }) => {
    try {
      localStorage.setItem('afinity_theme', tid);
      localStorage.setItem('afinity_privacy_mode', priv ? 'true' : 'false');
      const raw = localStorage.getItem('afinity_appearance');
      const parsed = raw ? JSON.parse(raw) : {};
      localStorage.setItem(
        'afinity_appearance',
        JSON.stringify({ ...parsed, themeId: tid, privacyMode: priv })
      );
    } catch {
      // ignore
    }
    await new Promise((resolve) => {
      const req = indexedDB.open('AfinityDB');
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(['settings'], 'readwrite');
          const store = tx.objectStore('settings');
          const g = store.get('user_settings');
          g.onsuccess = () => {
            const existing = g.result || { id: 'user_settings' };
            const prevApp = existing.appearance || {};
            store.put({
              ...existing,
              id: 'user_settings',
              theme: tid,
              appearance: { ...prevApp, themeId: tid },
            });
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      };
      req.onerror = () => resolve();
    });
  }, { tid: themeId, priv: privacyMode });
  if (reload) {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForUpcomingReady(page);
  } else {
    await page.waitForTimeout(200);
  }
}

async function run() {
  const { server, url } = await startStaticServer();
  let browser;
  const report = {
    capturedAt: new Date().toISOString(),
    environment: 'Headless Chromium (NOT physical Samsung Galaxy S23 FE)',
    pageErrors: [],
    overflowChecks: {},
    themeChecks: [],
    workflowChecks: {},
    perfTimings: {},
    screenshots: [],
  };

  try {
    browser = await chromium.launch(LAUNCH_OPTS);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await context.addInitScript(() => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
      } catch {
        // ignore
      }
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => {
      report.pageErrors.push(err.message);
    });

    // Navigate to Home first to initialize AfinityDB & seed defaults
    await page.goto(`${url}/#/`, { waitUntil: 'networkidle' });
    await page.waitForFunction(
      () => Boolean(document.querySelector('#main-content') && document.body.innerText.length > 80),
      { timeout: 30000 }
    );
    await page.waitForTimeout(400);
    await page.evaluate(() => {
      const splash = document.querySelector('[data-testid="splash-screen"]');
      if (splash) splash.remove();
    });

    // Measure navigation Home -> Cashflow -> Upcoming (4x CPU mobile emulation in dedicated context later)
    const tHomeUpcomingStart = Date.now();
    await page.goto(`${url}/#/cashflow/upcoming`, { waitUntil: 'domcontentloaded' });
    await waitForUpcomingReady(page);
    report.perfTimings.desktopFirstHorizonMs = Date.now() - tHomeUpcomingStart;

    // 1. Desktop Dark (titanium_dark) — Horizon mode
    await applyTheme(page, 'titanium_dark');
    await page.click('#horizon-mode-horizon');
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(OUT_DIR, 'horizon_desktop_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('horizon_desktop_dark.png');

    // 2. Desktop Light (pearl_light) — Horizon mode
    await applyTheme(page, 'pearl_light');
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(OUT_DIR, 'horizon_desktop_light.png'),
      fullPage: true,
    });
    report.screenshots.push('horizon_desktop_light.png');

    // 3. Calendar mode + click a calendar day
    await applyTheme(page, 'titanium_dark');
    await page.click('#horizon-mode-calendar');
    await page.waitForTimeout(250);
    const hasCalPanel = await page.locator('#financial-horizon-calendar-panel').isVisible();
    report.workflowChecks.calendarModeVisible = hasCalPanel;
    await page.screenshot({
      path: path.join(OUT_DIR, 'calendar_desktop_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('calendar_desktop_dark.png');

    // 4. Agenda mode (Weekly strip + 6 buckets)
    await page.click('#horizon-mode-agenda');
    await page.waitForTimeout(250);
    report.workflowChecks.agendaModeVisible = await page
      .locator('#financial-horizon-timeline')
      .isVisible();
    await page.screenshot({
      path: path.join(OUT_DIR, 'agenda_desktop_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('agenda_desktop_dark.png');

    // 5. Commitment Ledger (Dossiers) mode + open detail modal
    await page.click('#horizon-mode-ledger');
    await page.waitForTimeout(250);
    report.workflowChecks.ledgerModeVisible = await page
      .locator('#financial-horizon-dossiers')
      .isVisible();
    await page.screenshot({
      path: path.join(OUT_DIR, 'ledger_dossiers_desktop_dark.png'),
      fullPage: true,
    });
    report.screenshots.push('ledger_dossiers_desktop_dark.png');

    // Open first dossier card to capture CommitmentDetailModal with real occurrence history
    const firstDossierBtn = page.locator('#financial-horizon-dossiers button').filter({ hasText: /Details|History|View|SIP|Card|₹/i }).first();
    if (await firstDossierBtn.isVisible().catch(() => false)) {
      await firstDossierBtn.click();
      await page.waitForTimeout(250);
      const modalLoc = page.locator('[role="dialog"]').first();
      await modalLoc.waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
      const modalVisible = await modalLoc.isVisible().catch(() => false);
      report.workflowChecks.commitmentDetailModalOpened = modalVisible;
      if (modalVisible) {
        await page.screenshot({
          path: path.join(OUT_DIR, 'commitment_detail_modal_dark.png'),
        });
        report.screenshots.push('commitment_detail_modal_dark.png');
        const closeBtn = page.locator('[aria-label="Close dialog"]').first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await closeBtn.click();
        } else {
          await page.keyboard.press('Escape');
        }
        await modalLoc.waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(150);
      }
    }

    // 6. Recurring Commitment Studio (Manage Rules modal + Add Rule form w/ Day 31 preview)
    await page.click('#manage-recurring-rules-btn');
    await page.waitForSelector('#add-recurring-commitment-btn', { timeout: 10000 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(OUT_DIR, 'studio_list_desktop_dark.png'),
    });
    report.screenshots.push('studio_list_desktop_dark.png');

    await page.click('#add-recurring-commitment-btn');
    await page.waitForSelector('#recurring-name-input', { timeout: 10000 });
    await page.fill('#recurring-name-input', 'Month-End Society Charge');
    await page.fill('#recurring-amount-input', '4500');
    await page.fill('#recurring-day-input', '31');
    await page.waitForTimeout(200);
    const previewText = await page.locator('#save-recurring-rule-btn').isVisible();
    const policyVisible = (await page.content()).includes('29th in leap years');
    report.workflowChecks.studioFormSaveVisible = previewText;
    report.workflowChecks.monthEndPolicyVisible = policyVisible;
    await page.screenshot({
      path: path.join(OUT_DIR, 'studio_create_desktop_dark.png'),
    });
    report.screenshots.push('studio_create_desktop_dark.png');

    // Close modal via Cancel/discard banner test
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    const discardBtn = page.locator('#studio-confirm-discard-btn');
    if (await discardBtn.isVisible().catch(() => false)) {
      report.workflowChecks.unsavedDiscardBannerWorked = true;
      await discardBtn.click();
      await page.waitForTimeout(200);
    } else {
      report.workflowChecks.unsavedDiscardBannerWorked = false;
      await page.click('[aria-label="Close dialog"]').catch(() => {});
    }

    // 7. Theme checks across all 9 canonical themes
    await page.click('#horizon-mode-horizon');
    await page.waitForTimeout(200);
    for (const themeId of THEMES) {
      await applyTheme(page, themeId, { reload: true });
      const colors = await page.evaluate(() => {
        const hero = document.querySelector('#financial-horizon-hero');
        const cs = hero ? getComputedStyle(hero) : null;
        const bodyCs = getComputedStyle(document.body);
        return {
          dataTheme: document.documentElement.getAttribute('data-theme'),
          bg: cs?.backgroundColor || '',
          bodyBg: bodyCs.backgroundColor || '',
          color: cs?.color || '',
          scrollW: document.documentElement.scrollWidth,
          clientW: document.documentElement.clientWidth,
        };
      });
      report.themeChecks.push({
        themeId,
        appliedDataTheme: colors.dataTheme,
        heroBg: colors.bg,
        bodyBg: colors.bodyBg,
        heroColor: colors.color,
        horizontalOverflow: colors.scrollW > colors.clientW + 1,
      });
    }

    // Privacy Mode ON check (masks amounts)
    await applyTheme(page, 'titanium_dark', { privacyMode: true, reload: true });
    const privacyMasked = await page.evaluate(() => {
      const heroText = document.querySelector('#financial-horizon-hero')?.textContent || '';
      return heroText.includes('•');
    });
    report.workflowChecks.privacyModeMasked = privacyMasked;
    await page.screenshot({
      path: path.join(OUT_DIR, 'horizon_privacy_mode_dark.png'),
    });
    report.screenshots.push('horizon_privacy_mode_dark.png');

    await applyTheme(page, 'titanium_dark', { privacyMode: false, reload: true });

    // 8. Responsive overflow checks (320px, 390px, 768px, 1440px) + mobile screenshots
    const viewports = [
      { name: '320px', width: 320, height: 740 },
      { name: '390px', width: 390, height: 844 },
      { name: '768px', width: 768, height: 1024 },
      { name: '1440px', width: 1440, height: 900 },
    ];
    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      const metrics = await page.evaluate(() => {
        const sw = document.documentElement.scrollWidth;
        const cw = document.documentElement.clientWidth;
        const offenders = [];
        if (sw > cw + 1) {
          for (const el of document.querySelectorAll('*')) {
            const rect = el.getBoundingClientRect();
            if (rect.right > cw + 1 && rect.width > 0 && rect.height > 0) {
              offenders.push({
                tag: el.tagName,
                id: el.id || '',
                cls: typeof el.className === 'string' ? el.className.slice(0, 60) : '',
                right: Math.round(rect.right),
              });
              if (offenders.length >= 6) break;
            }
          }
        }
        return {
          scrollWidth: sw,
          clientWidth: cw,
          overflow: sw > cw + 1,
          offenders,
        };
      });
      report.overflowChecks[vp.name] = metrics;

      if (vp.name === '390px') {
        await page.screenshot({
          path: path.join(OUT_DIR, 'horizon_mobile_390_dark.png'),
          fullPage: true,
        });
        report.screenshots.push('horizon_mobile_390_dark.png');

        await applyTheme(page, 'pearl_light', { reload: true });
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(200);
        await page.screenshot({
          path: path.join(OUT_DIR, 'horizon_mobile_390_light.png'),
          fullPage: true,
        });
        report.screenshots.push('horizon_mobile_390_light.png');
        await applyTheme(page, 'titanium_dark', { reload: true });
      } else if (vp.name === '768px') {
        await page.screenshot({
          path: path.join(OUT_DIR, 'horizon_tablet_768_dark.png'),
          fullPage: true,
        });
        report.screenshots.push('horizon_tablet_768_dark.png');
      }
    }

    // 9. Home dashboard upcoming summary screenshot
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${url}/#/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => {
        const el = document.querySelector('#upcoming-30-days-timeline-section');
        return Boolean(el && (el.textContent || '').trim().length > 40);
      },
      { timeout: 20000 }
    );
    await page.evaluate(() => {
      const splash = document.querySelector('[data-testid="splash-screen"]');
      if (splash) splash.remove();
    });
    await page.waitForTimeout(400);
    await page.locator('#upcoming-30-days-timeline-section').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({
      path: path.join(OUT_DIR, 'home_upcoming_timeline_dark.png'),
    });
    report.screenshots.push('home_upcoming_timeline_dark.png');

    // 10. Dedicated mobile 4x CPU emulation navigation benchmark (Home -> Cashflow -> Upcoming)
    const mobContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await mobContext.addInitScript(() => {
      try {
        localStorage.setItem('afinity_onboarding_completed', 'true');
      } catch {
        // ignore
      }
    });
    const mobPage = await mobContext.newPage();
    const cdp = await mobContext.newCDPSession(mobPage);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });

    await mobPage.goto(`${url}/#/`, { waitUntil: 'networkidle' });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#main-content') && document.body.innerText.length > 80),
      { timeout: 30000 }
    );
    await mobPage.waitForTimeout(300);

    const tCfStart = Date.now();
    await mobPage.evaluate(() => {
      window.location.hash = '#/cashflow';
    });
    await mobPage.waitForFunction(
      () =>
        Boolean(
          document.querySelector('#main-content') &&
            !document.querySelector('.af-skeleton') &&
            document.body.innerText.includes('Cashflow')
        ),
      { timeout: 30000 }
    );
    report.perfTimings.mobile4xHomeToCashflowFirstMs = Date.now() - tCfStart;

    const tUpStart = Date.now();
    await mobPage.evaluate(() => {
      window.location.hash = '#/cashflow/upcoming';
    });
    await mobPage.waitForFunction(
      () => Boolean(document.querySelector('#financial-horizon-hero') && !document.querySelector('.af-skeleton')),
      { timeout: 30000 }
    );
    report.perfTimings.mobile4xCashflowToUpcomingFirstMs = Date.now() - tUpStart;
    report.perfTimings.upcomingDomNodes = await mobPage.evaluate(
      () => document.querySelectorAll('*').length
    );

    await mobContext.close();
    await context.close();

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

run().catch((err) => {
  console.error('UI 13 evidence capture failed:', err);
  process.exit(1);
});
