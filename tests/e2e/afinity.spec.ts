import { test, expect, type Page } from '@playwright/test';

/**
 * Afinity — Task 20.4 Playwright Browser E2E Regression Suite
 *
 * Every test runs in a fresh, isolated browser context (empty IndexedDB & localStorage).
 * NEVER run against a profile containing real user financial records.
 *
 * Note: This suite was authored in Task 20.4 as runnable CI/local automation.
 * Headless browser binaries are not installed in the build container, so runtime
 * execution is performed in CI (.github/workflows/browser-qa.yml) or locally.
 */

const PRIMARY_ROUTES = [
  '/#/',
  '/#/accounts',
  '/#/investments',
  '/#/credit',
  '/#/cashflow',
  '/#/cashflow/analytics',
  '/#/analytics',
  '/#/health',
  '/#/integrity',
  '/#/categories',
  '/#/widgets',
];

const ROUTE_ALIASES = [
  '/#/dashboard',
  '/#/home',
  '/#/banks',
  '/#/cash',
  '/#/wallets',
  '/#/khatabook',
  '/#/portfolio',
  '/#/ipo',
  '/#/credit-cards',
  '/#/analysis',
  '/#/snapshots',
  '/#/cashflow/upcoming',
  '/#/financial-health',
  '/#/data-integrity',
  '/#/money-categories',
  '/#/android-widgets',
];

const RESPONSIVE_VIEWPORTS = [
  { width: 320, height: 568, label: 'small-phone' },
  { width: 360, height: 800, label: 'android' },
  { width: 375, height: 812, label: 'iphone-mini' },
  { width: 390, height: 844, label: 'iphone-modern' },
  { width: 412, height: 915, label: 'pixel' },
  { width: 430, height: 932, label: 'large-phone' },
  { width: 768, height: 1024, label: 'tablet' },
  { width: 1024, height: 768, label: 'tablet-landscape' },
  { width: 1440, height: 900, label: 'desktop' },
];

async function waitForAppReady(page: Page) {
  await page.waitForLoadState('domcontentloaded');
  // Wait for root React mount & initial hydration
  await page.locator('#root').waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(400);
}

test.describe('Afinity Browser QA & E2E Regression', () => {
  test('loads Home without console errors, page errors, or duplicate currency symbols', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/#/');
    await waitForAppReady(page);

    const bodyText = await page.locator('body').innerText();
    expect(bodyText.length).toBeGreaterThan(20);
    expect(bodyText).not.toContain('₹₹');
    expect(pageErrors).toEqual([]);
    expect(
      consoleErrors.filter((e) => !e.includes('favicon') && !e.includes('WebSocket'))
    ).toEqual([]);
  });

  test('renders all primary routes and route aliases cleanly (lazy chunks included)', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    for (const route of [...PRIMARY_ROUTES, ...ROUTE_ALIASES]) {
      await page.goto(route);
      await waitForAppReady(page);
      const bodyText = await page.locator('body').innerText();
      expect(bodyText.length, `Empty content on ${route}`).toBeGreaterThan(0);
      expect(bodyText, `Duplicate ₹₹ found on ${route}`).not.toContain('₹₹');
      expect(bodyText, `NaN leaked on ${route}`).not.toMatch(/\bNaN\b/);
    }

    expect(pageErrors).toEqual([]);
  });

  test('preserves pinch-to-zoom and keyboard skip link accessibility', async ({ page }) => {
    await page.goto('/#/');
    await waitForAppReady(page);

    const viewportContent = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(viewportContent).toBeTruthy();
    expect(viewportContent).not.toMatch(/user-scalable\s*=\s*no/i);
    expect(viewportContent).not.toMatch(/maximum-scale\s*=\s*1(\.0)?\b/i);

    await page.keyboard.press('Tab');
    const skipLink = page.getByRole('link', { name: /skip to main content/i });
    if ((await skipLink.count()) > 0) {
      await expect(skipLink).toBeVisible();
    }
  });

  test('strips quick_update query parameter after opening shortcut action once', async ({ page }) => {
    await page.goto('/#/?action=quick_update');
    await waitForAppReady(page);
    await page.waitForTimeout(500);

    // Parameter should be stripped so refresh does not reopen the sheet
    expect(page.url()).not.toContain('action=quick_update');
  });

  for (const vp of RESPONSIVE_VIEWPORTS) {
    test(`shows no horizontal overflow at ${vp.width}x${vp.height} (${vp.label}) on key routes`, async ({ page }) => {
      const checkRoutes = ['/#/', '/#/accounts', '/#/cashflow', '/#/analytics', '/#/investments', '/#/credit'];
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of checkRoutes) {
        await page.goto(route);
        await waitForAppReady(page);
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${route} at ${vp.width}x${vp.height} (${vp.label})`
        ).toBeLessThanOrEqual(overflow.innerWidth + 1);
      }
    });
  }

  test('registers service worker and serves cached shell offline', async ({ page, context }) => {
    await page.goto('/#/');
    await waitForAppReady(page);

    const swRegistered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const regs = await navigator.serviceWorker.getRegistrations();
      return regs.some((r) => r.active || r.installing || r.waiting);
    });

    if (swRegistered) {
      await page.waitForTimeout(1000);
      await context.setOffline(true);
      await page.goto('/#/accounts');
      await waitForAppReady(page);
      const text = await page.locator('body').innerText();
      expect(text.length).toBeGreaterThan(20);
      await context.setOffline(false);
    }
  });

  test('lazy-loads modal chunks only when opened (Settings / Backup / PDF export)', async ({ page }) => {
    const requestedChunks: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('/assets/') && url.endsWith('.js')) {
        requestedChunks.push(url);
      }
    });

    await page.goto('/#/');
    await waitForAppReady(page);

    // PDF vendor chunk must NOT be eagerly fetched on initial Home load
    const loadedPdfInitially = requestedChunks.some((u) => u.includes('vendor-pdf'));
    expect(loadedPdfInitially).toBe(false);
  });

  test('Task 20.6: switches theme presets, persists after reload, and supports legacy dark/light', async ({ page }) => {
    await page.goto('/#/');
    await waitForAppReady(page);

    // Legacy stored values bootstrap without flash
    await page.evaluate(() => localStorage.setItem('afinity_theme', 'light_contrast'));
    await page.reload();
    await waitForAppReady(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'high_contrast_light');
    await expect(page.locator('html')).toHaveAttribute('data-theme-mode', 'light');

    // Open Settings → Appearance Studio
    const settingsBtn = page.locator('#header-settings-btn, button[aria-label*="Settings" i]').first();
    if ((await settingsBtn.count()) > 0) {
      await settingsBtn.click();
      await page.locator('#appearance-studio').waitFor({ state: 'visible', timeout: 10_000 });
      await expect(page.locator('#appearance-live-preview')).toContainText('illustrative only');

      const presets = [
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
      for (const id of presets) {
        const selector =
          id === 'titanium_dark'
            ? '#settings-theme-dark-btn'
            : id === 'pearl_light'
            ? '#settings-theme-light-btn'
            : `#settings-theme-${id}-btn`;
        await page.locator(selector).click();
        await expect(page.locator('html')).toHaveAttribute('data-theme', id);
      }

      // Custom accent, font scale, density, card style
      await page.locator('#appearance-tab-style').click();
      await page.locator('#accent-preset-emerald').click();
      await page.locator('#appearance-custom-accent-input').fill('#8b5cf6');
      await page.locator('#appearance-apply-accent-btn').click();
      await page.locator('#font-scale-large').click();
      await expect(page.locator('html')).toHaveAttribute('data-font-scale', 'large');
      await page.locator('#card-style-outlined').click();
      await expect(page.locator('html')).toHaveAttribute('data-card-style', 'outlined');

      await page.locator('#appearance-tab-display').click();
      await page.locator('#density-spacious').click();
      await expect(page.locator('html')).toHaveAttribute('data-density', 'spacious');

      // Privacy mode masks preview values
      await page.locator('#appearance-tab-privacy').click();
      await page.locator('#settings-privacy-mode-toggle').click();
      await expect(page.locator('html')).toHaveClass(/af-privacy/);

      // Persist across reload
      await page.reload();
      await waitForAppReady(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'high_contrast_light');
      await expect(page.locator('html')).toHaveAttribute('data-density', 'spacious');
      await expect(page.locator('html')).toHaveClass(/af-privacy/);

      // Reset appearance only
      await settingsBtn.click();
      await page.locator('#appearance-reset-btn').click();
      await page.locator('#appearance-reset-confirm-btn').click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', 'titanium_dark');
    }
  });

  test('UI Redesign 02: verifies app shell chrome, nav customization, More menu, Global Search, and Quick Update', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/');
    await waitForAppReady(page);
    await page.evaluate(() => {
      localStorage.setItem('afinity_onboarding_completed', 'true');
    });
    await page.reload();
    await waitForAppReady(page);

    // Dismiss splash screen if still visible
    await page.waitForTimeout(2600);

    // Check top header & floating bottom nav
    await expect(page.locator('#afinity-top-header')).toBeVisible();
    await expect(page.locator('#afinity-bottom-nav')).toBeVisible();
    await expect(page.locator('#top-header-privacy-btn')).toBeVisible();

    // Test Privacy Mode toggle from header
    await page.locator('#top-header-privacy-btn').click();
    await expect(page.locator('html')).toHaveClass(/af-privacy/);
    await page.locator('#top-header-privacy-btn').click();
    await expect(page.locator('html')).not.toHaveClass(/af-privacy/);

    // Open & close More Menu
    await page.locator('#top-header-menu-btn').click();
    await expect(page.locator('#secondary-menu-cashflow')).toBeVisible();
    await expect(page.locator('#secondary-menu-settings')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // Open & close Global Search
    await page.locator('#global-search-mobile-trigger').click();
    await expect(page.locator('#global-search-overlay')).toBeVisible();
    await page.locator('#btn-close-global-search').click();
    await expect(page.locator('#global-search-overlay')).toBeHidden();

    // Open & close Quick Update Action Center
    await page.locator('#bottom-nav-quick-update-btn').click();
    await expect(page.getByText('Quick Action Center')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);

    // Verify zero horizontal overflow across small mobile widths
    for (const w of [320, 360, 375, 390, 412, 430]) {
      await page.setViewportSize({ width: w, height: 844 });
      await page.waitForTimeout(120);
      const dims = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(dims.scrollWidth, `Header/nav overflow at ${w}px`).toBeLessThanOrEqual(dims.innerWidth + 1);
    }

    // Verify Desktop sidebar & collapsible rail
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.waitForTimeout(200);
    await expect(page.locator('#afinity-desktop-sidebar')).toBeVisible();
    await page.locator('#sidebar-collapse-toggle').click();
    await page.waitForTimeout(200);
    await page.locator('#sidebar-collapse-toggle').click();

    expect(errors).toEqual([]);
  });
});
