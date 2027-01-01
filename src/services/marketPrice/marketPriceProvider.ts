/**
 * Canonical Market Price Providers for Indian Financial Markets.
 * Implements market quote fetching from:
 * 1. AMFI Open Data API (api.mfapi.in) for Indian Mutual Funds Daily NAV
 * 2. NSE / BSE Delayed Public Quotes (same-origin server proxy -> Yahoo Finance v8 Chart)
 * 3. Honest manual fallback for Bullion / Gold / SGB / Unlisted securities
 *
 * STRICT STALE-DATA & PROVENANCE RULES:
 * - Absolutely NO hardcoded demo/benchmark prices are returned as market data.
 * - Delayed public quotes and daily AMFI NAVs are NEVER labeled as 'LIVE'.
 * - Exchange-specific requests (NSE vs BSE) are passed through explicitly.
 * - Demerged legacy tickers (e.g. TATAMOTORS) return explicit remapping guidance
 *   instead of silently substituting another entity.
 */

import { MarketPriceProvider, StockQuoteQueryOptions } from './types';
import { MarketPriceResult } from '../../types';
import {
  resolveIndianStockSymbol,
  resolveMutualFundPreset,
  resolveUnlistedSecurity,
  POPULAR_MUTUAL_FUNDS,
} from './indianMarketDirectory';
import { classifyQuoteFreshness, getCorporateActionRemap } from './marketSession';

/**
 * AMFI Open API Mutual Fund NAV Provider
 */
export class MutualFundNavProvider {
  private baseUrl = 'https://api.mfapi.in/mf';

  async getNAV(schemeCodeOrIdentifier: string, fundName?: string): Promise<MarketPriceResult> {
    const startTime = Date.now();
    const fetchedAt = new Date().toISOString();
    const cleanCode = (schemeCodeOrIdentifier || '').trim();

    // 0. Check if this is an unlisted security first (e.g. SBI Funds Management Limited equity)
    const unlisted = resolveUnlistedSecurity(cleanCode) || (fundName ? resolveUnlistedSecurity(fundName) : undefined);
    if (unlisted) {
      return {
        symbolOrIdentifier: unlisted.symbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: fetchedAt,
        fetchedAt,
        retrievedAt: fetchedAt,
        isSuccess: false,
        isUnlisted: true,
        instrumentType: 'UNLISTED_EQUITY',
        providerName: 'Unlisted Equity Registry',
        errorMessage: `${unlisted.name} (${unlisted.symbol}) is an unlisted entity traded in private/grey markets. Current manual valuation retained.`,
        latencyMs: Date.now() - startTime,
      };
    }

    // 1. Direct query if 5-7 digit AMFI numeric scheme code is given
    if (/^\d{5,7}$/.test(cleanCode)) {
      const result = await this.fetchBySchemeCode(cleanCode);
      if (result.isSuccess) return result;
    }

    // 2. Resolve scheme code from directory presets
    const preset = resolveMutualFundPreset(cleanCode) || (fundName ? resolveMutualFundPreset(fundName) : undefined);
    if (preset && preset.schemeCode && /^\d{5,7}$/.test(preset.schemeCode)) {
      const result = await this.fetchBySchemeCode(preset.schemeCode);
      if (result.isSuccess) return result;
    }

    // 3. Dynamic AMFI scheme search by keywords (prefers Direct Plan - Growth only when unspecified)
    const searchTarget = fundName || cleanCode;
    if (searchTarget && searchTarget.length >= 2) {
      try {
        const matchingSchemes = await this.searchSchemes(searchTarget);
        if (matchingSchemes.length > 0) {
          const targetLower = searchTarget.toLowerCase();
          const wantsRegular = targetLower.includes('regular');
          const wantsIdcw = targetLower.includes('idcw') || targetLower.includes('dividend');

          const preferred =
            matchingSchemes.find((s) => {
              const sl = s.schemeName.toLowerCase();
              const planOk = wantsRegular ? sl.includes('regular') : sl.includes('direct');
              const optOk = wantsIdcw ? (sl.includes('idcw') || sl.includes('dividend')) : sl.includes('growth');
              return planOk && optOk;
            }) ||
            matchingSchemes.find((s) => s.schemeName.toLowerCase().includes('growth')) ||
            matchingSchemes[0];

          if (preferred?.schemeCode && /^\d{5,7}$/.test(preferred.schemeCode)) {
            const result = await this.fetchBySchemeCode(preferred.schemeCode);
            if (result.isSuccess) return result;
          }
        }
      } catch {
        // Continue to explicit failure
      }
    }

    // 4. STRICT FAILURE: Do NOT invent a fake price or return benchmark price
    return {
      symbolOrIdentifier: cleanCode || fundName || 'Unknown Fund',
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      exchange: 'AMFI',
      freshness: 'UNAVAILABLE',
      timestamp: fetchedAt,
      fetchedAt,
      retrievedAt: fetchedAt,
      isSuccess: false,
      isStale: true,
      instrumentType: 'MUTUAL_FUND',
      providerName: 'AMFI Open API',
      errorMessage: `Could not retrieve NAV for "${fundName || cleanCode}". Please verify the 6-digit AMFI Scheme Code in holding details.`,
      latencyMs: Date.now() - startTime,
    };
  }

  private async fetchBySchemeCode(schemeCode: string): Promise<MarketPriceResult> {
    const startTime = Date.now();
    const fetchedAt = new Date().toISOString();

    // 1. Try authoritative same-origin API endpoint first
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const serverRes = await fetch(`/api/market-price/mf?schemeCode=${encodeURIComponent(schemeCode)}`, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(timeoutId);
      if (serverRes.ok) {
        const json = await serverRes.json();
        if (json && json.isSuccess && typeof json.price === 'number' && Number.isFinite(json.price) && json.price > 0) {
          const classified = classifyQuoteFreshness({
            source: 'AMFI',
            asOfDate: json.asOfDate || json.tradingDate,
          });
          return {
            ...json,
            fetchedAt,
            retrievedAt: json.retrievedAt || fetchedAt,
            dataAsOf: json.asOfDate,
            tradingDate: json.tradingDate || classified.tradingDate,
            freshness: json.freshness && json.freshness !== 'LIVE' ? json.freshness : classified.freshness,
            quoteClassification: json.quoteClassification || classified.quoteClassification,
            instrumentType: 'MUTUAL_FUND',
            providerName: json.provider || 'AMFI Open API (via Afinity Server)',
            latencyMs: Date.now() - startTime,
          };
        }
      }
    } catch {
      // Same-origin API unreachable or returned malformed payload; continue to direct AMFI mirror
    }

    // 2. Direct client fetch to AMFI Open API mirror (api.mfapi.in)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const response = await fetch(`${this.baseUrl}/${schemeCode}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (data?.data && Array.isArray(data.data) && data.data.length > 0) {
          const latest = data.data[0];
          const nav = parseFloat(latest.nav);
          if (!isNaN(nav) && Number.isFinite(nav) && nav > 0) {
            let changeAmount: number | undefined;
            let changePercentage: number | undefined;

            if (data.data.length > 1) {
              const prevNav = parseFloat(data.data[1].nav);
              if (!isNaN(prevNav) && Number.isFinite(prevNav) && prevNav > 0) {
                changeAmount = Math.round((nav - prevNav) * 100) / 100;
                changePercentage = Math.round((changeAmount / prevNav) * 10000) / 100;
              }
            }

            const classified = classifyQuoteFreshness({
              source: 'AMFI',
              asOfDate: latest.date,
            });

            return {
              symbolOrIdentifier: schemeCode,
              providerSymbol: schemeCode,
              schemeName: data?.meta?.scheme_name,
              price: Math.round(nav * 100) / 100,
              currency: 'INR',
              source: 'AMFI',
              exchange: 'AMFI',
              timestamp: fetchedAt,
              fetchedAt,
              retrievedAt: fetchedAt,
              asOfDate: latest.date,
              dataAsOf: latest.date,
              tradingDate: classified.tradingDate,
              marketDate: latest.date,
              freshness: classified.freshness,
              quoteClassification: classified.quoteClassification,
              changeAmount,
              changePercentage,
              isSuccess: true,
              instrumentType: 'MUTUAL_FUND',
              providerName: 'AMFI Open API (api.mfapi.in)',
              provider: 'AMFI Open API (api.mfapi.in)',
              latencyMs: Date.now() - startTime,
            };
          }
        }
      }
    } catch {
      // Direct network failure
    }

    return {
      symbolOrIdentifier: schemeCode,
      price: 0,
      currency: 'INR',
      source: 'AMFI',
      exchange: 'AMFI',
      freshness: 'UNAVAILABLE',
      timestamp: fetchedAt,
      fetchedAt,
      retrievedAt: fetchedAt,
      isSuccess: false,
      isStale: true,
      instrumentType: 'MUTUAL_FUND',
      providerName: 'AMFI Open API',
      errorMessage: `AMFI API request for scheme code ${schemeCode} failed.`,
      latencyMs: Date.now() - startTime,
    };
  }

  async searchSchemes(query: string): Promise<Array<{ schemeCode: string; schemeName: string }>> {
    if (!query || query.trim().length < 2) return [];
    const cleanQ = query.trim();

    if (
      cleanQ.toUpperCase().includes('AMC') ||
      cleanQ.toUpperCase().includes('MANAGEMENT LIMITED') ||
      cleanQ.toUpperCase().includes('MANAGEMENT LTD') ||
      resolveUnlistedSecurity(cleanQ)
    ) {
      return [];
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(`${this.baseUrl}/search?q=${encodeURIComponent(cleanQ)}`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data) && data.length > 0) {
          return data.slice(0, 15).map((item: { schemeCode: string | number; schemeName: string }) => ({
            schemeCode: String(item.schemeCode),
            schemeName: item.schemeName,
          }));
        }
      }
    } catch {
      // Fallback to local directory
    }

    const qLower = cleanQ.toLowerCase();
    return POPULAR_MUTUAL_FUNDS.filter(
      (f) =>
        f.name.toLowerCase().includes(qLower) ||
        f.schemeCode.includes(qLower) ||
        f.aliases?.some((a) => a.toLowerCase() === qLower)
    ).map((f) => ({
      schemeCode: f.schemeCode,
      schemeName: f.name,
    }));
  }
}

/**
 * Indian Equities & ETF Stock Price Provider (Exchange-specific NSE / BSE)
 */
export class StockPriceProvider {
  async getPrice(symbolOrName: string, options: StockQuoteQueryOptions = {}): Promise<MarketPriceResult> {
    const startTime = Date.now();
    const fetchedAt = new Date().toISOString();
    const rawInput = (symbolOrName || '').trim();

    // 0. Check if this is an unlisted security first (e.g., SBI Funds Management Limited)
    const unlisted = resolveUnlistedSecurity(rawInput) || (options.name ? resolveUnlistedSecurity(options.name) : undefined);
    if (unlisted) {
      return {
        symbolOrIdentifier: unlisted.symbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: fetchedAt,
        fetchedAt,
        retrievedAt: fetchedAt,
        isSuccess: false,
        isUnlisted: true,
        instrumentType: 'UNLISTED_EQUITY',
        providerName: 'Unlisted Equity Registry',
        errorMessage: `${unlisted.name} (${unlisted.symbol}) is an unlisted equity traded in private/grey markets. Current manual valuation retained.`,
        latencyMs: Date.now() - startTime,
      };
    }

    // 0b. Disambiguate bare 'SBI' symbol
    if (rawInput.toUpperCase() === 'SBI') {
      return {
        symbolOrIdentifier: 'SBI',
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: fetchedAt,
        fetchedAt,
        retrievedAt: fetchedAt,
        isSuccess: false,
        errorMessage:
          "Ambiguous ticker 'SBI'. Specify SBIN for State Bank of India, SBICARD for SBI Cards, SBILIFE for SBI Life, or SBIFML for SBI Funds Management.",
        latencyMs: Date.now() - startTime,
      };
    }

    // 0c. Verified corporate action remaps (never silently substitute!)
    const remap = getCorporateActionRemap(rawInput);
    if (remap) {
      return {
        symbolOrIdentifier: remap.legacySymbol,
        requestedExchange: options.exchange,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        quoteClassification: 'Corporate Action Remapping Required',
        timestamp: fetchedAt,
        fetchedAt,
        retrievedAt: fetchedAt,
        isSuccess: false,
        needsRemapping: true,
        remappingReason: remap.summary,
        remappingCandidates: remap.candidates,
        errorMessage: remap.summary,
        latencyMs: Date.now() - startTime,
      };
    }

    // 1. Resolve ticker symbol from stock directory / ETF directory
    const resolvedStock = resolveIndianStockSymbol(rawInput);
    const cleanSymbol = resolvedStock?.symbol || rawInput.toUpperCase().replace(/\.NS$|\.BO$/, '').trim();
    const resolvedExchange =
      options.exchange?.toUpperCase() === 'BSE' || rawInput.toUpperCase().endsWith('.BO')
        ? 'BSE'
        : options.exchange?.toUpperCase() === 'NSE' || rawInput.toUpperCase().endsWith('.NS')
        ? 'NSE'
        : undefined;

    if (!cleanSymbol) {
      return {
        symbolOrIdentifier: rawInput,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: fetchedAt,
        fetchedAt,
        retrievedAt: fetchedAt,
        isSuccess: false,
        errorMessage: 'Invalid or empty stock symbol',
        latencyMs: Date.now() - startTime,
      };
    }

    // 2. Authoritative same-origin API endpoint ONLY (no untrusted public CORS proxies)
    const params = new URLSearchParams({ symbol: cleanSymbol });
    if (options.name) params.set('name', options.name);
    if (resolvedExchange) params.set('exchange', resolvedExchange);
    if (options.bseCode || resolvedStock?.bseCode) {
      params.set('bseCode', options.bseCode || resolvedStock!.bseCode!);
    }
    if (options.isin || resolvedStock?.isin) {
      params.set('isin', options.isin || resolvedStock!.isin!);
    }
    if (options.providerSymbol) {
      params.set('providerSymbol', options.providerSymbol);
    }

    let apiErrorMessage: string | undefined;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);
      const serverRes = await fetch(`/api/market-price/stock?${params.toString()}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const contentType = serverRes.headers?.get?.('content-type') || '';
      if (contentType && !contentType.includes('application/json')) {
        apiErrorMessage = `Market API endpoint returned non-JSON response (${serverRes.status}) for "${cleanSymbol}".`;
      } else {
        const json = await serverRes.json();
        if (serverRes.ok && json && json.isSuccess && typeof json.price === 'number' && Number.isFinite(json.price) && json.price > 0) {
          const returnedBase = String(json.symbolOrIdentifier || cleanSymbol)
            .replace(/\.NS$|\.BO$/, '')
            .toUpperCase();
          if (returnedBase === cleanSymbol) {
            const actualSource = (json.source || resolvedExchange || 'NSE').toUpperCase();
            if (resolvedExchange && actualSource !== resolvedExchange) {
              apiErrorMessage = `Exchange mismatch: requested ${resolvedExchange} quote for "${cleanSymbol}", received ${actualSource}.`;
            } else {
              const classified = classifyQuoteFreshness({
                source: actualSource,
                asOfDate: json.quoteTimestamp || json.asOfDate,
              });
              return {
                ...json,
                fetchedAt,
                retrievedAt: json.retrievedAt || fetchedAt,
                dataAsOf: json.asOfDate,
                tradingDate: json.tradingDate || classified.tradingDate,
                freshness: json.freshness && json.freshness !== 'LIVE' ? json.freshness : classified.freshness,
                quoteClassification: json.quoteClassification || classified.quoteClassification,
                instrumentType: resolvedStock?.isEtf ? 'ETF' : 'STOCK',
                providerName: json.provider || 'Yahoo Finance v8 Chart (via Afinity Server)',
                latencyMs: Date.now() - startTime,
              };
            }
          } else {
            apiErrorMessage = `Market API returned mismatched symbol "${returnedBase}" for requested "${cleanSymbol}".`;
          }
        } else if (json?.isUnlisted) {
          return {
            symbolOrIdentifier: cleanSymbol,
            price: 0,
            currency: 'INR',
            source: 'MANUAL',
            exchange: 'MANUAL',
            freshness: 'UNAVAILABLE',
            timestamp: fetchedAt,
            fetchedAt,
            retrievedAt: fetchedAt,
            isSuccess: false,
            isUnlisted: true,
            instrumentType: 'UNLISTED_EQUITY',
            providerName: 'Afinity Server',
            errorMessage: json.errorMessage || `${cleanSymbol} is unlisted. Manual valuation retained.`,
            latencyMs: Date.now() - startTime,
          };
        } else if (json?.needsRemapping) {
          return {
            symbolOrIdentifier: cleanSymbol,
            requestedExchange: resolvedExchange,
            price: 0,
            currency: 'INR',
            source: 'MANUAL',
            freshness: 'UNAVAILABLE',
            quoteClassification: 'Corporate Action Remapping Required',
            timestamp: fetchedAt,
            fetchedAt,
            retrievedAt: fetchedAt,
            isSuccess: false,
            needsRemapping: true,
            remappingReason: json.remappingReason,
            remappingCandidates: json.remappingCandidates,
            providerName: 'Afinity Server',
            errorMessage: json.errorMessage || json.remappingReason,
            latencyMs: Date.now() - startTime,
          };
        } else if (typeof json?.errorMessage === 'string' && json.errorMessage.trim()) {
          apiErrorMessage = json.errorMessage;
        }
      }
    } catch {
      apiErrorMessage = `Same-origin market quote API is unavailable for "${cleanSymbol}".`;
    }

    // 3. STRICT FAILURE: Never route tickers through third-party public CORS proxies or invent a price
    return {
      symbolOrIdentifier: cleanSymbol,
      requestedExchange: resolvedExchange,
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      freshness: 'UNAVAILABLE',
      timestamp: fetchedAt,
      fetchedAt,
      retrievedAt: fetchedAt,
      isSuccess: false,
      isStale: true,
      instrumentType: resolvedStock?.isEtf ? 'ETF' : 'STOCK',
      providerName: 'Afinity Same-Origin Market API',
      errorMessage:
        apiErrorMessage ||
        `Could not fetch market quote for "${cleanSymbol}". Retaining current manual price without altering portfolio.`,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * ETF Price Provider (Dedicated wrapper over StockPriceProvider)
 */
export class EtfPriceProvider extends StockPriceProvider {
  async getEtfPrice(symbolOrName: string, options: StockQuoteQueryOptions = {}): Promise<MarketPriceResult> {
    return await this.getPrice(symbolOrName, options);
  }
}

/**
 * Gold & Sovereign Gold Bond (SGB) Provider
 *
 * UNIT & INSTRUMENT SAFETY:
 * A GOLDBEES ETF unit quote represents an exchange-traded fund share, NOT a guaranteed
 * 1-gram physical gold spot price, 10-gram bar price, Sovereign Gold Bond (SGB) unit,
 * or jewellery valuation (making charges, purity, GST). Therefore this provider NEVER
 * multiplies or assigns GOLDBEES ETF prices to physical gold, SGB, or jewellery holdings.
 */
export class GoldPriceProvider {
  async getGoldPrice(unit: string = 'GRAM', assetType: string = 'GOLD'): Promise<MarketPriceResult> {
    const fetchedAt = new Date().toISOString();
    const normalizedUnit = (unit || 'GRAM').toString().trim().toUpperCase();
    const normalizedType = (assetType || 'GOLD').toString().trim().toUpperCase();

    return {
      symbolOrIdentifier: `${normalizedType}_${normalizedUnit}`,
      price: 0,
      currency: 'INR',
      source: 'MANUAL',
      exchange: 'MANUAL',
      freshness: 'MANUAL',
      timestamp: fetchedAt,
      fetchedAt,
      retrievedAt: fetchedAt,
      isSuccess: false,
      isStale: true,
      instrumentType: 'GOLD',
      providerName: 'Manual Bullion Valuation',
      errorMessage:
        normalizedType === 'SGB'
          ? `Automated Sovereign Gold Bond (SGB) market quote is unavailable (Gold ETF unit prices cannot be substituted for SGB units). Retaining current manual valuation.`
          : `Automated physical gold quote (${normalizedUnit}) is unavailable (GOLDBEES ETF unit prices cannot be substituted for physical gold, 10g bars, or jewellery). Retaining current manual valuation.`,
    };
  }
}

// Backwards compatibility aliases
export const AmfiMutualFundProvider = MutualFundNavProvider;
export const NseStockPriceProvider = StockPriceProvider;

/**
 * Composite Market Price Provider implementing the unified MarketPriceProvider interface.
 */
export class CompositeMarketPriceProvider implements MarketPriceProvider {
  name = 'Afinity Market Data Engine (Yahoo Finance Delayed + AMFI Daily NAV)';
  private mfProvider = new MutualFundNavProvider();
  private stockProvider = new StockPriceProvider();
  private etfProvider = new EtfPriceProvider();
  private goldProvider = new GoldPriceProvider();

  async getStockPrice(symbol: string, options?: StockQuoteQueryOptions): Promise<MarketPriceResult> {
    if (!symbol || !symbol.trim()) {
      const ts = new Date().toISOString();
      return {
        symbolOrIdentifier: symbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: ts,
        fetchedAt: ts,
        isSuccess: false,
        errorMessage: 'Stock ticker / symbol is required',
      };
    }
    return await this.stockProvider.getPrice(symbol, options);
  }

  async getEtfPrice(symbol: string, options?: StockQuoteQueryOptions): Promise<MarketPriceResult> {
    if (!symbol || !symbol.trim()) {
      const ts = new Date().toISOString();
      return {
        symbolOrIdentifier: symbol,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: ts,
        fetchedAt: ts,
        isSuccess: false,
        errorMessage: 'ETF symbol is required',
      };
    }
    return await this.etfProvider.getEtfPrice(symbol, options);
  }

  async getMutualFundNAV(schemeCodeOrIdentifier: string, fundName?: string): Promise<MarketPriceResult> {
    if (!schemeCodeOrIdentifier && !fundName) {
      const ts = new Date().toISOString();
      return {
        symbolOrIdentifier: '',
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: ts,
        fetchedAt: ts,
        isSuccess: false,
        errorMessage: 'Scheme code or fund name is required',
      };
    }
    return await this.mfProvider.getNAV(schemeCodeOrIdentifier, fundName);
  }

  async getGoldPrice(unit: string = 'GRAM', assetType: string = 'GOLD'): Promise<MarketPriceResult> {
    return await this.goldProvider.getGoldPrice(unit, assetType);
  }

  async searchMutualFunds(query: string): Promise<Array<{ schemeCode: string; schemeName: string }>> {
    return await this.mfProvider.searchSchemes(query);
  }
}

export const defaultMarketPriceProvider = new CompositeMarketPriceProvider();
