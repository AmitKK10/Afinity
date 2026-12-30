import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = 'http://127.0.0.1:3000';
const OUT_DIR = path.resolve('docs/ui18.1-evidence');
const EXEC_PATH = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';

const ALL_THEMES = [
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

const RESPONSIVE_WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1280, 1440];

fs.mkdirSync(OUT_DIR, { recursive: true });

function makeAppearance(themeId, launchMode = 'cinematic') {
  return JSON.stringify({
    themeId,
    effectIntensity: 'balanced',
    density: 'comfortable',
    fontScale: 'standard',
    cardStyle: 'elevated',
    cardRadius: 'rounded',
    animations: 'standard',
    navigationStyle: 'floating',
    showNavLabels: true,
    launchMode,
  });
}

async function waitForSplashGone(page, timeoutMs = 12000) {
  await page.waitForFunction(
    () => !document.getElementById('afinity-splash-screen'),
    { timeout: timeoutMs }
  );
  await page.waitForTimeout(250);
}

async function waitForServerReady() {
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`${BASE_URL}/`);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('Dev server did not become ready at http://127.0.0.1:3000');
}

async function main() {
  await waitForServerReady();

  const browser = await chromium.launch({
    executablePath: fs.existsSync(EXEC_PATH) ? EXEC_PATH : undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const report = {
    capturedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    splashDurationsMs: {},
    reducedMotionSplashMs: null,
    internalNavReplayedSplash: false,
    developerLinks: [],
    copyPhoneVerified: false,
    portraitCheck: null,
    responsiveOverflows: [],
    themeChecks: [],
    pageErrors: [],
    consoleErrors: [],
    screenshots: [],
  };

  function trackErrors(page, label) {
    page.on('pageerror', (err) => {
      report.pageErrors.push({ label, message: String(err) });
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const loc = msg.location()?.url || '';
        report.consoleErrors.push({ label, text: msg.text(), url: loc });
      }
    });
  }

  try {
    // 1. Cinematic Splash Sequence + Recording (titanium_dark, 390x844)
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      trackErrors(page, 'splash-cinematic-dark');
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('titanium_dark', 'cinematic'));

      const start = Date.now();
      await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#afinity-splash-screen', { timeout: 6000 });

      const shotAt = async (targetMs, filename) => {
        const wait = targetMs - (Date.now() - start);
        if (wait > 0) await page.waitForTimeout(wait);
        const splashVisible = await page.locator('#afinity-splash-screen').isVisible().catch(() => false);
        await page.screenshot({ path: path.join(OUT_DIR, filename) });
        report.screenshots.push({ file: filename, splashVisible, offsetMs: Date.now() - start });
      };

      await shotAt(380, 'splash_animation_start.png');
      await shotAt(1250, 'splash_logo_reveal.png');
      await shotAt(2150, 'splash_wordmark_reveal.png');
      await shotAt(3100, 'splash_developer_attribution.png');
      await page.screenshot({ path: path.join(OUT_DIR, 'splash_developer_dark.png') });
      report.screenshots.push({ file: 'splash_developer_dark.png', splashVisible: true });
      await shotAt(4120, 'splash_transition.png');

      await waitForSplashGone(page);
      report.splashDurationsMs.cinematic = await page.evaluate(
        () => window.__AFINITY_LAST_SPLASH_MS__ ?? null
      );

      // Verify internal navigation does NOT replay splash
      await page.evaluate(() => {
        window.__AFINITY_LAST_SPLASH_MS__ = -999;
      });
      await page.evaluate(() => {
        window.location.hash = '#/developer';
      });
      await page.waitForSelector('a[href="https://amitkk-portfolio.vercel.app/"]', { timeout: 10000 });
      await page.waitForTimeout(450);
      const splashAfterNav = await page.evaluate(() => ({
        visible: Boolean(document.getElementById('afinity-splash-screen')),
        marker: window.__AFINITY_LAST_SPLASH_MS__,
      }));
      report.internalNavReplayedSplash = splashAfterNav.visible || splashAfterNav.marker !== -999;

      await ctx.close();
    }

    // 2. Light Theme Splash (pearl_light, 390x844)
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      trackErrors(page, 'splash-light');
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('pearl_light', 'cinematic'));
      await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#afinity-splash-screen', { timeout: 6000 });
      await page.waitForTimeout(3050);
      const themeMeta = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        mode: document.documentElement.dataset.themeMode,
      }));
      report.themeChecks.push({ context: 'splash_light', ...themeMeta });
      await page.screenshot({ path: path.join(OUT_DIR, 'splash_light_theme.png') });
      await page.screenshot({ path: path.join(OUT_DIR, 'splash_developer_light.png') });
      report.screenshots.push({ file: 'splash_light_theme.png' }, { file: 'splash_developer_light.png' });
      await ctx.close();
    }

    // 3. Measure Signature, Minimal, Instant & Reduced Motion Durations
    for (const mode of ['signature', 'minimal', 'instant']) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('titanium_dark', mode));
      await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page, 10000);
      report.splashDurationsMs[mode] = await page.evaluate(
        () => window.__AFINITY_LAST_SPLASH_MS__ ?? null
      );
      await ctx.close();
    }

    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: 'reduce',
      });
      const page = await ctx.newPage();
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('titanium_dark', 'cinematic'));
      await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page, 5000);
      report.reducedMotionSplashMs = await page.evaluate(
        () => window.__AFINITY_LAST_SPLASH_MS__ ?? null
      );
      await ctx.close();
    }

    // 4. Developer Profile Page — Mobile Dark & Light, Portrait Close-up, Links, Copy Phone
    for (const [themeId, fileName] of [
      ['titanium_dark', 'developer_mobile_dark.png'],
      ['pearl_light', 'developer_mobile_light.png'],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        permissions: ['clipboard-read', 'clipboard-write'],
      });
      const page = await ctx.newPage();
      trackErrors(page, `dev-mobile-${themeId}`);
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance(themeId, 'instant'));
      await page.goto(`${BASE_URL}/#/developer`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page);
      await page.waitForSelector('img[src="/assets/developer/amit-kiran-kar.webp"]', { timeout: 10000 });
      await page.waitForFunction(() => {
        const img = document.querySelector('img[src="/assets/developer/amit-kiran-kar.webp"]');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
      await page.waitForTimeout(350);

      const themeMeta = await page.evaluate(() => ({
        theme: document.documentElement.dataset.theme,
        mode: document.documentElement.dataset.themeMode,
      }));
      report.themeChecks.push({ context: fileName, ...themeMeta });

      await page.screenshot({ path: path.join(OUT_DIR, fileName), fullPage: true });
      report.screenshots.push({ file: fileName });

      if (themeId === 'titanium_dark') {
        const imgLocator = page.locator('img[src="/assets/developer/amit-kiran-kar.webp"]').first();
        await imgLocator.screenshot({ path: path.join(OUT_DIR, 'developer_portrait_closeup.png') });
        report.screenshots.push({ file: 'developer_portrait_closeup.png' });

        report.portraitCheck = await page.evaluate(() => {
          const img = document.querySelector('img[src="/assets/developer/amit-kiran-kar.webp"]');
          const rect = img.getBoundingClientRect();
          return {
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            renderedWidth: Math.round(rect.width),
            renderedHeight: Math.round(rect.height),
            renderedRatio: Number((rect.width / rect.height).toFixed(3)),
            naturalRatio: Number((img.naturalWidth / img.naturalHeight).toFixed(3)),
          };
        });

        report.developerLinks = await page.evaluate(() => {
          return Array.from(document.querySelectorAll('a[href^="https://"]')).map((a) => ({
            text: a.textContent?.trim().replace(/\s+/g, ' ').slice(0, 48),
            href: a.getAttribute('href'),
            rel: a.getAttribute('rel'),
            target: a.getAttribute('target'),
          }));
        });

        // Test copy phone number button
        const copyBtn = page.getByRole('button', { name: /copy/i }).first();
        await copyBtn.click();
        await page.waitForTimeout(300);
        const copiedLabel = await page.evaluate(() => document.body.innerText.includes('Copied'));
        report.copyPhoneVerified = copiedLabel;
      }

      await ctx.close();
    }

    // 5. Desktop Dark & Light
    for (const [themeId, fileName] of [
      ['titanium_dark', 'developer_desktop_dark.png'],
      ['pearl_light', 'developer_desktop_light.png'],
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      trackErrors(page, `dev-desktop-${themeId}`);
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance(themeId, 'instant'));
      await page.goto(`${BASE_URL}/#/developer`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page);
      await page.waitForSelector('img[src="/assets/developer/amit-kiran-kar.webp"]', { timeout: 10000 });
      await page.waitForFunction(() => {
        const img = document.querySelector('img[src="/assets/developer/amit-kiran-kar.webp"]');
        return Boolean(img && img.complete && img.naturalWidth > 0);
      });
      await page.waitForTimeout(350);
      await page.screenshot({ path: path.join(OUT_DIR, fileName), fullPage: true });
      report.screenshots.push({ file: fileName });
      await ctx.close();
    }

    // 6. Responsive widths check on /#/developer + 9 canonical themes verification
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const page = await ctx.newPage();
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('titanium_dark', 'instant'));
      await page.goto(`${BASE_URL}/#/developer`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page);
      await page.waitForSelector('img[src="/assets/developer/amit-kiran-kar.webp"]', { timeout: 10000 });

      for (const width of RESPONSIVE_WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(120);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        if (overflow > 1) {
          report.responsiveOverflows.push({ route: '/developer', width, overflow });
        }
      }

      // Check all 9 themes apply cleanly (avoid addInitScript override across reload)
      await page.setViewportSize({ width: 390, height: 844 });
      for (const themeId of ALL_THEMES) {
        const themeCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
        const themePage = await themeCtx.newPage();
        await themePage.addInitScript((json) => {
          localStorage.setItem('afinity_appearance', json);
          localStorage.setItem('afinity_onboarding_completed', 'true');
        }, makeAppearance(themeId, 'instant'));
        await themePage.goto(`${BASE_URL}/#/developer`, { waitUntil: 'domcontentloaded' });
        await waitForSplashGone(themePage);
        const state = await themePage.evaluate(() => ({
          applied: document.documentElement.dataset.theme,
          mode: document.documentElement.dataset.themeMode,
        }));
        report.themeChecks.push({ requested: themeId, ...state });
        await themeCtx.close();
      }
      await ctx.close();
    }

    // 7. Settings entries (Performance -> Launch Experience, About -> Developer Preview) & More Menu
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
      });
      const page = await ctx.newPage();
      trackErrors(page, 'settings-and-more');
      await page.addInitScript((appJson) => {
        localStorage.setItem('afinity_appearance', appJson);
        localStorage.setItem('afinity_onboarding_completed', 'true');
      }, makeAppearance('titanium_dark', 'instant'));

      // Settings -> Performance -> Launch Experience
      await page.goto(`${BASE_URL}/#/settings`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page);
      await page.waitForTimeout(300);

      // Click Access (Performance & Accessibility) tab inside Personalization Atelier
      const accessTab = page.getByRole('button', { name: /^Access$/i }).first();
      if (await accessTab.isVisible().catch(() => false)) {
        await accessTab.click();
        await page.waitForTimeout(350);
      }
      const launchHeading = page.getByText('Launch Experience').first();
      if (await launchHeading.isVisible().catch(() => false)) {
        await launchHeading.scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'launch_experience_settings.png') });
      report.screenshots.push({ file: 'launch_experience_settings.png' });

      // Settings -> About & Resets -> Developer Preview Card
      const aboutTab = page.getByRole('button', { name: /^About$/i }).first();
      if (await aboutTab.isVisible().catch(() => false)) {
        await aboutTab.click();
        await page.waitForTimeout(350);
      }
      const devBtn = page.getByRole('button', { name: /View Developer Profile/i }).first();
      if (await devBtn.isVisible().catch(() => false)) {
        await devBtn.scrollIntoViewIfNeeded();
        await page.waitForTimeout(250);
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'developer_settings_entry.png') });
      report.screenshots.push({ file: 'developer_settings_entry.png' });

      // More Menu Sheet (opened from header menu button)
      await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
      await waitForSplashGone(page);
      await page.waitForTimeout(350);
      const headerMenuBtn = page.locator('header button').last();
      if (await headerMenuBtn.isVisible().catch(() => false)) {
        await headerMenuBtn.click();
        await page.waitForTimeout(500);
        const sheetDevLink = page.getByText('Developer Profile').first();
        if (await sheetDevLink.isVisible().catch(() => false)) {
          await sheetDevLink.scrollIntoViewIfNeeded();
          await page.waitForTimeout(250);
        }
      }
      await page.screenshot({ path: path.join(OUT_DIR, 'developer_more_menu_entry.png') });
      report.screenshots.push({ file: 'developer_more_menu_entry.png' });

      await ctx.close();
    }

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
