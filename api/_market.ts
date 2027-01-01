/**
 * Shared Market Price API Engine for both Express (server.ts) and Vercel Serverless Functions (api/*).
 *
 * Single source of truth for:
 * - Ticker, BSE code, ISIN & scheme-code input validation
 * - Exchange-specific routing (NSE -> .NS only, BSE -> .BO only; never cross-label exchanges)
 * - Verified corporate action remapping hints (e.g. TATAMOTORS -> TMPV / TMCV, never silent substitution)
 * - Honest IST-aware quote freshness classification (never labels delayed Yahoo or daily AMFI as LIVE)
 * - Bounded concurrency, request size & batch limits, 6s upstream AbortController timeout
 * - Unlisted equity & ambiguous ticker protection
 *
 * Uses zero external dependencies so it runs natively on Node 20/22 in both runtimes.
 */

export const SAFE_TICKER_RE = /^[A-Z0-9&._-]{1,25}$/;
export const SCHEME_CODE_RE = /^\d{5,7}$/;
export const BSE_CODE_RE = /^\d{6}$/;
export const ISIN_RE = /^[A-Z]{2}[A-Z0-9]{9}\d$/;
export const MAX_BATCH_ITEMS = 50;
export const MAX_BATCH_CONCURRENCY = 4;
export const MAX_REQUEST_BODY_BYTES = 64 * 1024; // 64 KB
export const UPSTREAM_TIMEOUT_MS = 6000;

export const UNLISTED_TICKERS = new Set([
  'SBIFML',
  'SBIFM',
  'SBIAMC',
  'SBI-AMC',
  'SBI_AMC',
  'SBIFMPL',
  'NSE_UNLISTED',
  'HDBFS',
  'HEROFINCORP',
  'TATACAPITAL',
  'RELRETAIL',
]);

/**
 * Verified allowlisted mapping from numeric BSE scrip codes to canonical exchange tickers.
 * Required because Yahoo Finance rejects numeric codes like 500112.BO and expects SBIN.BO.
 */
export const BSE_CODE_TO_TICKER: Record<string, string> = {
  '500325': 'RELIANCE',
  '532540': 'TCS',
  '500180': 'HDFCBANK',
  '500209': 'INFY',
  '532174': 'ICICIBANK',
  '500112': 'SBIN',
  '543066': 'SBICARD',
  '540719': 'SBILIFE',
  '532454': 'BHARTIARTL',
  '500570': 'TMPV',
  '544569': 'TMCV',
  '500875': 'ITC',
  '500510': 'LT',
  '500696': 'HINDUNILVR',
  '500247': 'KOTAKBANK',
  '532215': 'AXISBANK',
  '500034': 'BAJFINANCE',
  '532500': 'MARUTI',
  '524715': 'SUNPHARMA',
  '500114': 'TITAN',
  '507685': 'WIPRO',
  '532281': 'HCLTECH',
  '532538': 'ULTRACEMCO',
  '532555': 'NTPC',
  '532898': 'POWERGRID',
  '500470': 'TATASTEEL',
  '500520': 'M&M',
  '500820': 'ASIANPAINT',
  '500790': 'NESTLEIND',
  '533278': 'COALINDIA',
  '500312': 'ONGC',
  '532921': 'ADANIPORTS',
  '512599': 'ADANIENT',
  '500182': 'HEROMOTOCO',
  '532779': 'TORNTPOWER',
  '532977': 'BAJAJ-AUTO',
  '543940': 'JIOFIN',
  '500251': 'TRENT',
  '500049': 'BEL',
  '541154': 'HAL',
  '500800': 'TATACONSUM',
  '540180': 'VBL',
  '532755': 'TECHM',
  '500400': 'TATAPOWER',
  '500295': 'VEDL',
  '544285': 'SWIGGY',
  '543396': 'PAYTM',
  '540777': 'HDFCLIFE',
  '532978': 'BAJAJFINSV',
  '505200': 'EICHERMOT',
  '500300': 'GRASIM',
  '500440': 'HINDALCO',
  '532488': 'DIVISLAB',
  '500087': 'CIPLA',
  '508869': 'APOLLOHOSP',
  '500124': 'DRREDDY',
  '500825': 'BRITANNIA',
  '517354': 'HAVELLS',
  '542652': 'POLYCAB',
  '533179': 'PERSISTENT',
  '532541': 'COFORGE',
  '500550': 'SIEMENS',
  '500002': 'ABB',
  '543220': 'MAXHEALTH',
  '543257': 'IRFC',
  '542649': 'RVNL',
  '530965': 'IOC',
  '500547': 'BPCL',
  '532155': 'GAIL',
  '532461': 'PNB',
  '532134': 'BANKBARODA',
  '532477': 'UNIONBANK',
  '532483': 'CANBK',
  '500469': 'FEDERALBNK',
  '539437': 'IDFCFIRSTB',
  '532187': 'INDUSINDBK',
  '532667': 'SUZLON',
  '532648': 'YESBANK',
  '534091': 'MCX',
  '540005': 'CAMS',
  '543235': 'ANGELONE',
  '590132': 'NIFTYBEES',
  '590095': 'GOLDBEES',
};

export interface RemapCandidate {
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  bseCode: string;
  isin: string;
  segment: string;
}

const CORPORATE_ACTION_REMAPS: Record<
  string,
  { reason: string; candidates: RemapCandidate[] }
> = {
  TATAMOTORS: {
    reason:
      'TATAMOTORS is no longer listed under the legacy ticker following its late-2025 demerger into Passenger Vehicles (TMPV) and Commercial Vehicles (TMCV). Please explicitly remap this holding.',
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

const INDIAN_MARKET_HOLIDAYS = new Set([
  '2025-02-26', '2025-03-14', '2025-03-31', '2025-04-10', '2025-04-14',
  '2025-04-18', '2025-05-01', '2025-08-15', '2025-08-27', '2025-10-02',
  '2025-10-21', '2025-10-22', '2025-11-05', '2025-12-25',
  '2026-01-26', '2026-03-03', '2026-03-26', '2026-03-31', '2026-04-03',
  '2026-04-14', '2026-05-01', '2026-05-27', '2026-06-26', '2026-09-14',
  '2026-10-02', '2026-10-20', '2026-11-08', '2026-11-10', '2026-11-24',
  '2026-12-25',
  '2027-01-26',
]);

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

function getIstParts(date: Date = new Date()) {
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
  const weekday = WEEKDAY_MAP[pick('weekday')] ?? 0;
  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const timeLabel = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} IST`;
  return { year, month, day, weekday, hour, minute, isoDate, timeLabel };
}

function getLastCompletedTradingDate(now: Date = new Date()): string {
  const p = getIstParts(now);
  const minutes = p.hour * 60 + p.minute;
  const isTradingDay = p.weekday !== 0 && p.weekday !== 6 && !INDIAN_MARKET_HOLIDAYS.has(p.isoDate);
  if (isTradingDay && minutes >= 15 * 60 + 30) {
    return p.isoDate;
  }
  const [y, m, d] = p.isoDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(y, m - 1, d));
  for (let i = 0; i < 14; i++) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    const iso = cursor.toISOString().slice(0, 10);
    const wd = cursor.getUTCDay();
    if (wd !== 0 && wd !== 6 && !INDIAN_MARKET_HOLIDAYS.has(iso)) {
      return iso;
    }
  }
  return p.isoDate;
}

function getMarketSessionSummary(now: Date = new Date()) {
  const p = getIstParts(now);
  const minutes = p.hour * 60 + p.minute;
  const isWeekend = p.weekday === 0 || p.weekday === 6;
  const isHoliday = !isWeekend && INDIAN_MARKET_HOLIDAYS.has(p.isoDate);
  const isOpen = !isWeekend && !isHoliday && minutes >= 9 * 60 + 15 && minutes <= 15 * 60 + 30;
  const status = isWeekend
    ? 'WEEKEND'
    : isHoliday
    ? 'HOLIDAY'
    : minutes < 9 * 60 + 15
    ? 'PRE_OPEN'
    : isOpen
    ? 'OPEN'
    : 'POST_CLOSE';

  return {
    timezone: 'Asia/Kolkata',
    status,
    isOpen,
    currentIstDate: p.isoDate,
    currentIstTime: p.timeLabel,
    lastCompletedTradingDate: getLastCompletedTradingDate(now),
  };
}

function parseAmfiDateIso(rawDate?: string): string | undefined {
  if (!rawDate) return undefined;
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(rawDate.trim());
  if (!match) return undefined;
  const [, dd, mm, yyyy] = match;
  return `${yyyy}-${mm}-${dd}`;
}

function daysBetweenIso(olderIso: string, newerIso: string): number {
  const a = Date.parse(`${olderIso}T00:00:00Z`);
  const b = Date.parse(`${newerIso}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

function classifyFreshness(
  source: 'NSE' | 'BSE' | 'AMFI',
  tradingDate?: string,
  now: Date = new Date()
): {
  freshness: 'DELAYED' | 'CLOSING_PRICE' | 'LATEST_AVAILABLE' | 'RECENT_CLOSE' | 'WEEKEND_CLOSE' | 'STALE';
  quoteClassification: string;
} {
  const session = getMarketSessionSummary(now);
  if (!tradingDate) {
    return {
      freshness: 'LATEST_AVAILABLE',
      quoteClassification: source === 'AMFI' ? 'Latest Available NAV' : 'Latest Available Quote',
    };
  }
  if (source === 'AMFI') {
    const diff = daysBetweenIso(tradingDate, session.lastCompletedTradingDate);
    if (diff <= 0) {
      return { freshness: 'CLOSING_PRICE', quoteClassification: 'Daily Closing NAV' };
    }
    if (diff <= 2) {
      return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available NAV' };
    }
    return { freshness: 'STALE', quoteClassification: 'Stale NAV' };
  }

  if (session.isOpen && tradingDate === session.currentIstDate) {
    return { freshness: 'DELAYED', quoteClassification: 'Delayed Quote (~15m)' };
  }
  if (tradingDate === session.lastCompletedTradingDate) {
    return session.status === 'WEEKEND'
      ? { freshness: 'WEEKEND_CLOSE', quoteClassification: 'Weekend Closing Price' }
      : { freshness: 'CLOSING_PRICE', quoteClassification: 'Closing Price' };
  }
  const diff = daysBetweenIso(tradingDate, session.lastCompletedTradingDate);
  if (diff <= 1) {
    return { freshness: 'RECENT_CLOSE', quoteClassification: 'Previous Session Close' };
  }
  if (diff <= 3) {
    return { freshness: 'LATEST_AVAILABLE', quoteClassification: 'Latest Available Quote' };
  }
  return { freshness: 'STALE', quoteClassification: 'Stale Quote' };
}

export interface ApiResponseLike {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

export interface ApiRequestLike {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  on?: (event: string, listener: (...args: unknown[]) => void) => unknown;
}

export interface MarketApiQuoteResult {
  status: number;
  payload: Record<string, unknown>;
}

export interface StockQuoteOptions {
  exchange?: string;
  bseCode?: string;
  isin?: string;
  providerSymbol?: string;
}

export function setSafeApiHeaders(res: ApiResponseLike): void {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');
}

export function sendJson(res: ApiResponseLike, status: number, payload: unknown): void {
  setSafeApiHeaders(res);
  res.statusCode = status;
  res.end(JSON.stringify(payload));
}

export function getQueryParam(req: ApiRequestLike, key: string): string {
  if (req.query && req.query[key] !== undefined) {
    const val = req.query[key];
    return Array.isArray(val) ? String(val[0] ?? '') : String(val);
  }
  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      return parsed.searchParams.get(key) ?? '';
    } catch {
      return '';
    }
  }
  return '';
}

export async function readJsonBodyWithLimit(
  req: ApiRequestLike,
  maxBytes: number = MAX_REQUEST_BODY_BYTES
): Promise<{ ok: true; data: Record<string, unknown> } | { ok: false; status: number; error: string }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > maxBytes) {
        return { ok: false, status: 413, error: 'Request payload too large' };
      }
      try {
        const parsed = JSON.parse(req.body);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { ok: false, status: 400, error: 'JSON object body is required' };
        }
        return { ok: true, data: parsed as Record<string, unknown> };
      } catch {
        return { ok: false, status: 400, error: 'Invalid JSON request body' };
      }
    }
    if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
      const approxBytes = Buffer.byteLength(JSON.stringify(req.body), 'utf8');
      if (approxBytes > maxBytes) {
        return { ok: false, status: 413, error: 'Request payload too large' };
      }
      return { ok: true, data: req.body as Record<string, unknown> };
    }
    return { ok: false, status: 400, error: 'JSON object body is required' };
  }

  if (typeof req.on !== 'function') {
    return { ok: false, status: 400, error: 'Request body is required' };
  }

  return await new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on!('data', (chunk: unknown) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        resolve({ ok: false, status: 413, error: 'Request payload too large' });
        return;
      }
      chunks.push(buf);
    });

    req.on!('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        resolve({ ok: false, status: 400, error: 'JSON request body is required' });
        return;
      }
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          resolve({ ok: false, status: 400, error: 'JSON object body is required' });
          return;
        }
        resolve({ ok: true, data: parsed as Record<string, unknown> });
      } catch {
        resolve({ ok: false, status: 400, error: 'Invalid JSON request body' });
      }
    });

    req.on!('error', () => {
      if (settled) return;
      settled = true;
      resolve({ ok: false, status: 400, error: 'Failed to read request body' });
    });
  });
}

export function isUnlistedSymbolOrName(identifier: string, name?: string): boolean {
  const sym = (identifier || '').toUpperCase().trim();
  const n = (name || '').toUpperCase().trim();
  if (UNLISTED_TICKERS.has(sym)) return true;
  const combined = `${sym} ${n}`;
  return (
    combined.includes('SBI AMC') ||
    combined.includes('SBI-AMC') ||
    combined.includes('SBI_AMC') ||
    combined.includes('SBI FUNDS MANAGEMENT') ||
    combined.includes('SBI ASSET MANAGEMENT') ||
    combined.includes('SBI MUTUAL FUND AMC') ||
    combined.includes('SBI MF AMC') ||
    combined.includes('PRE-IPO') ||
    combined.includes('PREIPO') ||
    combined.includes('UNLISTED')
  );
}

export function getHealthPayload() {
  const now = new Date();
  return {
    status: 'ok' as const,
    timestamp: now.toISOString(),
    marketSession: getMarketSessionSummary(now),
    providers: {
      equities: {
        active: 'Yahoo Finance v8 Chart (Delayed Public Feed)',
        supported: ['NSE', 'BSE', 'ETF'],
        requiresKey: false,
      },
      mutualFunds: {
        active: 'AMFI Open API (api.mfapi.in)',
        supported: ['MUTUAL_FUND'],
        requiresKey: false,
      },
      optionalKeysConfigured: {
        twelveData: Boolean(process.env.TWELVEDATA_API_KEY),
        alphaVantage: Boolean(process.env.ALPHAVANTAGE_API_KEY),
        finnhub: Boolean(process.env.FINNHUB_API_KEY),
      },
    },
  };
}

async function fetchYahooFinanceQuote(ticker: string): Promise<{
  symbol: string;
  price: number;
  previousClose: number;
  marketTime: number;
  currency: string;
  exchange: string;
} | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=1d`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const data = (await response.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            symbol?: string;
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            regularMarketTime?: number;
            currency?: string;
            exchangeName?: string;
          };
        }>;
      };
    };
    const meta = data?.chart?.result?.[0]?.meta;
    if (!meta) return null;

    const regularPrice = meta.regularMarketPrice ?? meta.chartPreviousClose;
    if (typeof regularPrice !== 'number' || !Number.isFinite(regularPrice) || regularPrice <= 0) {
      return null;
    }

    const returnedBase = (meta.symbol || ticker).replace(/\.NS$|\.BO$/, '').toUpperCase();
    const requestedBase = ticker.replace(/\.NS$|\.BO$/, '').toUpperCase();
    if (returnedBase !== requestedBase) {
      return null;
    }

    const prevRaw = meta.chartPreviousClose ?? meta.previousClose ?? regularPrice;
    const previousClose = typeof prevRaw === 'number' && Number.isFinite(prevRaw) && prevRaw > 0 ? prevRaw : regularPrice;
    const marketTime =
      typeof meta.regularMarketTime === 'number' && Number.isFinite(meta.regularMarketTime)
        ? meta.regularMarketTime * 1000
        : Date.now();

    return {
      symbol: meta.symbol || ticker,
      price: regularPrice,
      previousClose,
      marketTime,
      currency: meta.currency || 'INR',
      exchange: meta.exchangeName || (ticker.endsWith('.BO') ? 'BSE' : 'NSE'),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchAmfiNav(schemeCode: string): Promise<{
  schemeName?: string;
  price: number;
  asOfDate?: string;
  changeAmount?: number;
  changePercentage?: number;
} | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(`https://api.mfapi.in/mf/${encodeURIComponent(schemeCode)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const data = (await response.json()) as {
      meta?: { scheme_name?: string };
      data?: Array<{ nav?: string; date?: string }>;
    };
    if (!data?.data || !Array.isArray(data.data) || data.data.length === 0) {
      return null;
    }
    const latest = data.data[0];
    const nav = parseFloat(String(latest?.nav ?? ''));
    if (!Number.isFinite(nav) || nav <= 0) return null;

    let changeAmount: number | undefined;
    let changePercentage: number | undefined;
    if (data.data.length > 1) {
      const prevNav = parseFloat(String(data.data[1]?.nav ?? ''));
      if (Number.isFinite(prevNav) && prevNav > 0) {
        changeAmount = Math.round((nav - prevNav) * 100) / 100;
        changePercentage = Math.round((changeAmount / prevNav) * 10000) / 100;
      }
    }

    return {
      schemeName: data.meta?.scheme_name,
      price: Math.round(nav * 100) / 100,
      asOfDate: latest?.date,
      changeAmount,
      changePercentage,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function resolveStockQuote(
  rawSymbol: string,
  rawName?: string,
  options: StockQuoteOptions = {}
): Promise<MarketApiQuoteResult> {
  const now = new Date();
  const retrievedAt = now.toISOString();
  const symbol = (rawSymbol || '').trim().toUpperCase();
  const name = (rawName || '').trim().toUpperCase();
  const rawExchange = (options.exchange || '').trim().toUpperCase();
  const rawBseCode = (options.bseCode || '').trim();
  const rawIsin = (options.isin || '').trim().toUpperCase();
  const rawProviderSymbol = (options.providerSymbol || '').trim().toUpperCase();

  if (!symbol && !rawBseCode && !rawProviderSymbol) {
    return { status: 400, payload: { error: 'Symbol parameter is required' } };
  }

  // Validate explicit exchange if provided
  let requestedExchange: 'NSE' | 'BSE' | undefined;
  if (rawExchange) {
    if (rawExchange === 'NSE' || rawExchange === 'NSI') {
      requestedExchange = 'NSE';
    } else if (rawExchange === 'BSE' || rawExchange === 'BOM') {
      requestedExchange = 'BSE';
    } else {
      return { status: 400, payload: { error: 'Invalid exchange parameter; use NSE or BSE' } };
    }
  } else if (symbol.endsWith('.BO') || rawProviderSymbol.endsWith('.BO')) {
    requestedExchange = 'BSE';
  } else if (symbol.endsWith('.NS') || rawProviderSymbol.endsWith('.NS')) {
    requestedExchange = 'NSE';
  }

  // Validate optional BSE code / ISIN
  if (rawBseCode && !BSE_CODE_RE.test(rawBseCode)) {
    return { status: 400, payload: { error: 'Invalid 6-digit BSE scrip code format' } };
  }
  if (rawIsin && !ISIN_RE.test(rawIsin)) {
    return { status: 400, payload: { error: 'Invalid ISIN format' } };
  }

  const baseInput = symbol || rawProviderSymbol || rawBseCode;
  const rawClean = baseInput.replace(/\.NS$|\.BO$/, '');
  if (!SAFE_TICKER_RE.test(rawClean)) {
    return { status: 400, payload: { error: 'Invalid stock symbol format' } };
  }

  // Resolve numeric BSE scrip code via allowlisted ticker map (e.g. 500112 -> SBIN)
  const bseLookupCode = rawBseCode || (BSE_CODE_RE.test(rawClean) ? rawClean : undefined);
  const cleanSymbol =
    BSE_CODE_RE.test(rawClean) && BSE_CODE_TO_TICKER[rawClean]
      ? BSE_CODE_TO_TICKER[rawClean]
      : bseLookupCode && BSE_CODE_TO_TICKER[bseLookupCode] && rawClean === bseLookupCode
      ? BSE_CODE_TO_TICKER[bseLookupCode]
      : rawClean;

  if (BSE_CODE_RE.test(cleanSymbol) && !requestedExchange) {
    requestedExchange = 'BSE';
  }

  if (isUnlistedSymbolOrName(cleanSymbol, name)) {
    return {
      status: 200,
      payload: {
        symbolOrIdentifier: cleanSymbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: retrievedAt,
        retrievedAt,
        isSuccess: false,
        isUnlisted: true,
        errorMessage: `${cleanSymbol} is an unlisted equity (Pre-IPO) traded in private/grey markets. Public exchange quote unavailable.`,
      },
    };
  }

  if (cleanSymbol === 'SBI') {
    return {
      status: 400,
      payload: {
        symbolOrIdentifier: 'SBI',
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: retrievedAt,
        retrievedAt,
        isSuccess: false,
        errorMessage:
          "Ambiguous symbol 'SBI'. Please specify exact ticker: SBIN for State Bank of India, SBICARD for SBI Cards, SBILIFE for SBI Life, or SBIFML for SBI Funds Management.",
      },
    };
  }

  // Check verified corporate action remaps BEFORE hitting upstream (never silently substitute!)
  const remap = CORPORATE_ACTION_REMAPS[cleanSymbol];
  if (remap) {
    return {
      status: 404,
      payload: {
        symbolOrIdentifier: cleanSymbol,
        requestedExchange,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        quoteClassification: 'Corporate Action Remapping Required',
        timestamp: retrievedAt,
        retrievedAt,
        isSuccess: false,
        needsRemapping: true,
        remappingReason: remap.reason,
        remappingCandidates: remap.candidates,
        errorMessage: remap.reason,
      },
    };
  }

  // Strict exchange-specific candidate list:
  // If the caller explicitly requested BSE, NEVER return an NSE price (and vice versa).
  const candidateTickers: string[] = [];
  if (rawProviderSymbol && SAFE_TICKER_RE.test(rawProviderSymbol)) {
    const provSuffixOk =
      !requestedExchange ||
      (requestedExchange === 'BSE' && rawProviderSymbol.endsWith('.BO')) ||
      (requestedExchange === 'NSE' && rawProviderSymbol.endsWith('.NS'));
    if (provSuffixOk) {
      candidateTickers.push(rawProviderSymbol);
    }
  }

  if (requestedExchange === 'BSE') {
    const bo = `${cleanSymbol}.BO`;
    if (!candidateTickers.includes(bo)) candidateTickers.push(bo);
  } else if (requestedExchange === 'NSE') {
    const ns = `${cleanSymbol}.NS`;
    if (!candidateTickers.includes(ns)) candidateTickers.push(ns);
  } else {
    for (const t of [`${cleanSymbol}.NS`, `${cleanSymbol}.BO`]) {
      if (!candidateTickers.includes(t)) candidateTickers.push(t);
    }
  }

  for (const ticker of candidateTickers) {
    const quote = await fetchYahooFinanceQuote(ticker);
    if (quote) {
      const actualExchange: 'NSE' | 'BSE' = ticker.endsWith('.BO') ? 'BSE' : 'NSE';
      const changeAmount = Math.round((quote.price - quote.previousClose) * 100) / 100;
      const changePercentage =
        quote.previousClose > 0 ? Math.round((changeAmount / quote.previousClose) * 10000) / 100 : 0;
      const quoteTimestamp = new Date(quote.marketTime).toISOString();
      const tradingDate = getIstParts(new Date(quote.marketTime)).isoDate;
      const { freshness, quoteClassification } = classifyFreshness(actualExchange, tradingDate, now);

      return {
        status: 200,
        payload: {
          symbolOrIdentifier: cleanSymbol,
          providerSymbol: quote.symbol || ticker,
          exchange: actualExchange,
          requestedExchange,
          bseCode: bseLookupCode,
          isin: rawIsin || undefined,
          price: Math.round(quote.price * 100) / 100,
          previousClose: Math.round(quote.previousClose * 100) / 100,
          currency: quote.currency,
          source: actualExchange,
          provider: 'Yahoo Finance v8 Chart',
          timestamp: retrievedAt,
          retrievedAt,
          quoteTimestamp,
          asOfDate: quoteTimestamp,
          tradingDate,
          freshness,
          quoteClassification,
          changeAmount,
          changePercentage,
          isSuccess: true,
        },
      };
    }
  }

  return {
    status: 404,
    payload: {
      symbolOrIdentifier: cleanSymbol,
      requestedExchange,
      bseCode: bseLookupCode,
      isin: rawIsin || undefined,
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      freshness: 'UNAVAILABLE',
      quoteClassification: 'Unavailable',
      timestamp: retrievedAt,
      retrievedAt,
      isSuccess: false,
      errorMessage: requestedExchange
        ? `Could not fetch ${requestedExchange} market quote for ${cleanSymbol}`
        : `Could not fetch market quote for ${cleanSymbol}`,
    },
  };
}

export async function resolveMutualFundNav(rawSchemeCode: string): Promise<MarketApiQuoteResult> {
  const now = new Date();
  const retrievedAt = now.toISOString();
  const schemeCode = (rawSchemeCode || '').trim();
  if (!schemeCode || !SCHEME_CODE_RE.test(schemeCode)) {
    return {
      status: 400,
      payload: { error: 'Valid 5-7 digit numeric schemeCode is required' },
    };
  }

  const nav = await fetchAmfiNav(schemeCode);
  if (nav) {
    const tradingDate = parseAmfiDateIso(nav.asOfDate);
    const { freshness, quoteClassification } = classifyFreshness('AMFI', tradingDate, now);

    return {
      status: 200,
      payload: {
        symbolOrIdentifier: schemeCode,
        providerSymbol: schemeCode,
        exchange: 'AMFI',
        schemeName: nav.schemeName,
        price: nav.price,
        currency: 'INR',
        source: 'AMFI',
        provider: 'AMFI Open API (api.mfapi.in)',
        timestamp: retrievedAt,
        retrievedAt,
        asOfDate: nav.asOfDate,
        tradingDate,
        freshness,
        quoteClassification,
        changeAmount: nav.changeAmount,
        changePercentage: nav.changePercentage,
        isSuccess: true,
      },
    };
  }

  return {
    status: 404,
    payload: {
      symbolOrIdentifier: schemeCode,
      exchange: 'AMFI',
      price: 0,
      currency: 'INR',
      source: 'AMFI',
      freshness: 'UNAVAILABLE',
      quoteClassification: 'Unavailable',
      timestamp: retrievedAt,
      retrievedAt,
      isSuccess: false,
      errorMessage: `AMFI API request for scheme code ${schemeCode} failed.`,
    },
  };
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx]);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function resolveBatchQuotes(rawItems: unknown): Promise<MarketApiQuoteResult> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { status: 400, payload: { error: 'items array is required' } };
  }
  if (rawItems.length > MAX_BATCH_ITEMS) {
    return {
      status: 400,
      payload: { error: `items array cannot exceed ${MAX_BATCH_ITEMS} entries` },
    };
  }

  const retrievedAt = new Date().toISOString();

  const results = await runWithConcurrency(rawItems, MAX_BATCH_CONCURRENCY, async (rawItem) => {
    const item = (rawItem || {}) as {
      type?: unknown;
      identifier?: unknown;
      name?: unknown;
      exchange?: unknown;
      bseCode?: unknown;
      isin?: unknown;
      providerSymbol?: unknown;
    };
    const type = String(item.type || 'STOCK').toUpperCase();
    const id = String(item.identifier || '').trim();
    const name = typeof item.name === 'string' ? item.name : undefined;
    const exchange = typeof item.exchange === 'string' ? item.exchange : undefined;
    const bseCode = typeof item.bseCode === 'string' ? item.bseCode : undefined;
    const isin = typeof item.isin === 'string' ? item.isin : undefined;
    const providerSymbol = typeof item.providerSymbol === 'string' ? item.providerSymbol : undefined;
    const cleanSym = id.replace(/\.NS$|\.BO$/, '').toUpperCase();

    if (type === 'UNLISTED_EQUITY' || type === 'IPO' || isUnlistedSymbolOrName(cleanSym, name)) {
      return {
        identifier: id,
        type,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        retrievedAt,
        isSuccess: false,
        isUnlisted: true,
        errorMessage: `${id} is an unlisted equity / pre-listing IPO. Public market quote unavailable.`,
      };
    }

    if (type === 'GOLD' || type === 'SGB' || type === 'JEWELLERY') {
      return {
        identifier: id,
        type,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'MANUAL',
        retrievedAt,
        isSuccess: false,
        errorMessage: `Automated ${type} valuation is unavailable via public stock/MF feeds. Retaining manual valuation.`,
      };
    }

    if (cleanSym === 'SBI') {
      return {
        identifier: 'SBI',
        type,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        retrievedAt,
        isSuccess: false,
        errorMessage:
          "Ambiguous symbol 'SBI'. Specify SBIN for State Bank of India, SBICARD for SBI Cards, SBILIFE for SBI Life, or SBIFML for SBI Funds Management.",
      };
    }

    if (type === 'MUTUAL_FUND' || type === 'MUTUAL_FUNDS') {
      if (SCHEME_CODE_RE.test(id)) {
        const mfRes = await resolveMutualFundNav(id);
        if (mfRes.payload.isSuccess) {
          return {
            identifier: id,
            type,
            price: mfRes.payload.price,
            currency: 'INR',
            source: 'AMFI',
            exchange: 'AMFI',
            provider: mfRes.payload.provider,
            schemeName: mfRes.payload.schemeName,
            asOfDate: mfRes.payload.asOfDate,
            tradingDate: mfRes.payload.tradingDate,
            freshness: mfRes.payload.freshness,
            quoteClassification: mfRes.payload.quoteClassification,
            retrievedAt,
            changeAmount: mfRes.payload.changeAmount,
            changePercentage: mfRes.payload.changePercentage,
            isSuccess: true,
          };
        }
      }
    } else if (type === 'STOCK' || type === 'ETF') {
      if (!SAFE_TICKER_RE.test(cleanSym) && !(bseCode && BSE_CODE_RE.test(bseCode))) {
        return {
          identifier: id,
          type,
          price: 0,
          currency: 'INR',
          source: 'MANUAL',
          freshness: 'UNAVAILABLE',
          retrievedAt,
          isSuccess: false,
          errorMessage: 'Invalid stock symbol format',
        };
      }
      const quoteRes = await resolveStockQuote(cleanSym, name, {
        exchange,
        bseCode,
        isin,
        providerSymbol,
      });
      if (quoteRes.payload.isSuccess) {
        return {
          identifier: cleanSym,
          type,
          providerSymbol: quoteRes.payload.providerSymbol,
          exchange: quoteRes.payload.exchange,
          requestedExchange: quoteRes.payload.requestedExchange,
          bseCode: quoteRes.payload.bseCode,
          isin: quoteRes.payload.isin,
          price: quoteRes.payload.price,
          previousClose: quoteRes.payload.previousClose,
          currency: quoteRes.payload.currency,
          source: quoteRes.payload.source,
          provider: quoteRes.payload.provider,
          asOfDate: quoteRes.payload.asOfDate,
          quoteTimestamp: quoteRes.payload.quoteTimestamp,
          tradingDate: quoteRes.payload.tradingDate,
          freshness: quoteRes.payload.freshness,
          quoteClassification: quoteRes.payload.quoteClassification,
          retrievedAt,
          changeAmount: quoteRes.payload.changeAmount,
          changePercentage: quoteRes.payload.changePercentage,
          isSuccess: true,
        };
      }
      if (quoteRes.payload.needsRemapping) {
        return {
          identifier: cleanSym,
          type,
          price: 0,
          currency: 'INR',
          source: 'MANUAL',
          freshness: 'UNAVAILABLE',
          retrievedAt,
          isSuccess: false,
          needsRemapping: true,
          remappingReason: quoteRes.payload.remappingReason,
          remappingCandidates: quoteRes.payload.remappingCandidates,
          errorMessage: quoteRes.payload.errorMessage,
        };
      }
    }

    return {
      identifier: id,
      type,
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      freshness: 'UNAVAILABLE',
      retrievedAt,
      isSuccess: false,
      errorMessage: `Quote unavailable for ${id}`,
    };
  });

  return {
    status: 200,
    payload: {
      timestamp: retrievedAt,
      marketSession: getMarketSessionSummary(),
      results,
    },
  };
}
