/**
 * AFINITY — UI 19 Permanent Regression Suite
 * Startup Experience, Theme-Aware Boot Shell, Splash Readiness & Reduced Motion,
 * Locked-Vault Protection, Service Worker Cache Safety, Cashflow Header Layout,
 * PWA Icons Consistency, Developer Attribution, Custom Accent Safety,
 * and Credit Card Artwork Identity Matching.
 */

import 'fake-indexeddb/auto';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  THEME_REGISTRY,
  LAUNCH_MODE_OPTIONS,
  DEFAULT_APPEARANCE_PREFERENCES,
  normalizeThemeId,
  sanitizeAppearancePreferences,
  getThemeDefinition,
  resolveAccentColors,
} from '../src/services/themeEngine';
import { DEVELOPER_PROFILE } from '../src/config/developerProfile';
import { CARD_DESIGN_CATALOG } from '../src/features/credit-card-artwork/cardDesignCatalog';
import { db } from '../src/services/db';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

describe('UI 19 — Startup Experience, Branding & Final Visual Corrections', () => {
  it('provides an immediate theme-aware pre-mount boot shell without hardcoded class="dark"', () => {
    const html = read('index.html');
    // Must not hardcode class="dark" before synchronous hydration
    assert.equal(/<html[^>]*class="dark"/.test(html), false);
    assert.ok(html.includes('data-booting="true"'));
    // Pre-mount boot shell matching authoritative Afinity diamond crest
    assert.ok(html.includes('id="afinity-boot-shell"'));
    assert.ok(html.includes('M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z'));
    assert.ok(html.includes('M11.75 24.5L18 10.25L24.25 24.5'));
    assert.ok(html.includes('M13.9 20.4H22.1'));
    assert.ok(html.includes('Developed &amp; Maintained by'));
    assert.ok(html.includes('Amit Kiran Kar'));
    // Hydrates all 9 canonical themes + system + customAccentHex + launchMode + boot marks
    for (const presetId of Object.keys(THEME_REGISTRY)) {
      assert.ok(html.includes(presetId), `index.html early hydration must cover theme ${presetId}`);
    }
    assert.ok(html.includes('customAccentHex'));
    assert.ok(html.includes('__AFINITY_BOOT_MARKS__'));
    assert.ok(html.includes("if (t === 'dark' || t === 'titanium' || t === 'midnight' || t === 'midnight_dark'"));
  });

  it('normalizes legacy theme identifiers including midnight_dark accurately', () => {
    assert.equal(normalizeThemeId('midnight_dark'), 'titanium_dark');
    assert.equal(normalizeThemeId('amoled'), 'midnight_amoled');
    assert.equal(normalizeThemeId('light'), 'pearl_light');
    assert.equal(normalizeThemeId('high_contrast'), 'high_contrast_light');
    assert.equal(normalizeThemeId('sapphire'), 'royal_sapphire');
    assert.equal(normalizeThemeId('emerald'), 'emerald_wealth');
    assert.equal(normalizeThemeId('gold'), 'luxury_gold');
    assert.equal(normalizeThemeId('graphite'), 'graphite_silver');
    assert.equal(normalizeThemeId('aurora'), 'aurora_violet');
    assert.equal(normalizeThemeId('system'), 'system');
    assert.equal(normalizeThemeId('unknown_value'), 'titanium_dark');

    // Light and AMOLED modes resolve truthfully
    assert.equal(getThemeDefinition('pearl_light', 'dark').mode, 'light');
    assert.equal(getThemeDefinition('high_contrast_light', 'dark').mode, 'light');
    assert.equal(getThemeDefinition('midnight_amoled', 'light').tokens.bgBase, '#000000');
  });

  it('preserves all 4 splash modes, default cinematic mode, and reduced-motion safeguards', () => {
    assert.equal(DEFAULT_APPEARANCE_PREFERENCES.launchMode, 'cinematic');
    const ids = LAUNCH_MODE_OPTIONS.map((m) => m.id);
    assert.deepEqual(ids, ['cinematic', 'signature', 'minimal', 'instant']);
    for (const mode of ids) {
      assert.equal(sanitizeAppearancePreferences({ launchMode: mode }).launchMode, mode);
    }

    const splash = read('src/components/splash/SplashScreen.tsx');
    const css = read('src/index.css');
    assert.ok(splash.includes('prefers-reduced-motion'));
    assert.ok(splash.includes('data-animations'));
    assert.ok(splash.includes('__AFINITY_BOOT_MARKS__'));
    assert.ok(splash.includes('Finalizing local financial vault'));
    assert.ok(splash.includes('DEVELOPER_PROFILE.attributionLabel'));
    assert.ok(splash.includes('DEVELOPER_PROFILE.name'));
    // Crest no longer starts at invisible opacity: 0
    assert.equal(/\.af-splash-crest\s*\{[^}]*opacity:\s*0\s*;/.test(css), false);
    assert.ok(css.includes('html[data-booting="true"] body'));
  });

  it('protects locked vaults from mounting private financial route content behind lock screen', () => {
    const app = read('src/App.tsx');
    assert.ok(app.includes('<PasscodeLockScreen />'));
    assert.ok(app.includes('isLocked ? ('));
    assert.ok(app.includes('isReady={!isLoading || Boolean(loadError)}'));
    assert.ok(app.includes('data-booting'));
    assert.ok(app.includes('VaultLoadError'));
    // Splash initializes once on mount (never re-triggered by route changes)
    assert.ok(app.includes('useState<boolean>(true)'));
    assert.equal(/setShowSplash\(true\)/.test(app), false);
  });

  it('preserves service worker cache safety and bumps shell cache safely without touching IndexedDB', () => {
    const sw = read('public/sw.js');
    assert.ok(sw.includes("const CACHE_PREFIX = 'afinity-vault-';"));
    const cacheMatch = sw.match(/const CACHE_NAME = `\$\{CACHE_PREFIX\}v(\d+)`;/);
    assert.ok(cacheMatch && Number(cacheMatch[1]) >= 8, 'SW cache version must be v8 or higher for REL 01.1');
    const swCode = sw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    assert.equal(swCode.includes('indexedDB'), false);
    assert.equal(swCode.includes('localStorage'), false);
    // Preserve icon query versioning
    assert.ok(sw.includes('/pwa-192x192.png?v=v3-18.1'));
    assert.ok(sw.includes('/pwa-512x512.png?v=v3-18.1'));
    assert.ok(sw.includes('/apple-touch-icon.png?v=v3-18.1'));

    // Behavioral verification: execute actual SW helper functions in an isolated mock scope
    const vmFn = new Function(
      'self',
      'URL',
      `${sw}\nreturn { isCacheableResponse, isImmutableHashedAppAsset, isSensitiveFinancialRequest, isApiOrDevServerPath };`
    );
    const helpers = vmFn(
      {
        location: { origin: 'https://afinity-kappa.vercel.app' },
        addEventListener: () => {},
        skipWaiting: () => {},
        clients: { claim: () => {} },
      },
      URL
    );

    const makeRes = (headers: Record<string, string> = {}, status = 200, type = 'basic') => ({
      status,
      type,
      headers: {
        get: (k: string) => headers[String(k).toLowerCase()] ?? null,
      },
    });
    const makeReq = (pathname: string) => ({ url: `https://afinity-kappa.vercel.app${pathname}` });

    // Safe immutable hashed JS/CSS chunks (even with backup/export in filename) MUST be cacheable
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/assets/backupRestoreService-DG22cuUH.js'),
        makeRes({ 'content-type': 'application/javascript; charset=utf-8' })
      ),
      true
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/assets/PdfExportModal-BZe3oQ1J.js'),
        makeRes({ 'content-type': 'application/javascript; charset=utf-8' })
      ),
      true
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/manifest.json?v=v3-18.1'),
        makeRes({ 'content-type': 'application/json; charset=utf-8' })
      ),
      true
    );

    // Sensitive APIs, backups, exports, attachments, private/no-store & non-manifest JSON MUST NOT be cached
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/api/health'),
        makeRes({ 'content-type': 'application/json' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/api/market-price/stock?symbol=TCS'),
        makeRes({ 'content-type': 'application/json' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/afinity-backup-2027-01-01.json'),
        makeRes({ 'content-type': 'application/json' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/cashflow-export.csv'),
        makeRes({ 'content-type': 'text/csv' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/report.pdf'),
        makeRes({ 'content-type': 'application/pdf' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/assets/backupRestoreService-DG22cuUH.js'),
        makeRes({
          'content-type': 'application/javascript',
          'content-disposition': 'attachment; filename="backup.js"',
        })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/assets/backupRestoreService-DG22cuUH.js'),
        makeRes({ 'content-type': 'application/javascript', 'cache-control': 'private, no-store' })
      ),
      false
    );
    assert.equal(
      helpers.isCacheableResponse(
        makeReq('/assets/data.json'),
        makeRes({ 'content-type': 'application/json' })
      ),
      false
    );
  });

  it('verifies PWA icons, manifest dimensions, and consistent logo geometry', () => {
    const manifest = JSON.parse(read('public/manifest.json'));
    assert.equal(manifest.start_url, '/?source=pwa');
    assert.equal(manifest.scope, '/');
    assert.equal(manifest.background_color, '#110f0d');

    const iconSvg = read('public/icon.svg');
    const logoSvg = read('public/logo.svg');
    const logoTsx = read('src/components/brand/AfinityLogo.tsx');
    for (const src of [iconSvg, logoSvg, logoTsx]) {
      assert.ok(src.includes('M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z'));
      assert.ok(src.includes('M11.75 24.5L18 10.25L24.25 24.5'));
      assert.ok(src.includes('M13.9 20.4H22.1'));
    }

    const pngChecks: Array<[string, number, number]> = [
      ['public/pwa-192x192.png', 192, 192],
      ['public/pwa-512x512.png', 512, 512],
      ['public/pwa-maskable-192x192.png', 192, 192],
      ['public/pwa-maskable-512x512.png', 512, 512],
      ['public/apple-touch-icon.png', 180, 180],
    ];
    for (const [rel, expectedW, expectedH] of pngChecks) {
      const buf = fs.readFileSync(path.resolve(process.cwd(), rel));
      assert.equal(buf.readUInt32BE(16), expectedW, `${rel} width`);
      assert.equal(buf.readUInt32BE(20), expectedH, `${rel} height`);
    }
  });

  it('fixes Cashflow tab strip clipping so Upcoming and Data Center get full horizontal width', () => {
    const cashflow = read('src/pages/Cashflow/CashflowPage.tsx');
    const navMatch = cashflow.match(/<nav[\s\S]*?<\/nav>/);
    assert.ok(navMatch, 'Cashflow primary nav must exist');
    assert.equal(navMatch[0].includes('sm:flex-row sm:items-center justify-between'), false);
    assert.ok(navMatch[0].includes('w-full max-w-full'));
    assert.ok(navMatch[0].includes("id: 'upcoming'"));
    assert.ok(navMatch[0].includes('cashflow-view-${tab.id}-btn'));
    assert.ok(navMatch[0].includes('cashflow-open-data-center-btn'));
  });

  it('preserves Developer Profile attribution, portrait asset, and verified social links', () => {
    assert.equal(DEVELOPER_PROFILE.attributionLine, 'Developed & Maintained by Amit Kiran Kar');
    assert.equal(DEVELOPER_PROFILE.name, 'Amit Kiran Kar');
    assert.ok(fs.existsSync(path.resolve(process.cwd(), 'public/assets/developer/amit-kiran-kar.webp')));
    const ids = DEVELOPER_PROFILE.socialLinks.map((s) => s.id);
    for (const required of ['whatsapp', 'linkedin', 'github', 'youtube', 'instagram', 'facebook']) {
      assert.ok(ids.includes(required as typeof ids[number]), `Missing social platform ${required}`);
    }
  });

  it('handles extreme custom accent hex values safely across light and dark themes', () => {
    const testAccents = ['#ef4444', '#8a5d2e', '#2563eb', '#10b981', '#7c3aed', '#f8fafc', '#0f172a'];
    for (const hex of testAccents) {
      for (const themeId of ['titanium_dark', 'midnight_amoled', 'pearl_light', 'high_contrast_light'] as const) {
        const theme = getThemeDefinition(themeId, 'dark');
        const safe = sanitizeAppearancePreferences({
          themeId,
          accentPreset: 'custom',
          customAccentHex: hex,
        });
        const pair = resolveAccentColors(safe, theme);
        assert.ok(pair.primary && pair.primary.startsWith('#'), `Valid primary accent for ${hex} on ${themeId}`);
        assert.ok(pair.contrastText, `Valid contrastText for ${hex} on ${themeId}`);
      }
    }
  });

  it('preserves verified CC 01 credit card artwork variants and AfinityDB v11 / 20 stores', async () => {
    const ids = new Set(CARD_DESIGN_CATALOG.map((d) => d.id));
    for (const requiredId of [
      'icici_amazon_pay_current',
      'icici_coral_classic',
      'icici_sapphiro_mastercard',
      'icici_rubyx_mastercard',
      'hdfc_swiggy_mastercard_world',
      'hdfc_moneyback_plus_rupay',
      'hdfc_freedom',
      'hdfc_tata_neu_infinity_rupay',
      'sbi_cashback_visa',
      'sbi_phonepe_select_black',
      'sbi_simplyclick_visa',
      'yes_bankbazaar_finbooster',
      'rbl_bankbazaar_savemax_pro',
      'bandhan_ignite',
      'roarbank_rupay',
      'sbm_zet_rupay',
    ]) {
      assert.ok(ids.has(requiredId), `Missing verified card artwork preset ${requiredId}`);
    }

    await db.open();
    assert.equal(db.verno, 11);
    assert.equal(db.tables.length, 20);
    db.close();
  });
});
