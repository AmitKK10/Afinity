import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const DIST_DIR = path.resolve('dist');
const OUT_DIR = path.resolve('docs/v3-evidence');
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
  { name: 'mobile_320_dark', width: 320, height: 640 },
  { name: 'mobile_360_dark', width: 360, height: 740 },
  { name: 'mobile_375_dark', width: 375, height: 812 },
  { name: 'mobile_390_dark', width: 390, height: 844 },
  { name: 'mobile_412_dark', width: 412, height: 915 },
  { name: 'mobile_430_dark', width: 430, height: 932 },
  { name: 'tablet_768_dark', width: 768, height: 1024 },
  { name: 'desktop_1280_dark', width: 1280, height: 800 },
  { name: 'desktop_1440_dark', width: 1440, height: 900 },
];

async function setAppearanceAndReload(page, url, opts) {
  await page.evaluate((appearanceOpts) => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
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
      enableAnimations: true,
      numberDisplayMode: 'exact',
      numberingSystem: 'indian',
      numberDecimals: 'auto',
      showChartGrid: true,
      showChartLegend: true,
    };
    localStorage.setItem('afinity_appearance', JSON.stringify(appearance));
    localStorage.setItem('afinity_theme', appearanceOpts.themeId === 'pearl_light' ? 'light' : appearanceOpts.themeId === 'high_contrast_light' ? 'light_contrast' : appearanceOpts.themeId);
  }, opts);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
}

const { server, url } = await startServer();
const browser = await chromium.launch({ headless: true });

const report = {
  timestamp: new Date().toISOString(),
  viewports: [],
  themes: [],
  fontsLoaded: [],
  consoleErrors: [],
  pageErrors: [],
  textChecks: {},
  screenshots: [],
};

try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await context.addInitScript(() => {
    localStorage.setItem('afinity_onboarding_completed', 'true');
  });
  const page = await context.newPage();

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

  await page.goto(`${url}/#/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  // Check fonts & text integrity
  const fontFamilies = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(new Set([...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family)));
  });
  report.fontsLoaded = fontFamilies;

  const bodyText = await page.evaluate(() => document.body.innerText);
  report.textChecks = {
    hasDoubleRupee: bodyText.includes('₹₹'),
    hasNaN: /\bNaN\b/.test(bodyText),
    hasUndefined: /\bundefined\b/.test(bodyText),
    hasNetWorthLabel: /Net Worth/i.test(bodyText),
  };

  // 1. All 9 viewports overflow audit + screenshots (default dark Private Obsidian)
  await setAppearanceAndReload(page, url, { themeId: 'titanium_dark', effectIntensity: 'premium' });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(350);
    const dims = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      scrollHeight: document.documentElement.scrollHeight,
    }));
    const overflow = dims.scrollWidth > dims.innerWidth;
    const filename = `${vp.name}.png`;
    await page.screenshot({ path: path.join(OUT_DIR, filename), fullPage: false });
    report.viewports.push({ ...vp, ...dims, overflow, screenshot: filename });
    report.screenshots.push(filename);
  }

  // 2. Full-page Home captures (390 dark, 390 light, 1440 light)
  await page.setViewportSize({ width: 390, height: 844 });
  await setAppearanceAndReload(page, url, { themeId: 'titanium_dark', effectIntensity: 'premium' });
  await page.screenshot({ path: path.join(OUT_DIR, 'home_full_390_dark.png'), fullPage: true });
  report.screenshots.push('home_full_390_dark.png');

  // Key sections on 390px dark
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'section_hero_390.png'), fullPage: false });
  report.screenshots.push('section_hero_390.png');

  await page.evaluate(() => window.scrollTo(0, 620));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'section_daily_overview_390.png'), fullPage: false });
  report.screenshots.push('section_daily_overview_390.png');

  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'section_investments_credit_390.png'), fullPage: false });
  report.screenshots.push('section_investments_credit_390.png');

  await page.evaluate(() => window.scrollTo(0, 2200));
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(OUT_DIR, 'section_upcoming_390.png'), fullPage: false });
  report.screenshots.push('section_upcoming_390.png');

  // 3. Overlays: Quick Action Center & More Menu
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(250);
  const quickBtn = page.locator('#bottom-nav-quick-update-btn');
  if (await quickBtn.count() > 0) {
    await quickBtn.click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, 'overlay_quick_actions_390.png'), fullPage: false });
    report.screenshots.push('overlay_quick_actions_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }

  const menuBtn = page.locator('#top-header-menu-btn');
  if (await menuBtn.count() > 0) {
    await menuBtn.click();
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT_DIR, 'overlay_more_menu_390.png'), fullPage: false });
    report.screenshots.push('overlay_more_menu_390.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }

  // 4. Effects: Premium vs Cinematic
  await setAppearanceAndReload(page, url, { themeId: 'titanium_dark', effectIntensity: 'premium' });
  await page.screenshot({ path: path.join(OUT_DIR, 'effect_premium_390.png'), fullPage: false });
  report.screenshots.push('effect_premium_390.png');

  await setAppearanceAndReload(page, url, { themeId: 'titanium_dark', effectIntensity: 'cinematic' });
  await page.screenshot({ path: path.join(OUT_DIR, 'effect_cinematic_390.png'), fullPage: false });
  report.screenshots.push('effect_cinematic_390.png');

  // 5. All 9 themes at 390px
  for (const themeId of THEMES) {
    await setAppearanceAndReload(page, url, { themeId, effectIntensity: 'premium' });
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

  // 6. Full-page Light 390 + Desktop 1440 Light
  await setAppearanceAndReload(page, url, { themeId: 'pearl_light', effectIntensity: 'premium' });
  await page.screenshot({ path: path.join(OUT_DIR, 'home_full_390_light.png'), fullPage: true });
  report.screenshots.push('home_full_390_light.png');

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, 'home_desktop_1440_light.png'), fullPage: false });
  report.screenshots.push('home_desktop_1440_light.png');

  fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    totalScreenshots: report.screenshots.length,
    overflowCount: report.viewports.filter((v) => v.overflow).length,
    viewports: report.viewports.map((v) => `${v.name}:${v.scrollWidth}/${v.innerWidth}${v.overflow ? ' OVERFLOW' : ' OK'}`),
    fontsLoaded: report.fontsLoaded,
    textChecks: report.textChecks,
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
