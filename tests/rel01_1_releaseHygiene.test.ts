import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INDIAN_MARKET_HOLIDAYS,
  INDIAN_SETTLEMENT_ONLY_HOLIDAYS_2027,
  INDIAN_SPECIAL_TRADING_SESSIONS_2027,
  MARKET_CALENDAR_SOURCES,
  HOLIDAY_CALENDAR_NOTICE,
  getIndianMarketSession,
} from '../src/services/marketPrice/marketSession';
import {
  INDIAN_MARKET_HOLIDAYS as SHARED_SERVER_HOLIDAYS,
} from '../api/_marketCalendar';
import { DEVELOPER_PROFILE } from '../src/config/developerProfile';

const EXPECTED_2027_WEEKDAY_HOLIDAYS = [
  '2027-01-26', // Republic Day (Tue)
  '2027-03-10', // Id-Ul-Fitr (Wed)
  '2027-03-22', // Holi (Mon)
  '2027-03-26', // Good Friday (Fri)
  '2027-04-14', // Dr. Baba Saheb Ambedkar Jayanti (Wed)
  '2027-04-15', // Shri Ram Navami (Thu)
  '2027-04-19', // Shri Mahavir Jayanti (Mon)
  '2027-05-17', // Bakri Id (Mon)
  '2027-06-16', // Muharram (Wed)
  '2027-10-29', // Diwali Laxmi Pujan (Fri, special Muhurat session notified separately)
];

test('REL 01.1: unused 6.2 MB raw photograph is removed while optimized developer portrait stays intact', () => {
  assert.equal(
    fs.existsSync(path.resolve('public/assets/aistudio/20260330_122435_c1203c64.jpg')),
    false,
    'Unreferenced raw portrait upload must not remain in public/'
  );
  assert.equal(
    fs.existsSync(path.resolve('public/assets/developer/amit-kiran-kar.webp')),
    true,
    'Optimized developer portrait must remain in public/assets/developer/'
  );
  assert.equal(DEVELOPER_PROFILE.portraitUrl, '/assets/developer/amit-kiran-kar.webp');
  assert.equal(DEVELOPER_PROFILE.name, 'Amit Kiran Kar');
});

test('REL 01.1: official 2027 NSE/BSE trading calendar is shared across client & server and distinguishes settlement holidays', () => {
  assert.strictEqual(INDIAN_MARKET_HOLIDAYS, SHARED_SERVER_HOLIDAYS, 'Client and server must share the single calendar instance');
  assert.ok(MARKET_CALENDAR_SOURCES.nse2027CircularRef.includes('NSE/CMTR/78111'));
  assert.equal(MARKET_CALENDAR_SOURCES.bse2027NoticeNo, '20261222-8');
  assert.equal(MARKET_CALENDAR_SOURCES.nse2027PublishedDate, '2026-12-22');
  assert.ok(HOLIDAY_CALENDAR_NOTICE.includes('2025–2027'));

  for (const date of EXPECTED_2027_WEEKDAY_HOLIDAYS) {
    assert.equal(INDIAN_MARKET_HOLIDAYS.has(date), true, `Missing official 2027 holiday ${date}`);
    // 11:00 IST = 05:30 UTC
    const session = getIndianMarketSession(new Date(`${date}T05:30:00Z`));
    assert.equal(session.status, 'HOLIDAY', `${date} should be HOLIDAY at 11:00 IST`);
    assert.equal(session.isTradingDay, false);
  }

  // Settlement-only holidays MUST NOT close regular equity trading sessions
  for (const sh of INDIAN_SETTLEMENT_ONLY_HOLIDAYS_2027) {
    assert.equal(INDIAN_MARKET_HOLIDAYS.has(sh.date), false, `Settlement-only holiday ${sh.date} must not close equity trading`);
    const session = getIndianMarketSession(new Date(`${sh.date}T05:30:00Z`));
    assert.equal(session.status, 'OPEN', `${sh.date} (${sh.name}) must remain OPEN for equity trading`);
  }

  // Special Muhurat session notice recorded without inventing timings
  assert.equal(INDIAN_SPECIAL_TRADING_SESSIONS_2027.length, 1);
  assert.equal(INDIAN_SPECIAL_TRADING_SESSIONS_2027[0].date, '2027-10-29');
  assert.ok(!/\d{1,2}:\d{2}/.test(INDIAN_SPECIAL_TRADING_SESSIONS_2027[0].note), 'Must not invent unannounced Muhurat trading timings');

  // Verify IST session transitions on a normal 2027 weekday (Tuesday 2027-01-19)
  assert.equal(getIndianMarketSession(new Date('2027-01-19T02:30:00Z')).status, 'PRE_OPEN'); // 08:00 IST
  assert.equal(getIndianMarketSession(new Date('2027-01-19T03:45:00Z')).status, 'OPEN');     // 09:15 IST
  assert.equal(getIndianMarketSession(new Date('2027-01-19T10:01:00Z')).status, 'POST_CLOSE'); // 15:31 IST
  // Weekend check (Saturday 2027-01-23)
  assert.equal(getIndianMarketSession(new Date('2027-01-23T05:30:00Z')).status, 'WEEKEND');
  // Previous trading day after Holi (Monday 2027-03-22) is Friday 2027-03-19
  assert.equal(getIndianMarketSession(new Date('2027-03-22T05:30:00Z')).lastCompletedTradingDate, '2027-03-19');
});

test('REL 01.1: all 5 Vercel serverless wrappers preserve NodeNext ESM .js imports and import type', () => {
  const wrappers = [
    { file: 'api/health.ts', target: './_market.js' },
    { file: 'api/[...path].ts', target: './_market.js' },
    { file: 'api/market-price/stock.ts', target: '../_market.js' },
    { file: 'api/market-price/mf.ts', target: '../_market.js' },
    { file: 'api/market-price/batch.ts', target: '../_market.js' },
  ];
  for (const w of wrappers) {
    const src = fs.readFileSync(path.resolve(w.file), 'utf8');
    assert.ok(src.includes(`import type { ApiRequestLike, ApiResponseLike } from '${w.target}'`), `${w.file} must use import type with ${w.target}`);
    assert.ok(src.includes(`from '${w.target}'`), `${w.file} must import runtime helpers from ${w.target}`);
  }
  const marketSrc = fs.readFileSync(path.resolve('api/_market.ts'), 'utf8');
  assert.ok(marketSrc.includes("from './_marketCalendar.js'"), 'api/_market.ts must import ./_marketCalendar.js');
});

test('REL 01.1: service worker permits hashed backup/export app chunks while blocking sensitive files and queries', () => {
  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  const vmFn = new Function(
    'self',
    'URL',
    `${sw}\nreturn { isCacheableResponse, isSensitiveFinancialRequest };`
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
  const makeRes = (headers: Record<string, string> = {}) => ({
    status: 200,
    type: 'basic',
    headers: { get: (k: string) => headers[String(k).toLowerCase()] ?? null },
  });

  // Safe app chunks containing "backup" or "export" MUST cache
  for (const p of [
    '/assets/Cf03BackupRestorePanel-om34MJUs.js',
    '/assets/Cf03ExportPanel-mO_N1imn.js',
    '/assets/DataBackupModal-CJkxBSVY.js',
    '/assets/CsvExportModal-BSKMQlH8.js',
  ]) {
    assert.equal(helpers.isCacheableResponse({ url: `https://afinity-kappa.vercel.app${p}` }, makeRes({ 'content-type': 'application/javascript' })), true, p);
  }

  // Sensitive paths/extensions/query downloads MUST be excluded
  for (const p of [
    '/backups/latest.json',
    '/vault-export?download=1',
    '/report?export=true',
    '/files/transactions.xlsx',
    '/files/history.mmbak',
    '/statements/monthly.pdf',
  ]) {
    assert.equal(helpers.isSensitiveFinancialRequest(new URL(`https://afinity-kappa.vercel.app${p}`)), true, p);
  }
});

test('REL 01.1: vite.config.ts isolates preload-helper, commonjsHelpers, clsx & tailwind-merge from vendor-pdf and vendor-recharts', () => {
  const cfg = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert.ok(cfg.includes('vite/preload-helper'));
  assert.ok(cfg.includes('commonjsHelpers'));
  assert.ok(cfg.includes('/clsx/'));
  assert.ok(cfg.includes('/tailwind-merge/'));
});
