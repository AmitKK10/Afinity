/**
 * Indian Market Session, Honest Quote Freshness Classification & Corporate Action Registry.
 *
 * Uses Asia/Kolkata (IST) explicitly so market open/closed checks, weekend handling,
 * and last completed trading session calculations are consistent regardless of
 * the user's device or server timezone.
 */

export type MarketSessionStatus = 'OPEN' | 'PRE_OPEN' | 'POST_CLOSE' | 'WEEKEND' | 'HOLIDAY';

export type HonestQuoteFreshness =
  | 'DELAYED'
  | 'CLOSING_PRICE'
  | 'LATEST_AVAILABLE'
  | 'RECENT_CLOSE'
  | 'WEEKEND_CLOSE'
  | 'STALE'
  | 'MANUAL'
  | 'UNAVAILABLE';

export interface CorporateActionCandidate {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  bseCode: string;
  isin: string;
  segment: string;
}

export interface CorporateActionRemap {
  legacySymbol: string;
  actionType: 'DEMERGER' | 'SYMBOL_CHANGE' | 'DELISTING';
  effectiveDate: string;
  summary: string;
  candidates: CorporateActionCandidate[];
}

export const CORPORATE_ACTION_REMAPS: Record<string, CorporateActionRemap> = {
  TATAMOTORS: {
    legacySymbol: 'TATAMOTORS',
    actionType: 'DEMERGER',
    effectiveDate: '2025-10-14',
    summary:
      'Tata Motors was demerged into separate Passenger Vehicles (TMPV) and Commercial Vehicles (TMCV) listings. Select the exact entity you hold instead of auto-substituting.',
    candidates: [
      {
        symbol: 'TMPV',
        name: 'Tata Motors Passenger Vehicles Limited',
        exchange: 'NSE',
        bseCode: '500570',
        isin: 'INE155A01022',
        segment: 'Passenger Vehicles, EV & JLR',
      },
      {
        symbol: 'TMCV',
        name: 'Tata Motors Limited (Commercial Vehicles)',
        exchange: 'NSE',
        bseCode: '544569',
        isin: 'INE1TAE01010',
        segment: 'Commercial Vehicles (formerly TML CV)',
      },
    ],
  },
};

export const HOLIDAY_CALENDAR_NOTICE =
  'Uses a static NSE/BSE weekday holiday reference for 2025–2026; special exchange sessions or revised circulars require manual verification.';

/**
 * Static reference list of major NSE/BSE trading holidays (YYYY-MM-DD in IST).
 * Does not claim to sync live exchange circulars.
 */
export const INDIAN_MARKET_HOLIDAYS = new Set<string>([
  // 2025
  '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10', '2025-04-14',
  '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27', '2025-10-02',
  '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
  // 2026
  '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
  '2026-04-14', '2026-05-01', '2026-05-27', '2026-06-26', '2026-09-14',
  '2026-10-02', '2026-10-20', '2026-11-08', '2026-11-10', '2026-11-24',
  '2026-12-25',
  // 2027 (early year known fixed national holiday)
  '2027-01-26',
]);

export function getCorporateActionRemap(symbolOrName?: string): CorporateActionRemap | undefined {
  if (!symbolOrName) return undefined;
  const clean = symbolOrName.trim().toUpperCase().replace(/\.NS$|\.BO$/, '');
  if (CORPORATE_ACTION_REMAPS[clean]) {
    return CORPORATE_ACTION_REMAPS[clean];
  }
  if (clean === 'TATAMTR' || clean === 'TATA MOTORS' || clean === 'TATA MOTORS LTD' || clean === 'TATA MOTORS LIMITED') {
    return CORPORATE_ACTION_REMAPS.TATAMOTORS;
  }
  return undefined;
}

export interface IstDateParts {
  year: number;
  month: number;
  day: number;
  weekday: number; // 0 = Sun ... 6 = Sat
  hour: number;
  minute: number;
  isoDate: string; // YYYY-MM-DD
  timeLabel: string; // HH:MM IST
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function getIstDateParts(date: Date = new Date()): IstDateParts {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '0';

  const year = Number(pick('year'));
  const month = Number(pick('month'));
  const day = Number(pick('day'));
  const hourRaw = Number(pick('hour'));
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(pick('minute'));
  const weekdayStr = pick('weekday');
  const weekday = WEEKDAY_MAP[weekdayStr] ?? 0;

  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`;

  return { year, month, day, weekday, hour, minute, isoDate, timeLabel };
}

function stepBackOneDay(isoDate: string): { isoDate: string; weekday: number } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() - 1);
  return {
    isoDate: utc.toISOString().slice(0, 10),
    weekday: utc.getUTCDay(),
  };
}

export function isIndianTradingDay(isoDate: string, weekday: number): boolean {
  if (weekday === 0 || weekday === 6) return false;
  if (INDIAN_MARKET_HOLIDAYS.has(isoDate)) return false;
  return true;
}

export function getLastCompletedTradingDate(now: Date = new Date()): string {
  const parts = getIstDateParts(now);
  const minutesSinceMidnight = parts.hour * 60 + parts.minute;
  const marketClosedForToday = minutesSinceMidnight >= 15 * 60 + 30;

  if (isIndianTradingDay(parts.isoDate, parts.weekday) && marketClosedForToday) {
    return parts.isoDate;
  }

  let cursor = { isoDate: parts.isoDate, weekday: parts.weekday };
  for (let i = 0; i < 14; i++) {
    cursor = stepBackOneDay(cursor.isoDate);
    if (isIndianTradingDay(cursor.isoDate, cursor.weekday)) {
      return cursor.isoDate;
    }
  }
  return parts.isoDate;
}

export interface IndianMarketSessionInfo {
  status: MarketSessionStatus;
  isTradingDay: boolean;
  isOpen: boolean;
  currentIstDate: string;
  currentIstTime: string;
  lastCompletedTradingDate: string;
  label: string;
  holidayCalendarNotice: string;
}

export function getIndianMarketSession(now: Date = new Date()): IndianMarketSessionInfo {
  const parts = getIstDateParts(now);
  const minutes = parts.hour * 60 + parts.minute;
  const isWeekend = parts.weekday === 0 || parts.weekday === 6;
  const isHoliday = !isWeekend && INDIAN_MARKET_HOLIDAYS.has(parts.isoDate);
  const isTradingDay = !isWeekend && !isHoliday;
  const lastCompletedTradingDate = getLastCompletedTradingDate(now);

  let status: MarketSessionStatus;
  let label: string;
  let isOpen = false;

  if (isWeekend) {
    status = 'WEEKEND';
    label = `Market Closed (Weekend) · Last session ${lastCompletedTradingDate}`;
  } else if (isHoliday) {
    status = 'HOLIDAY';
    label = `Market Closed (Holiday) · Last session ${lastCompletedTradingDate}`;
  } else if (minutes < 9 * 60 + 15) {
    status = 'PRE_OPEN';
    label = `Pre-Open (${parts.timeLabel}) · Last close ${lastCompletedTradingDate}`;
  } else if (minutes <= 15 * 60 + 30) {
    status = 'OPEN';
    isOpen = true;
    label = `Market Session Open (${parts.timeLabel}) · Delayed public quotes`;
  } else {
    status = 'POST_CLOSE';
    label = `Post-Close (${parts.timeLabel}) · Session ${parts.isoDate}`;
  }

  return {
    status,
    isTradingDay,
    isOpen,
    currentIstDate: parts.isoDate,
    currentIstTime: parts.timeLabel,
    lastCompletedTradingDate,
    label,
    holidayCalendarNotice: HOLIDAY_CALENDAR_NOTICE,
  };
}

/**
 * Parses AMFI date format (DD-MM-YYYY) or ISO date string into YYYY-MM-DD and epoch ms.
 */
export function parseMarketDateString(rawDate?: string): { isoDate?: string; epochMs?: number } {
  if (!rawDate) return {};
  const trimmed = rawDate.trim();
  if (!trimmed) return {};

  // AMFI DD-MM-YYYY
  const amfiMatch = /^(\d{2})-(\d{2})-(\d{4})$/.exec(trimmed);
  if (amfiMatch) {
    const [, dd, mm, yyyy] = amfiMatch;
    const isoDate = `${yyyy}-${mm}-${dd}`;
    const epochMs = Date.parse(`${isoDate}T18:30:00+05:30`);
    return Number.isFinite(epochMs) ? { isoDate, epochMs } : {};
  }

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const epochMs = Date.parse(`${trimmed}T15:30:00+05:30`);
    return Number.isFinite(epochMs) ? { isoDate: trimmed, epochMs } : {};
  }

  const parsed = Date.parse(trimmed);
  if (Number.isFinite(parsed)) {
    return { isoDate: getIstDateParts(new Date(parsed)).isoDate, epochMs: parsed };
  }
  return {};
}

function daysBetweenIsoDates(olderIso: string, newerIso: string): number {
  const a = Date.parse(`${olderIso}T00:00:00Z`);
  const b = Date.parse(`${newerIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function classifyQuoteFreshness(params: {
  source: string;
  asOfDate?: string;
  marketTimeMs?: number;
  now?: Date;
}): {
  freshness: HonestQuoteFreshness;
  quoteClassification: string;
  tradingDate?: string;
} {
  const now = params.now || new Date();
  const src = (params.source || 'MANUAL').toUpperCase();
  if (src === 'MANUAL' || src === 'UNKNOWN') {
    return { freshness: 'MANUAL', quoteClassification: 'Manual Valuation' };
  }

  const session = getIndianMarketSession(now);
  const parsed =
    params.marketTimeMs !== undefined && Number.isFinite(params.marketTimeMs)
      ? {
          isoDate: getIstDateParts(new Date(params.marketTimeMs)).isoDate,
          epochMs: params.marketTimeMs,
        }
      : parseMarketDateString(params.asOfDate);

  const tradingDate = parsed.isoDate;

  if (src === 'AMFI') {
    if (!tradingDate) {
      return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available NAV' };
    }
    const dayDiff = daysBetweenIsoDates(tradingDate, session.lastCompletedTradingDate);
    if (dayDiff <= 0) {
      return { freshness: 'CLOSING_PRICE', quoteClassification: 'Daily Closing NAV', tradingDate };
    }
    if (dayDiff <= 2) {
      return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available NAV', tradingDate };
    }
    return { freshness: 'STALE', quoteClassification: 'Stale NAV', tradingDate };
  }

  // Exchange quotes via public Yahoo Finance v8 chart (approx. 15 min delayed during session)
  if (!tradingDate) {
    return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available Quote' };
  }

  if (session.isOpen && tradingDate === session.currentIstDate) {
    return { freshness: 'DELAYED', quoteClassification: 'Delayed Quote (~15m)', tradingDate };
  }

  if (tradingDate === session.lastCompletedTradingDate) {
    if (session.status === 'WEEKEND') {
      return { freshness: 'WEEKEND_CLOSE', quoteClassification: 'Weekend Closing Price', tradingDate };
    }
    return { freshness: 'CLOSING_PRICE', quoteClassification: 'Closing Price', tradingDate };
  }

  const dayDiff = daysBetweenIsoDates(tradingDate, session.lastCompletedTradingDate);
  if (dayDiff <= 1) {
    return { freshness: 'RECENT_CLOSE', quoteClassification: 'Previous Session Close', tradingDate };
  }
  if (dayDiff <= 3) {
    return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available Quote', tradingDate };
  }
  return { freshness: 'STALE', quoteClassification: 'Stale Quote', tradingDate };
}
