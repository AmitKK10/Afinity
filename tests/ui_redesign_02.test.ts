import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_SUPPORTED_ROUTES,
  MOBILE_PRIMARY_NAV,
  MORE_MENU_GROUPS,
  SIDEBAR_GROUPS,
  getPageMeta,
  isRouteActive,
} from '../src/utils/navigationConfig';
import {
  DEFAULT_APPEARANCE_PREFERENCES,
  NAVIGATION_STYLE_OPTIONS,
  sanitizeAppearancePreferences,
} from '../src/services/themeEngine';
import {
  inferToastTone,
  sanitizeToastMessage,
} from '../src/components/ui/Toast';
import { SECONDARY_NAV_ITEMS } from '../src/utils/constants';

const ROOT = process.cwd();

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('UI Redesign 02: all supported routes are registered in App.tsx and mapped in getPageMeta', () => {
  const appSrc = readSrc('src/App.tsx');

  for (const route of ALL_SUPPORTED_ROUTES) {
    assert.ok(
      appSrc.includes(`path="${route}"`),
      `App.tsx is missing route registration for "${route}"`
    );
    const meta = getPageMeta(route);
    assert.ok(meta.title.length > 0, `getPageMeta("${route}") returned empty title`);
    assert.ok(meta.shortTitle.length > 0, `getPageMeta("${route}") returned empty shortTitle`);
    assert.ok(meta.subtitle.length > 0, `getPageMeta("${route}") returned empty subtitle`);
  }
});

test('UI Redesign 02: route alias resolution works accurately across BottomNav and DesktopSidebar', () => {
  const home = MOBILE_PRIMARY_NAV.find((i) => i.key === 'home')!;
  assert.equal(isRouteActive('/', home.matchPaths), true);
  assert.equal(isRouteActive('', home.matchPaths), true);
  assert.equal(isRouteActive('/dashboard', home.matchPaths), true);
  assert.equal(isRouteActive('/home', home.matchPaths), true);
  assert.equal(isRouteActive('/accounts', home.matchPaths), false);

  const accounts = MOBILE_PRIMARY_NAV.find((i) => i.key === 'accounts')!;
  for (const alias of ['/accounts', '/banks', '/cash', '/cash-denominations', '/wallets', '/khatabook', '/dues-receivables']) {
    assert.equal(isRouteActive(alias, accounts.matchPaths), true, `Expected ${alias} to activate Accounts`);
  }

  const invest = MOBILE_PRIMARY_NAV.find((i) => i.key === 'investments')!;
  for (const alias of ['/investments', '/portfolio', '/ipo', '/ipo-tracker']) {
    assert.equal(isRouteActive(alias, invest.matchPaths), true, `Expected ${alias} to activate Investments`);
  }

  const credit = MOBILE_PRIMARY_NAV.find((i) => i.key === 'credit')!;
  for (const alias of ['/credit', '/credit-cards', '/creditcards']) {
    assert.equal(isRouteActive(alias, credit.matchPaths), true, `Expected ${alias} to activate Credit`);
  }

  const sidebarItems = SIDEBAR_GROUPS.flatMap((g) => g.items);
  assert.ok(sidebarItems.some((i) => i.key === 'analysis' && isRouteActive('/snapshots', i.matchPaths)));
  assert.ok(sidebarItems.some((i) => i.key === 'health' && isRouteActive('/insights', i.matchPaths)));
  assert.ok(sidebarItems.some((i) => i.key === 'integrity' && isRouteActive('/reconciliation', i.matchPaths)));
});

test('UI Redesign 02: MORE_MENU_GROUPS preserves every original secondary navigation item key', () => {
  const groupedKeys = new Set(MORE_MENU_GROUPS.flatMap((g) => g.items.map((i) => i.key)));
  assert.equal(groupedKeys.size, 17, 'Expected all 16 original secondary navigation modules plus Developer Profile in MORE_MENU_GROUPS');
  assert.ok(groupedKeys.has('developer'), 'Expected Developer Profile entry in MORE_MENU_GROUPS');

  for (const item of SECONDARY_NAV_ITEMS) {
    assert.ok(
      groupedKeys.has(item.key),
      `MORE_MENU_GROUPS is missing secondary nav item "${item.key}"`
    );
  }
});

test('UI Redesign 02: navigationStyle and showNavLabels validate, default, and sanitize cleanly', () => {
  assert.equal(DEFAULT_APPEARANCE_PREFERENCES.navigationStyle, 'floating');
  assert.equal(DEFAULT_APPEARANCE_PREFERENCES.showNavLabels, true);
  assert.deepEqual(
    NAVIGATION_STYLE_OPTIONS.map((o) => o.id),
    ['classic', 'floating', 'elevated', 'compact']
  );

  for (const style of ['classic', 'floating', 'elevated', 'compact'] as const) {
    const sanitized = sanitizeAppearancePreferences({ navigationStyle: style, showNavLabels: false });
    assert.equal(sanitized.navigationStyle, style);
    assert.equal(sanitized.showNavLabels, false);
  }

  const invalid = sanitizeAppearancePreferences({
    navigationStyle: 'orbital_mega_bar' as never,
    showNavLabels: 'yes' as never,
  });
  assert.equal(invalid.navigationStyle, 'floating');
  assert.equal(invalid.showNavLabels, true);
});

test('UI Redesign 02: Toast helpers infer semantic tones and mask rupee amounts under Privacy Mode', () => {
  assert.equal(inferToastTone('✓ Balance updated to ₹45,000'), 'success');
  assert.equal(inferToastTone('Failed to sync live prices'), 'error');
  assert.equal(inferToastTone('Please wait for the active backup to finish'), 'warning');
  assert.equal(inferToastTone('Loaded cached summary'), 'info');

  const raw = '✓ Bank balance updated to ₹1,24,500.50 (was ₹98,000)';
  assert.equal(sanitizeToastMessage(raw, false), raw);
  const masked = sanitizeToastMessage(raw, true);
  assert.ok(!masked.includes('1,24,500'), 'Expected primary balance to be masked');
  assert.ok(!masked.includes('98,000'), 'Expected secondary balance to be masked');
  assert.ok(masked.includes('•••••'), 'Expected privacy mask placeholder');
});

test('UI Redesign 02: migrated shell components contain zero hardcoded dark backgrounds and enforce data-ui-v2', () => {
  const shellFiles = [
    'src/components/navigation/TopHeader.tsx',
    'src/components/navigation/BottomNav.tsx',
    'src/components/navigation/DesktopSidebar.tsx',
    'src/components/navigation/SecondaryMenuSheet.tsx',
    'src/components/navigation/GlobalSearchBar.tsx',
    'src/components/financial/QuickUpdateSheet.tsx',
    'src/components/pwa/PwaInstallBanner.tsx',
    'src/components/brand/AfinityLogo.tsx',
    'src/components/ui/Toast.tsx',
  ];

  const forbiddenPatterns = [
    'bg-[#0',
    'bg-[#1',
    'bg-slate-950',
    'bg-slate-900',
    'bg-slate-800',
    'from-[#1',
    'from-[#0',
  ];

  for (const rel of shellFiles) {
    const src = readSrc(rel);
    assert.ok(src.includes('data-ui-v2'), `${rel} must opt into V2 with data-ui-v2`);
    for (const pat of forbiddenPatterns) {
      assert.ok(
        !src.includes(pat),
        `${rel} still contains hardcoded dark background pattern "${pat}"`
      );
    }
  }
});

test('UI Redesign 02: animated shell components respect reduced motion / canAnimate guards', () => {
  const animatedShellFiles = [
    'src/components/navigation/BottomNav.tsx',
    'src/components/navigation/DesktopSidebar.tsx',
    'src/components/ui/Toast.tsx',
    'src/App.tsx',
  ];

  for (const rel of animatedShellFiles) {
    const src = readSrc(rel);
    assert.ok(
      src.includes('canAnimate'),
      `${rel} must check canAnimate from useMotionConfig()`
    );
    assert.ok(
      !src.includes("from 'framer-motion'"),
      `${rel} must import from 'motion/react', not 'framer-motion'`
    );
  }
});
