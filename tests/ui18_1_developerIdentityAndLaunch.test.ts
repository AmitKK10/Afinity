import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

import { DEVELOPER_PROFILE } from '../src/config/developerProfile.ts';
import {
  DEFAULT_APPEARANCE_PREFERENCES,
  LAUNCH_MODE_OPTIONS,
  sanitizeAppearancePreferences,
} from '../src/services/themeEngine.ts';
import {
  ALL_SUPPORTED_ROUTES,
  MORE_MENU_GROUPS,
  getPageMeta,
} from '../src/utils/navigationConfig.ts';

const ROOT = process.cwd();

function readUtf8(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('UI 18.1: official developer identity metadata matches exact supplied values', () => {
  assert.equal(DEVELOPER_PROFILE.name, 'Amit Kiran Kar');
  assert.equal(DEVELOPER_PROFILE.role, 'Creator, Developer & Maintainer of Afinity');
  assert.equal(DEVELOPER_PROFILE.attributionLine, 'Developed & Maintained by Amit Kiran Kar');
  assert.equal(DEVELOPER_PROFILE.portfolioUrl, 'https://amitkk-portfolio.vercel.app/');
  assert.equal(DEVELOPER_PROFILE.whatsappDisplay, '+91 95635 74862');
  assert.equal(DEVELOPER_PROFILE.whatsappUrl, 'https://wa.me/919563574862');

  const urlsById = Object.fromEntries(DEVELOPER_PROFILE.socialLinks.map((l) => [l.id, l.url]));
  assert.equal(urlsById.whatsapp, 'https://wa.me/919563574862');
  assert.equal(
    urlsById.linkedin,
    'https://www.linkedin.com/in/amit-kiran-kar-975744277?utm_source=share_via&utm_content=profile&utm_medium=member_android'
  );
  assert.equal(urlsById.github, 'https://github.com/AmitKK10');
  assert.equal(urlsById.youtube, 'https://youtube.com/@amitkirankar1007?si=sWScWejegsz45L2z');
  assert.equal(urlsById.instagram, 'https://www.instagram.com/amit_kiran_kar_10');
  assert.equal(urlsById.facebook, 'https://www.facebook.com/Kingsumanamitkirankar10');

  assert.equal(DEVELOPER_PROFILE.socialLinks.length, 6);
  for (const link of DEVELOPER_PROFILE.socialLinks) {
    assert.ok(link.url.startsWith('https://'), `Social link ${link.id} must use HTTPS`);
  }
  assert.ok(DEVELOPER_PROFILE.portfolioUrl.startsWith('https://'), 'Portfolio link must use HTTPS');
});

test('UI 18.1: optimized developer portrait exists as WebP under 100 KB with EXIF stripped', () => {
  const portraitPath = path.join(ROOT, 'public/assets/developer/amit-kiran-kar.webp');
  assert.ok(fs.existsSync(portraitPath), 'Developer WebP portrait must exist');
  const stats = fs.statSync(portraitPath);
  assert.ok(stats.size > 5_000, 'Portrait file must be non-trivial image data');
  assert.ok(stats.size < 100_000, `Portrait must be optimized (<100 KB), got ${stats.size} bytes`);

  const header = fs.readFileSync(portraitPath).subarray(0, 12);
  assert.equal(header.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(header.subarray(8, 12).toString('ascii'), 'WEBP');

  // Verify zero EXIF metadata if ImageMagick identify is present
  try {
    const exifOut = execFileSync('identify', ['-format', '%[EXIF:*]', portraitPath], {
      encoding: 'utf8',
    }).trim();
    assert.equal(exifOut, '', `Portrait should contain zero EXIF tags, got: ${exifOut}`);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code !== 'ENOENT') throw err;
  }
});

test('UI 18.1: authoritative V3 diamond crest app icons replace legacy ribbon icons', () => {
  const iconSvg = readUtf8('public/icon.svg');
  const logoSvg = readUtf8('public/logo.svg');
  const diamondPath = 'M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z';

  for (const [name, svg] of [
    ['public/icon.svg', iconSvg],
    ['public/logo.svg', logoSvg],
  ] as const) {
    assert.ok(svg.includes(diamondPath), `${name} must use authoritative V3 diamond crest geometry`);
    assert.ok(!svg.includes('iconBlueRibbon'), `${name} must not contain legacy blue ribbon gradient`);
    assert.ok(svg.includes('gradientUnits="userSpaceOnUse"'), `${name} crossbar gradient must use userSpaceOnUse`);
  }

  for (const file of [
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-192x192.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
  ]) {
    const abs = path.join(ROOT, file);
    assert.ok(fs.existsSync(abs), `${file} must exist`);
    const buf = fs.readFileSync(abs);
    assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${file} must be valid PNG`);
    assert.ok(buf.length > 5_000, `${file} must contain rendered artwork`);
  }
});

test('UI 18.1: PWA manifest, index.html, and service worker enforce icon cache versioning cleanly', () => {
  const manifest = JSON.parse(readUtf8('public/manifest.json')) as {
    id: string;
    start_url: string;
    scope: string;
    name: string;
    short_name: string;
    background_color: string;
    theme_color: string;
    icons: Array<{ src: string; purpose?: string; sizes?: string }>;
    shortcuts: Array<{ icons: Array<{ src: string }> }>;
  };

  assert.equal(manifest.id, '/?source=pwa');
  assert.equal(manifest.start_url, '/?source=pwa');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.short_name, 'Afinity');
  assert.equal(manifest.background_color, '#110f0d');
  assert.equal(manifest.theme_color, '#110f0d');

  for (const icon of manifest.icons) {
    assert.ok(icon.src.includes('?v=v3-18.1'), `Manifest icon ${icon.src} must be versioned`);
    assert.ok(icon.purpose !== 'any maskable', 'Icons must keep any and maskable purposes separate');
  }
  assert.ok(manifest.icons.some((i) => i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'));
  for (const shortcut of manifest.shortcuts) {
    for (const icon of shortcut.icons) {
      assert.ok(icon.src.includes('?v=v3-18.1'), `Shortcut icon ${icon.src} must be versioned`);
    }
  }

  const indexHtml = readUtf8('index.html');
  assert.ok(indexHtml.includes('/manifest.json?v=v3-18.1'));
  assert.ok(indexHtml.includes('/icon.svg?v=v3-18.1'));
  assert.ok(indexHtml.includes('/pwa-192x192.png?v=v3-18.1'));
  assert.ok(indexHtml.includes('/apple-touch-icon.png?v=v3-18.1'));

  const sw = readUtf8('public/sw.js');
  const cacheMatch = sw.match(/const CACHE_NAME = `\$\{CACHE_PREFIX\}v(\d+)`;/);
  assert.ok(cacheMatch && Number(cacheMatch[1]) >= 6, 'SW cache version must be bumped to v6 or higher');
  assert.ok(sw.includes('/pwa-512x512.png?v=v3-18.1'));
  assert.ok(sw.includes('/pwa-maskable-512x512.png?v=v3-18.1'));
});

test('UI 18.1: launch modes default to cinematic (~4s) and sanitize cleanly', () => {
  assert.equal(DEFAULT_APPEARANCE_PREFERENCES.launchMode, 'cinematic');

  const durations = Object.fromEntries(LAUNCH_MODE_OPTIONS.map((m) => [m.id, m.minDurationMs]));
  assert.deepEqual(durations, {
    cinematic: 4000,
    signature: 3000,
    minimal: 1000,
    instant: 0,
  });

  for (const validMode of ['cinematic', 'signature', 'minimal', 'instant'] as const) {
    const out = sanitizeAppearancePreferences({ launchMode: validMode });
    assert.equal(out.launchMode, validMode);
  }
  const fallback = sanitizeAppearancePreferences({ launchMode: 'invalid_mode' });
  assert.equal(fallback.launchMode, 'cinematic');
});

test('UI 18.1: Developer Profile routes and More menu integration stay lazy and vault-isolated', () => {
  assert.ok(ALL_SUPPORTED_ROUTES.includes('/developer'));
  assert.ok(ALL_SUPPORTED_ROUTES.includes('/about-developer'));
  assert.equal(getPageMeta('/developer').title, 'Developer Profile');

  const flatMenuRoutes = MORE_MENU_GROUPS.flatMap((g) => g.items.map((i) => i.route));
  assert.ok(flatMenuRoutes.includes('/developer'), 'More menu must expose Developer Profile');

  const appTsx = readUtf8('src/App.tsx');
  assert.ok(appTsx.includes("import('./pages/Developer/DeveloperProfilePage')"));
  assert.ok(appTsx.includes('path="/developer"'));
  assert.ok(appTsx.includes('path="/about-developer"'));

  const devPage = readUtf8('src/pages/Developer/DeveloperProfilePage.tsx');
  assert.ok(!devPage.includes('useFinancialData'), 'DeveloperProfilePage must not touch financial vault data');
  assert.ok(devPage.includes('noopener noreferrer'), 'External links must set rel="noopener noreferrer"');
  assert.ok(devPage.includes('DEVELOPER_PROFILE.portraitUrl'));

  const splash = readUtf8('src/components/splash/SplashScreen.tsx');
  assert.ok(splash.includes('M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z'));
  assert.ok(splash.includes('DEVELOPER_PROFILE.attributionLabel'));
  assert.ok(splash.includes('DEVELOPER_PROFILE.name'));
  assert.ok(splash.includes('Finalizing local financial vault'));
  assert.ok(splash.includes('prefers-reduced-motion'));
});
