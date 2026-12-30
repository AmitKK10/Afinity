import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = 'http://127.0.0.1:3000';
const OUT_DIR = path.join(process.cwd(), 'docs', 'ui18-evidence');
const CHROME_EXEC = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';

const ALL_THEMES = [
  { id: 'titanium_dark', mode: 'dark' },
  { id: 'midnight_amoled', mode: 'dark' },
  { id: 'royal_sapphire', mode: 'dark' },
  { id: 'emerald_wealth', mode: 'dark' },
  { id: 'luxury_gold', mode: 'dark' },
  { id: 'graphite_silver', mode: 'dark' },
  { id: 'aurora_violet', mode: 'dark' },
  { id: 'pearl_light', mode: 'light' },
  { id: 'high_contrast_light', mode: 'light' },
];

const WIDTHS = [320, 360, 375, 390, 412, 430, 768, 1280, 1440];

fs.mkdirSync(OUT_DIR, { recursive: true });

function parseRgb(str) {
  const m = /rgba?\(\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(str || '');
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(c1, c2) {
  if (!c1 || !c2) return null;
  const l1 = luminance(c1);
  const l2 = luminance(c2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

function buildAppearancePayload(themeId, extras = {}) {
  return {
    schemaVersion: 1,
    themeId,
    fontFamily: 'editorial',
    effectIntensity: 'refined',
    accentPreset: 'theme',
    customAccentHex: null,
    navigationStyle: 'floating',
    showNavLabels: true,
    privacyMode: false,
    ...extras,
  };
}

async function waitForAppReady(page) {
  await page.waitForSelector('main', { timeout: 20000 }).catch(() => {});
  // Wait for splash screen to finish and content to render
  await page.waitForFunction(() => {
    const bodyText = document.body.innerText || '';
    const isInitializing =
      bodyText.includes('Loading your financial vault') ||
      bodyText.includes('Initializing Afinity');
    return !isInitializing && bodyText.trim().length > 20;
  }, { timeout: 25000 }).catch(() => {});
  await page.waitForTimeout(900);
}

async function applyThemeAndReload(page, hashRoute, appearance, expectedThemeId) {
  await page.evaluate(
    ({ payload, route }) => {
      localStorage.setItem('afinity_appearance', JSON.stringify(payload));
      localStorage.setItem('afinity_theme', payload.themeId);
      localStorage.setItem('afinity_privacy_mode', payload.privacyMode ? 'true' : 'false');
      localStorage.setItem('afinity_onboarding_completed', 'true');
      window.location.hash = `#${route}`;
    },
    { payload: appearance, route: hashRoute }
  );

  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitForAppReady(page);

  // Double-check live DOM state
  const state = await page.evaluate(() => {
    const root = document.documentElement;
    const bodyStyle = getComputedStyle(document.body);
    const main = document.querySelector('main');
    const h1 = document.querySelector('h1, h2');
    const h1Style = h1 ? getComputedStyle(h1) : null;
    const scrollEl = document.querySelector('[data-scroll-container="true"], main') || document.scrollingElement;
    const card = document.querySelector('[class*="bg-[var(--color-bg-card)]"], section');
    const cardStyle = card ? getComputedStyle(card) : null;

    return {
      hash: window.location.hash,
      datasetTheme: root.dataset.theme || '',
      datasetThemeMode: root.dataset.themeMode || '',
      hasLightClass: root.classList.contains('light'),
      hasDarkClass: root.classList.contains('dark'),
      bodyBg: bodyStyle.backgroundColor,
      bodyColor: bodyStyle.color,
      headingText: h1 ? h1.textContent?.trim().slice(0, 80) : '',
      headingColor: h1Style ? h1Style.color : null,
      cardBg: cardStyle ? cardStyle.backgroundColor : null,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      overflowPx: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
      scrollHeight: scrollEl ? scrollEl.scrollHeight : document.body.scrollHeight,
      storedAppearance: localStorage.getItem('afinity_appearance'),
    };
  });

  const bodyBgRgb = parseRgb(state.bodyBg);
  const bodyColorRgb = parseRgb(state.bodyColor);
  const bodyLum = bodyBgRgb ? Number(luminance(bodyBgRgb).toFixed(3)) : null;
  const bodyContrast = contrastRatio(bodyColorRgb, bodyBgRgb);

  const result = {
    ...state,
    bodyBgLuminance: bodyLum,
    bodyTextContrast: bodyContrast,
    expectedThemeId,
    themeMatched: state.datasetTheme === expectedThemeId,
  };

  if (!result.themeMatched) {
    throw new Error(
      `Theme mismatch on ${hashRoute}: expected ${expectedThemeId}, got dataset.theme="${state.datasetTheme}" mode="${state.datasetThemeMode}"`
    );
  }

  return result;
}

async function run() {
  const report = {
    generatedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    viewport: '390x844 (mobile baseline)',
    captures: [],
    themeMatrix: [],
    systemModeCheck: [],
    responsiveMatrix: [],
    consoleErrors: [],
    network404s: [],
    pageErrors: [],
  };

  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(CHROME_EXEC) ? CHROME_EXEC : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      colorScheme: 'light',
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        report.consoleErrors.push({ text: msg.text(), url: page.url() });
      }
    });
    page.on('pageerror', (err) => {
      report.pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.status() === 404) {
        report.network404s.push({ url: res.url(), status: res.status(), pageUrl: page.url() });
      }
    });

    // Initial visit so localStorage origin exists
    await page.goto(`${BASE_URL}/#/`, { waitUntil: 'domcontentloaded' });
    await waitForAppReady(page);

    const captureTargets = [
      {
        name: 'cashflow_analytics_pearl_light',
        route: '/cashflow/analytics',
        appearance: buildAppearancePayload('pearl_light'),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
      },
      {
        name: 'cashflow_analytics_pearl_light_scrolled',
        route: '/cashflow/analytics',
        appearance: buildAppearancePayload('pearl_light'),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
        scrollBottomRatio: 0.55,
      },
      {
        name: 'cashflow_analytics_high_contrast_light',
        route: '/cashflow/analytics',
        appearance: buildAppearancePayload('high_contrast_light'),
        expectedTheme: 'high_contrast_light',
        expectedMode: 'light',
      },
      {
        name: 'cashflow_analytics_titanium_dark',
        route: '/cashflow/analytics',
        appearance: buildAppearancePayload('titanium_dark'),
        expectedTheme: 'titanium_dark',
        expectedMode: 'dark',
      },
      {
        name: 'categories_pearl_light',
        route: '/categories/money-categories',
        appearance: buildAppearancePayload('pearl_light'),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
      },
      {
        name: 'categories_expanded_pearl_light',
        route: '/categories/money-categories',
        appearance: buildAppearancePayload('pearl_light'),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
        expandFirstCategory: true,
      },
      {
        name: 'categories_high_contrast_light',
        route: '/categories/money-categories',
        appearance: buildAppearancePayload('high_contrast_light'),
        expectedTheme: 'high_contrast_light',
        expectedMode: 'light',
      },
      {
        name: 'categories_titanium_dark',
        route: '/categories/money-categories',
        appearance: buildAppearancePayload('titanium_dark'),
        expectedTheme: 'titanium_dark',
        expectedMode: 'dark',
      },
      {
        name: 'home_pearl_light',
        route: '/',
        appearance: buildAppearancePayload('pearl_light'),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
      },
      {
        name: 'home_titanium_dark',
        route: '/',
        appearance: buildAppearancePayload('titanium_dark'),
        expectedTheme: 'titanium_dark',
        expectedMode: 'dark',
      },
      {
        name: 'home_privacy_pearl_light',
        route: '/',
        appearance: buildAppearancePayload('pearl_light', { privacyMode: true }),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
      },
      {
        name: 'cashflow_analytics_custom_red_pearl_light',
        route: '/cashflow/analytics',
        appearance: buildAppearancePayload('pearl_light', {
          accentPreset: 'custom',
          customAccentHex: '#dc2626',
        }),
        expectedTheme: 'pearl_light',
        expectedMode: 'light',
      },
    ];

    for (const target of captureTargets) {
      const state = await applyThemeAndReload(
        page,
        target.route,
        target.appearance,
        target.expectedTheme
      );

      if (state.datasetThemeMode !== target.expectedMode) {
        throw new Error(`Expected mode ${target.expectedMode} for ${target.name}, got ${state.datasetThemeMode}`);
      }
      if (target.expectedMode === 'light' && (state.bodyBgLuminance ?? 0) < 0.65) {
        throw new Error(`Light theme ${target.name} rendered dark body background! lum=${state.bodyBgLuminance} bg=${state.bodyBg}`);
      }
      if (target.expectedMode === 'dark' && (state.bodyBgLuminance ?? 1) > 0.25) {
        throw new Error(`Dark theme ${target.name} rendered light body background! lum=${state.bodyBgLuminance} bg=${state.bodyBg}`);
      }

      if (target.expandFirstCategory) {
        const hierBtn = page.getByRole('button', { name: 'Hierarchical' }).first();
        if (await hierBtn.count()) {
          await hierBtn.click().catch(() => {});
          await page.waitForTimeout(400);
        }
        await page.evaluate(() => {
          const el = document.querySelector('main')?.parentElement || document.scrollingElement;
          if (el) el.scrollTop = 260;
          window.scrollTo(0, 260);
        });
        await page.waitForTimeout(250);
      } else if (target.scrollBottomRatio) {
        await page.evaluate((ratio) => {
          const el = document.querySelector('main')?.parentElement || document.scrollingElement;
          if (el) el.scrollTop = Math.floor(el.scrollHeight * ratio);
          window.scrollTo(0, Math.floor(document.body.scrollHeight * ratio));
        }, target.scrollBottomRatio);
        await page.waitForTimeout(350);
      } else {
        await page.evaluate(() => {
          const el = document.querySelector('main')?.parentElement || document.scrollingElement;
          if (el) el.scrollTop = 0;
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(200);
      }

      const filePath = path.join(OUT_DIR, `${target.name}.png`);
      await page.screenshot({ path: filePath, fullPage: false });

      report.captures.push({
        name: target.name,
        file: `docs/ui18-evidence/${target.name}.png`,
        route: target.route,
        datasetTheme: state.datasetTheme,
        datasetThemeMode: state.datasetThemeMode,
        bodyBg: state.bodyBg,
        bodyColor: state.bodyColor,
        bodyBgLuminance: state.bodyBgLuminance,
        bodyTextContrast: state.bodyTextContrast,
        headingText: state.headingText,
        overflowPx: state.overflowPx,
      });
    }

    // All 9 themes verification matrix on /cashflow/analytics
    for (const t of ALL_THEMES) {
      const state = await applyThemeAndReload(
        page,
        '/cashflow/analytics',
        buildAppearancePayload(t.id),
        t.id
      );
      report.themeMatrix.push({
        themeId: t.id,
        expectedMode: t.mode,
        actualTheme: state.datasetTheme,
        actualMode: state.datasetThemeMode,
        bodyBg: state.bodyBg,
        bodyColor: state.bodyColor,
        bodyBgLuminance: state.bodyBgLuminance,
        bodyTextContrast: state.bodyTextContrast,
        pass:
          state.datasetTheme === t.id &&
          state.datasetThemeMode === t.mode &&
          (state.bodyTextContrast ?? 0) >= 4.5,
      });
    }

    // System mode verification (light + dark)
    for (const scheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: scheme });
      const expected = scheme === 'light' ? 'pearl_light' : 'titanium_dark';
      const state = await applyThemeAndReload(
        page,
        '/cashflow/analytics',
        buildAppearancePayload('system'),
        expected
      );
      report.systemModeCheck.push({
        osScheme: scheme,
        actualTheme: state.datasetTheme,
        actualMode: state.datasetThemeMode,
        bodyBg: state.bodyBg,
        bodyBgLuminance: state.bodyBgLuminance,
        pass: state.datasetThemeMode === scheme,
      });
    }

    // Responsive 9-width matrix on both screenshot regression routes in pearl_light
    await page.emulateMedia({ colorScheme: 'light' });
    for (const route of ['/cashflow/analytics', '/categories/money-categories']) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        const state = await applyThemeAndReload(
          page,
          route,
          buildAppearancePayload('pearl_light'),
          'pearl_light'
        );
        report.responsiveMatrix.push({
          route,
          width,
          scrollWidth: state.scrollWidth,
          overflowPx: state.overflowPx,
          pass: state.overflowPx <= 1,
        });
      }
    }

    fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));

    console.log('UI18_EVIDENCE_SUMMARY', JSON.stringify({
      captures: report.captures.length,
      themesPassed: report.themeMatrix.filter((x) => x.pass).length + '/' + report.themeMatrix.length,
      systemPassed: report.systemModeCheck.filter((x) => x.pass).length + '/' + report.systemModeCheck.length,
      responsivePassed: report.responsiveMatrix.filter((x) => x.pass).length + '/' + report.responsiveMatrix.length,
      responsiveOverflows: report.responsiveMatrix.filter((x) => !x.pass),
      network404s: report.network404s,
      consoleErrors: report.consoleErrors.length,
      pageErrors: report.pageErrors,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('UI18_EVIDENCE_FAILED', err);
  process.exit(1);
});
