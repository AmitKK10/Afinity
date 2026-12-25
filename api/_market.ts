/**
 * Shared Market Price API Engine for both Express (server.ts) and Vercel Serverless Functions (api/*).
 *
 * Single source of truth for:
 * - Ticker & scheme-code input validation
 * - Request size & batch limits
 * - Upstream fetch timeouts (6s AbortController)
 * - Unlisted equity & ambiguous ticker protection
 * - Strict finite positive price & symbol identity checks
 *
 * Uses zero external dependencies so it runs natively on Node 20/22 in both runtimes.
 */

export const SAFE_TICKER_RE = /^[A-Z0-9&._-]{1,25}$/;
export const SCHEME_CODE_RE = /^\d{5,7}$/;
export const MAX_BATCH_ITEMS = 50;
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
  // If Express or Vercel already parsed req.body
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

export function getHealthPayload(): { status: 'ok'; timestamp: string } {
  return { status: 'ok', timestamp: new Date().toISOString() };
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

export async function resolveStockQuote(rawSymbol: string, rawName?: string): Promise<MarketApiQuoteResult> {
  const symbol = (rawSymbol || '').trim().toUpperCase();
  const name = (rawName || '').trim().toUpperCase();
  if (!symbol) {
    return { status: 400, payload: { error: 'Symbol parameter is required' } };
  }

  const cleanSymbol = symbol.replace(/\.NS$|\.BO$/, '');
  if (!SAFE_TICKER_RE.test(cleanSymbol)) {
    return { status: 400, payload: { error: 'Invalid stock symbol format' } };
  }

  if (isUnlistedSymbolOrName(cleanSymbol, name)) {
    return {
      status: 200,
      payload: {
        symbolOrIdentifier: cleanSymbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        timestamp: new Date().toISOString(),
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
        timestamp: new Date().toISOString(),
        isSuccess: false,
        errorMessage:
          "Ambiguous symbol 'SBI'. Please specify exact ticker: SBIN for State Bank of India, SBICARD for SBI Cards, SBILIFE for SBI Life, or SBIFML for SBI Funds Management.",
      },
    };
  }

  for (const ticker of [`${cleanSymbol}.NS`, `${cleanSymbol}.BO`]) {
    const quote = await fetchYahooFinanceQuote(ticker);
    if (quote) {
      const changeAmount = Math.round((quote.price - quote.previousClose) * 100) / 100;
      const changePercentage =
        quote.previousClose > 0 ? Math.round((changeAmount / quote.previousClose) * 10000) / 100 : 0;
      return {
        status: 200,
        payload: {
          symbolOrIdentifier: cleanSymbol,
          price: Math.round(quote.price * 100) / 100,
          currency: quote.currency,
          source: ticker.endsWith('.BO') ? 'BSE' : 'NSE',
          timestamp: new Date().toISOString(),
          asOfDate: new Date(quote.marketTime).toISOString(),
          freshness: 'LIVE',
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
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      timestamp: new Date().toISOString(),
      isSuccess: false,
      errorMessage: `Could not fetch live market quote for ${cleanSymbol}`,
    },
  };
}

export async function resolveMutualFundNav(rawSchemeCode: string): Promise<MarketApiQuoteResult> {
  const schemeCode = (rawSchemeCode || '').trim();
  if (!schemeCode || !SCHEME_CODE_RE.test(schemeCode)) {
    return {
      status: 400,
      payload: { error: 'Valid 5-7 digit numeric schemeCode is required' },
    };
  }

  const nav = await fetchAmfiNav(schemeCode);
  if (nav) {
    return {
      status: 200,
      payload: {
        symbolOrIdentifier: schemeCode,
        schemeName: nav.schemeName,
        price: nav.price,
        currency: 'INR',
        source: 'AMFI',
        timestamp: new Date().toISOString(),
        asOfDate: nav.asOfDate,
        freshness: 'LIVE',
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
      price: 0,
      currency: 'INR',
      source: 'AMFI',
      timestamp: new Date().toISOString(),
      isSuccess: false,
      errorMessage: `AMFI API request for scheme code ${schemeCode} failed.`,
    },
  };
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

  const results = await Promise.all(
    rawItems.map(async (rawItem) => {
      const item = (rawItem || {}) as { type?: unknown; identifier?: unknown; name?: unknown };
      const type = String(item.type || 'STOCK').toUpperCase();
      const id = String(item.identifier || '').trim();
      const name = typeof item.name === 'string' ? item.name : undefined;
      const cleanSym = id.replace(/\.NS$|\.BO$/, '').toUpperCase();

      if (type === 'UNLISTED_EQUITY' || type === 'IPO' || isUnlistedSymbolOrName(cleanSym, name)) {
        return {
          identifier: id,
          type,
          price: 0,
          currency: 'INR',
          source: 'MANUAL',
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
          isSuccess: false,
          errorMessage:
            "Ambiguous symbol 'SBI'. Specify SBIN for State Bank of India, SBICARD for SBI Cards, SBILIFE for SBI Life, or SBIFML for SBI Funds Management.",
        };
      }

      if (type === 'MUTUAL_FUND' || type === 'MUTUAL_FUNDS') {
        if (SCHEME_CODE_RE.test(id)) {
          const nav = await fetchAmfiNav(id);
          if (nav) {
            return {
              identifier: id,
              type,
              price: nav.price,
              currency: 'INR',
              source: 'AMFI',
              asOfDate: nav.asOfDate,
              changeAmount: nav.changeAmount,
              changePercentage: nav.changePercentage,
              isSuccess: true,
            };
          }
        }
      } else if (type === 'STOCK' || type === 'ETF') {
        if (!SAFE_TICKER_RE.test(cleanSym)) {
          return {
            identifier: id,
            type,
            price: 0,
            currency: 'INR',
            source: 'MANUAL',
            isSuccess: false,
            errorMessage: 'Invalid stock symbol format',
          };
        }
        const quoteRes = await resolveStockQuote(cleanSym, name);
        if (quoteRes.payload.isSuccess) {
          return {
            identifier: cleanSym,
            type,
            price: quoteRes.payload.price,
            currency: quoteRes.payload.currency,
            source: quoteRes.payload.source,
            asOfDate: quoteRes.payload.asOfDate,
            changeAmount: quoteRes.payload.changeAmount,
            changePercentage: quoteRes.payload.changePercentage,
            isSuccess: true,
          };
        }
      }

      return {
        identifier: id,
        type,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        isSuccess: false,
        errorMessage: `Quote unavailable for ${id}`,
      };
    })
  );

  return {
    status: 200,
    payload: {
      timestamp: new Date().toISOString(),
      results,
    },
  };
}
