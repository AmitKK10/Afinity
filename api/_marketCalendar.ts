/**
 * Shared Authoritative Indian Equity Market Calendar (2025–2027)
 * Single source of truth for both Vercel serverless functions (api/_market.ts)
 * and the client market session engine (src/services/marketPrice/marketSession.ts).
 *
 * Official 2027 Sources (published December 22, 2026):
 * - NSE Circular Download Ref No: NSE/CMTR/78111 (Circular Ref. No: 173/2026)
 *   https://www.nseindia.com/resources/exchange-communication-holidays
 * - BSE Notice No: 20261222-8
 *   https://www.bseindia.com/static/markets/marketinfo/listholi.aspx
 *
 * Strictly distinguishes:
 * - Equity & Equity Derivatives weekday trading holidays (closed regular session)
 * - Settlement-only / clearing holidays (regular equity trading NOT closed)
 * - Special trading sessions (e.g. Diwali Laxmi Pujan Muhurat Trading — timings NOT invented)
 */

export const MARKET_CALENDAR_SOURCES = {
  nse2027CircularRef: 'NSE/CMTR/78111 (Circular Ref. No: 173/2026)',
  nse2027PublishedDate: '2026-12-22',
  nseHolidayPortal: 'https://www.nseindia.com/resources/exchange-communication-holidays',
  bse2027NoticeNo: '20261222-8',
  bse2027PublishedDate: '2026-12-22',
  bseHolidayPortal: 'https://www.bseindia.com/static/markets/marketinfo/listholi.aspx',
} as const;

export const HOLIDAY_CALENDAR_NOTICE =
  'Uses official NSE/BSE equity trading holidays for 2025–2027 (2027: NSE/CMTR/78111 & BSE 20261222-8, published 22 Dec 2026). Special Muhurat trading timings and exchange circular revisions require separate notice verification.';

export interface SpecialTradingSessionNotice {
  date: string;
  name: string;
  note: string;
}

export interface SettlementOnlyHoliday {
  date: string;
  name: string;
  scope: string;
}

/**
 * Weekday Equity & Equity Derivatives trading holidays (YYYY-MM-DD in IST).
 * Regular 09:15–15:30 IST sessions are closed on these dates.
 */
export const INDIAN_MARKET_HOLIDAY_DATES: readonly string[] = [
  // 2025
  '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10', '2025-04-14',
  '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27', '2025-10-02',
  '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
  // 2026
  '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
  '2026-04-14', '2026-05-01', '2026-05-27', '2026-06-26', '2026-09-14',
  '2026-10-02', '2026-10-20', '2026-11-08', '2026-11-10', '2026-11-24',
  '2026-12-25',
  // 2027 (official NSE/CMTR/78111 & BSE 20261222-8, issued 2026-12-22)
  '2027-01-26', // Tuesday — Republic Day
  '2027-03-10', // Wednesday — Id-Ul-Fitr (Ramadan Eid)
  '2027-03-22', // Monday — Holi
  '2027-03-26', // Friday — Good Friday
  '2027-04-14', // Wednesday — Dr. Baba Saheb Ambedkar Jayanti
  '2027-04-15', // Thursday — Shri Ram Navami
  '2027-04-19', // Monday — Shri Mahavir Jayanti
  '2027-05-17', // Monday — Bakri Id
  '2027-06-16', // Wednesday — Muharram
  '2027-10-29', // Friday — Diwali Laxmi Pujan (special Muhurat session notified separately)
];

export const INDIAN_MARKET_HOLIDAYS = new Set<string>(INDIAN_MARKET_HOLIDAY_DATES);

/**
 * 2027 special trading session notices (timings deliberately NOT invented).
 */
export const INDIAN_SPECIAL_TRADING_SESSIONS_2027: readonly SpecialTradingSessionNotice[] = [
  {
    date: '2027-10-29',
    name: 'Diwali Laxmi Pujan (Muhurat Trading)',
    note: 'Regular trading is closed; exchanges conduct a special Muhurat Trading session whose timings are notified separately.',
  },
];

/**
 * 2027 weekday settlement-only / clearing holidays (NOT regular equity trading closures).
 */
export const INDIAN_SETTLEMENT_ONLY_HOLIDAYS_2027: readonly SettlementOnlyHoliday[] = [
  { date: '2027-02-19', name: 'Chhatrapati Shivaji Maharaj Jayanti', scope: 'Clearing / non-equity settlement holiday' },
  { date: '2027-04-01', name: 'Annual Bank Closing', scope: 'Clearing / bank settlement holiday' },
  { date: '2027-04-07', name: 'Gudhi Padwa', scope: 'Clearing / non-equity settlement holiday' },
  { date: '2027-05-20', name: 'Buddha Pournima', scope: 'Clearing / non-equity settlement holiday' },
];
