/**
 * Afinity Centralized Investment Market Price Refresh Service
 * Orchestrates exchange-specific market updates, symbol deduplication, in-flight request
 * coalescing, bounded concurrency, out-of-order response protection, manual-lock preservation,
 * and persistent audit logging with strict protection against stale/mock data.
 */

import {
  InvestmentHolding,
  InvestmentPriceRefreshFrequency,
  InvestmentPriceStatus,
  PortfolioPriceRefreshSummary,
  MarketPriceResult,
} from '../../types';
import { MarketPriceProvider, RefreshPortfolioOptions } from './types';
import { defaultMarketPriceProvider } from './marketPriceProvider';
import { resolveUnlistedSecurity, resolveIndianStockSymbol } from './indianMarketDirectory';
import {
  classifyQuoteFreshness,
  getCorporateActionRemap,
  parseMarketDateString,
} from './marketSession';
import { repository } from '../repository';
import { getVaultResetGeneration, isVaultGenerationCurrent } from '../../utils/appSafety';

// Default interval values in milliseconds
export const REFRESH_INTERVAL_HOURS: Record<InvestmentPriceRefreshFrequency, number> = {
  twice_daily: 12,
  once_daily: 24,
  manual_only: Infinity,
};

export const MAX_CONCURRENT_REQUESTS = 4;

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

export class MarketPriceService {
  private provider: MarketPriceProvider;
  private isRefreshing: boolean = false;
  private inFlightRequests = new Map<string, Promise<MarketPriceResult>>();
  private latestRequestSeqByHolding = new Map<string, number>();
  private requestSeqCounter = 0;

  constructor(provider: MarketPriceProvider = defaultMarketPriceProvider) {
    this.provider = provider;
  }

  /**
   * Set a custom or replaced provider
   */
  setProvider(provider: MarketPriceProvider) {
    this.provider = provider;
  }

  /**
   * Get active provider instance
   */
  getProvider(): MarketPriceProvider {
    return this.provider;
  }

  /**
   * Build a canonical deduplication key honoring exchange and instrument type.
   */
  getResolutionKey(holding: InvestmentHolding): string {
    const rawType = (holding.assetType || holding.type || 'STOCK').toString().toUpperCase();
    const holdingNameUpper = (holding.displayName || holding.name || '').toUpperCase();
    const holdingSymUpper = (holding.symbol || '').toUpperCase();
    const exchange = (holding.exchange || '').toString().toUpperCase();

    if (
      rawType === 'UNLISTED_EQUITY' ||
      holding.priceStatus === 'unlisted' ||
      resolveUnlistedSecurity(holdingNameUpper) ||
      resolveUnlistedSecurity(holdingSymUpper)
    ) {
      return `UNLISTED:${holding.symbol || holding.name}`;
    }
    if (rawType === 'IPO') {
      return `IPO:${holding.symbol || holding.name}`;
    }
    if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
      return `MF:${holding.schemeCode || holding.symbol || holding.name}`;
    }
    if (rawType === 'SGB') {
      return `SGB:${holding.symbol || holding.name}:${holding.unit || 'UNIT'}`;
    }
    if (rawType === 'GOLD' || rawType === 'JEWELLERY') {
      return `GOLD:${holding.unit || 'GRAM'}`;
    }
    const baseSym = (holding.symbol || holding.name).toUpperCase().replace(/\.NS$|\.BO$/, '').trim();
    const exSuffix = exchange === 'BSE' || exchange === 'NSE' ? `:${exchange}` : '';
    if (rawType === 'ETF') {
      return `ETF:${baseSym}${exSuffix}`;
    }
    return `STOCK:${baseSym}${exSuffix}`;
  }

  /**
   * Deduplicate concurrent fetches for the same instrument + exchange key.
   */
  async fetchQuoteDeduplicated(
    key: string,
    fetcher: () => Promise<MarketPriceResult>
  ): Promise<MarketPriceResult> {
    const existing = this.inFlightRequests.get(key);
    if (existing) {
      return existing;
    }

    const promise = fetcher().finally(() => {
      this.inFlightRequests.delete(key);
    });
    this.inFlightRequests.set(key, promise);
    return promise;
  }

  /**
   * Check if a newer quote has already been recorded than the incoming response.
   */
  isQuoteOutOfOrder(holding: InvestmentHolding, result: MarketPriceResult): boolean {
    const existingRaw = holding.priceAsOfDate || holding.priceTradingDate;
    const incomingRaw = result.quoteTimestamp || result.asOfDate || result.tradingDate;
    if (!existingRaw || !incomingRaw) return false;

    const existingParsed = parseMarketDateString(existingRaw);
    const incomingParsed = parseMarketDateString(incomingRaw);
    if (!existingParsed.epochMs || !incomingParsed.epochMs) return false;

    // Only reject when incoming quote is meaningfully older (> 60s) than existing valid market quote
    const existingSrc = (holding.priceSource || 'MANUAL').toString().toUpperCase();
    if (existingSrc === 'MANUAL' || existingSrc === 'UNKNOWN') return false;
    return incomingParsed.epochMs < existingParsed.epochMs - 60_000;
  }

  /**
   * Check if a specific holding is due for a price refresh based on its last updated time,
   * manual valuation lock, and listing eligibility.
   */
  isHoldingDueForRefresh(
    holding: InvestmentHolding,
    frequency: InvestmentPriceRefreshFrequency = 'twice_daily',
    force: boolean = false
  ): boolean {
    // Never auto-refresh archived holdings
    if (holding.status === 'archived') return false;

    // Manual valuation lock protects the holding from automated overwrites
    if (holding.manualPriceLocked) return false;

    // Unlisted equities and IPO applications/holdings do not have public exchange auto-refreshes
    const rawType = (holding.assetType || holding.type || '').toString().toUpperCase();
    const holdingName = (holding.displayName || holding.name || '').toUpperCase();
    const holdingSymbol = (holding.symbol || '').toUpperCase();
    if (
      rawType === 'UNLISTED_EQUITY' ||
      rawType === 'IPO' ||
      rawType === 'GOLD' ||
      rawType === 'SGB' ||
      rawType === 'JEWELLERY' ||
      holding.priceStatus === 'unlisted' ||
      resolveUnlistedSecurity(holdingName) ||
      resolveUnlistedSecurity(holdingSymbol)
    ) {
      return false;
    }

    if (force) return true;
    if (frequency === 'manual_only') return false;

    const lastUpdated = holding.priceUpdatedAt || holding.updatedAt || holding.lastUpdated;
    if (!lastUpdated) return true;

    const lastTime = new Date(lastUpdated).getTime();
    if (isNaN(lastTime)) return true;

    const intervalMs = REFRESH_INTERVAL_HOURS[frequency] * 60 * 60 * 1000;
    const now = Date.now();

    return now - lastTime >= intervalMs;
  }

  /**
   * Compute the next eligible refresh time string
   */
  getNextEligibleRefreshDate(
    lastRefreshedAt: string | undefined,
    frequency: InvestmentPriceRefreshFrequency = 'twice_daily'
  ): Date | null {
    if (frequency === 'manual_only') return null;
    if (!lastRefreshedAt) return new Date();

    const lastTime = new Date(lastRefreshedAt).getTime();
    if (isNaN(lastTime)) return new Date();

    const intervalMs = REFRESH_INTERVAL_HOURS[frequency] * 60 * 60 * 1000;
    return new Date(lastTime + intervalMs);
  }

  /**
   * Determine the honest current price status badge for an individual holding.
   */
  getHoldingPriceStatus(
    holding: InvestmentHolding,
    _frequency: InvestmentPriceRefreshFrequency = 'twice_daily'
  ): InvestmentPriceStatus {
    const rawType = (holding.assetType || holding.type || '').toString().toUpperCase();
    const holdingName = (holding.displayName || holding.name || '').toUpperCase();
    const holdingSymbol = (holding.symbol || '').toUpperCase();
    if (
      rawType === 'UNLISTED_EQUITY' ||
      rawType === 'IPO' ||
      holding.priceStatus === 'unlisted' ||
      resolveUnlistedSecurity(holdingName) ||
      resolveUnlistedSecurity(holdingSymbol)
    ) {
      return 'unlisted';
    }

    if (holding.manualPriceLocked) {
      return 'manual';
    }

    if (holding.priceFailureReason && !holding.priceUpdatedAt) {
      return 'failed';
    }

    const source = (holding.priceSource || '').toString().toUpperCase();
    if (source === 'MANUAL' || source === 'UNKNOWN' || !source) {
      return 'manual';
    }

    const classified = classifyQuoteFreshness({
      source,
      asOfDate: holding.priceTradingDate || holding.priceAsOfDate || holding.priceUpdatedAt,
    });

    if (classified.freshness === 'STALE') return 'stale';
    if (classified.freshness === 'RECENT_CLOSE' || classified.freshness === 'WEEKEND_CLOSE') {
      return 'recent';
    }
    return 'updated';
  }

  private async fetchForHolding(representative: InvestmentHolding, now: string): Promise<MarketPriceResult> {
    const rawType = (representative.assetType || representative.type || 'STOCK').toString().toUpperCase();
    const repNameUpper = (representative.displayName || representative.name || '').toUpperCase();
    const repSymUpper = (representative.symbol || '').toUpperCase();

    if (
      rawType === 'UNLISTED_EQUITY' ||
      representative.priceStatus === 'unlisted' ||
      resolveUnlistedSecurity(repNameUpper) ||
      resolveUnlistedSecurity(repSymUpper)
    ) {
      const unlistedItem = resolveUnlistedSecurity(repSymUpper) || resolveUnlistedSecurity(repNameUpper);
      return {
        symbolOrIdentifier: unlistedItem?.symbol || representative.symbol || representative.name,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: now,
        fetchedAt: now,
        isSuccess: false,
        isUnlisted: true,
        instrumentType: 'UNLISTED_EQUITY',
        providerName: 'Unlisted Equity Registry',
        errorMessage: `${unlistedItem?.name || representative.name} is an unlisted security. Public exchange quote unavailable.`,
      };
    }

    if (rawType === 'IPO') {
      return {
        symbolOrIdentifier: representative.symbol || representative.name,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        exchange: 'MANUAL',
        freshness: 'UNAVAILABLE',
        timestamp: now,
        fetchedAt: now,
        isSuccess: false,
        errorMessage: 'IPO holding awaiting public secondary listing. Secondary market quote unavailable.',
      };
    }

    if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
      const codeOrName = representative.schemeCode || representative.symbol || representative.name;
      return await this.provider.getMutualFundNAV(codeOrName, representative.name);
    }

    if (rawType === 'GOLD' || rawType === 'SGB' || rawType === 'JEWELLERY') {
      return await this.provider.getGoldPrice(representative.unit || 'GRAM', rawType);
    }

    const queryOptions = {
      exchange:
        representative.exchange === 'NSE' || representative.exchange === 'BSE'
          ? representative.exchange
          : undefined,
      bseCode: representative.bseCode,
      isin: representative.isin,
      providerSymbol: representative.providerSymbol,
      name: representative.name,
    };

    const symbol = representative.symbol || representative.bseCode || representative.name;
    const remap = getCorporateActionRemap(symbol);
    if (remap) {
      return {
        symbolOrIdentifier: remap.legacySymbol,
        requestedExchange: queryOptions.exchange,
        price: 0,
        currency: 'INR',
        source: 'MANUAL',
        freshness: 'UNAVAILABLE',
        quoteClassification: 'Corporate Action Remapping Required',
        timestamp: now,
        fetchedAt: now,
        isSuccess: false,
        needsRemapping: true,
        remappingReason: remap.summary,
        remappingCandidates: remap.candidates,
        errorMessage: remap.summary,
      };
    }

    if (rawType === 'ETF' && this.provider.getEtfPrice) {
      return await this.provider.getEtfPrice(symbol, queryOptions);
    }

    return await this.provider.getStockPrice(symbol, queryOptions);
  }

  /**
   * Refresh a single holding immediately with deduplication, manual-lock check,
   * out-of-order protection, and safe persistence.
   */
  async refreshSingleHolding(holding: InvestmentHolding): Promise<{
    result: MarketPriceResult;
    updatedHolding?: InvestmentHolding;
    skippedReason?: string;
  }> {
    const now = new Date().toISOString();
    if (holding.manualPriceLocked) {
      return {
        result: {
          symbolOrIdentifier: holding.symbol || holding.name,
          price: holding.currentPrice,
          currency: 'INR',
          source: 'MANUAL',
          freshness: 'MANUAL',
          timestamp: now,
          fetchedAt: now,
          isSuccess: false,
          errorMessage: 'Manual valuation is locked. Unlock or restore automatic pricing to refresh.',
        },
        skippedReason: 'Manual valuation is locked',
      };
    }

    const startGeneration = getVaultResetGeneration();
    const reqSeq = ++this.requestSeqCounter;
    this.latestRequestSeqByHolding.set(holding.id, reqSeq);
    const key = this.getResolutionKey(holding);
    const res = await this.fetchQuoteDeduplicated(key, () => this.fetchForHolding(holding, now));

    // Drop stale response if vault was reset while fetch was in flight
    if (!isVaultGenerationCurrent(startGeneration)) {
      return { result: res, skippedReason: 'Cancelled due to vault reset' };
    }

    // Drop stale out-of-order responses if a newer manual request was triggered
    if (this.latestRequestSeqByHolding.get(holding.id) !== reqSeq) {
      return { result: res, skippedReason: 'Superseded by a newer refresh request' };
    }

    if (res.isSuccess && res.price > 0) {
      const validation = this.validateSecurityPriceResult(holding, res);
      if (!validation.isValid) {
        const failed = await repository.updateInvestment(holding.id, {
          priceStatus: 'failed',
          priceFailureReason: validation.reason,
          lastPriceAttemptAt: now,
        });
        return {
          result: { ...res, isSuccess: false, errorMessage: validation.reason },
          updatedHolding: failed,
        };
      }

      if (this.isQuoteOutOfOrder(holding, res)) {
        return {
          result: res,
          skippedReason: 'Incoming quote is older than the currently stored quote',
        };
      }

      const priceAsOf = res.asOfDate || res.dataAsOf || res.quoteTimestamp || now;
      const updated = await repository.updateInvestmentPrice(holding.id, res.price, res.source, {
        priceUpdatedAt: now,
        priceAsOfDate: priceAsOf,
        priceFetchedAt: res.fetchedAt || now,
        priceStatus: res.freshness === 'STALE' ? 'stale' : 'updated',
        dayChange: res.changeAmount,
        dayChangePercentage: res.changePercentage,
        priceFailureReason: undefined,
        priceProvider: res.provider || res.providerName,
        priceFreshness: res.freshness,
        quoteClassification: res.quoteClassification,
        priceTradingDate: res.tradingDate,
        previousClose: res.previousClose,
        providerSymbol: res.providerSymbol,
        exchange: res.exchange,
      });

      return { result: res, updatedHolding: updated };
    }

    const failed = await repository.updateInvestment(holding.id, {
      priceStatus: res.isUnlisted ? 'unlisted' : 'failed',
      priceFailureReason: res.errorMessage || 'Market quote unavailable',
      lastPriceAttemptAt: now,
    });
    return { result: res, updatedHolding: failed };
  }

  /**
   * Primary method to refresh portfolio investment prices.
   * Handles symbol+exchange deduplication, in-flight coalescing, bounded concurrency,
   * manual-lock protection, out-of-order guards, error isolation, and metadata persistence.
   */
  async refreshPortfolioPrices(
    holdings: InvestmentHolding[],
    options: RefreshPortfolioOptions = {}
  ): Promise<PortfolioPriceRefreshSummary> {
    const { force = false, frequency = 'twice_daily' } = options;
    const now = new Date().toISOString();
    const startGeneration = getVaultResetGeneration();

    const summary: PortfolioPriceRefreshSummary = {
      timestamp: now,
      totalAttempted: 0,
      totalSuccess: 0,
      totalUpdated: 0,
      totalUnchanged: 0,
      totalFailed: 0,
      totalSkippedDueToInterval: 0,
      failedHoldings: [],
      updatedHoldings: [],
      unchangedHoldings: [],
      isCompleteSuccess: false,
      hasPartialFailures: false,
    };

    if (this.isRefreshing) {
      return {
        ...summary,
        isCompleteSuccess: false,
        statusHeadline: 'Refresh already in progress',
        failedHoldings: [{ id: 'system', name: 'System', reason: 'A price refresh is already in progress' }],
      };
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return {
        ...summary,
        isCompleteSuccess: false,
        statusHeadline: 'Device is offline',
        failedHoldings: [{ id: 'network', name: 'Device Offline', reason: 'Offline: Retaining last recorded prices' }],
      };
    }

    this.isRefreshing = true;

    try {
      const activeHoldings = holdings.filter((h) => (h.status || 'active') === 'active');
      const dueHoldings: InvestmentHolding[] = [];

      for (const holding of activeHoldings) {
        if (this.isHoldingDueForRefresh(holding, frequency, force)) {
          dueHoldings.push(holding);
        } else {
          summary.totalSkippedDueToInterval++;
        }
      }

      if (dueHoldings.length === 0) {
        summary.isCompleteSuccess = true;
        summary.statusHeadline = 'All eligible investment prices are already current';
        return summary;
      }

      summary.totalAttempted = dueHoldings.length;

      // Group holdings by unique exchange-aware resolution key to deduplicate API queries
      const symbolMap = new Map<string, InvestmentHolding[]>();
      for (const holding of dueHoldings) {
        const key = this.getResolutionKey(holding);
        const list = symbolMap.get(key) || [];
        list.push(holding);
        symbolMap.set(key, list);
      }

      // Execute price requests with bounded concurrency + in-flight deduplication
      const entries = Array.from(symbolMap.entries());
      const runSeqByHolding = new Map<string, number>();
      for (const h of dueHoldings) {
        const seq = ++this.requestSeqCounter;
        this.latestRequestSeqByHolding.set(h.id, seq);
        runSeqByHolding.set(h.id, seq);
      }

      await runWithConcurrency(entries, MAX_CONCURRENT_REQUESTS, async ([key, matchedHoldings]) => {
        const representative = matchedHoldings[0];

        try {
          const res = await this.fetchQuoteDeduplicated(key, () =>
            this.fetchForHolding(representative, now)
          );

          if (res.isSuccess && res.price > 0) {
            const priceAsOf = res.asOfDate || res.dataAsOf || res.quoteTimestamp || now;
            const statusForQuote: InvestmentPriceStatus = res.freshness === 'STALE' ? 'stale' : 'updated';

            for (const h of matchedHoldings) {
              if (this.latestRequestSeqByHolding.get(h.id) !== runSeqByHolding.get(h.id)) {
                summary.totalSkippedDueToInterval++;
                continue;
              }
              if (h.manualPriceLocked) {
                summary.totalSkippedDueToInterval++;
                continue;
              }

              const validation = this.validateSecurityPriceResult(h, res);
              if (!validation.isValid) {
                summary.totalFailed++;
                await repository.updateInvestment(h.id, {
                  priceStatus: 'failed',
                  priceFailureReason: validation.reason,
                  lastPriceAttemptAt: now,
                });
                summary.failedHoldings.push({
                  id: h.id,
                  name: h.displayName || h.name,
                  symbol: h.symbol,
                  schemeCode: h.schemeCode,
                  assetType: h.assetType || h.type,
                  reason: validation.reason || 'Security identity validation failed: Price rejected.',
                  lastKnownPrice: h.currentPrice,
                  isUnlisted: false,
                });
                continue;
              }

              if (this.isQuoteOutOfOrder(h, res)) {
                summary.totalUnchanged++;
                summary.unchangedHoldings?.push({
                  id: h.id,
                  name: h.displayName || h.name,
                  symbol: h.symbol,
                  assetType: h.assetType || h.type,
                  oldPrice: Number(h.currentPrice || 0),
                  newPrice: Number(h.currentPrice || 0),
                  source: h.priceSource || res.source,
                  asOfDate: h.priceAsOfDate,
                  tradingDate: h.priceTradingDate,
                  freshness: h.priceFreshness,
                  priceChanged: false,
                });
                continue;
              }

              if (!isVaultGenerationCurrent(startGeneration)) {
                continue;
              }

              const oldPrice = Number(h.currentPrice || 0);
              const newPrice = res.price;

              await repository.updateInvestmentPrice(h.id, newPrice, res.source, {
                priceUpdatedAt: now,
                priceAsOfDate: priceAsOf,
                priceFetchedAt: res.fetchedAt || now,
                priceStatus: statusForQuote,
                dayChange: res.changeAmount,
                dayChangePercentage: res.changePercentage,
                priceFailureReason: undefined,
                priceProvider: res.provider || res.providerName,
                priceFreshness: res.freshness,
                quoteClassification: res.quoteClassification,
                priceTradingDate: res.tradingDate,
                previousClose: res.previousClose,
                providerSymbol: res.providerSymbol,
                exchange: res.exchange,
              });

              const priceChanged = Math.abs(newPrice - oldPrice) > 0.001;
              if (priceChanged) {
                summary.totalUpdated++;
                summary.updatedHoldings.push({
                  id: h.id,
                  name: h.displayName || h.name,
                  symbol: h.symbol,
                  assetType: h.assetType || h.type,
                  oldPrice,
                  newPrice,
                  source: res.source,
                  asOfDate: priceAsOf,
                  tradingDate: res.tradingDate,
                  freshness: res.freshness,
                  priceChanged: true,
                });
              } else {
                summary.totalUnchanged++;
                summary.unchangedHoldings?.push({
                  id: h.id,
                  name: h.displayName || h.name,
                  symbol: h.symbol,
                  assetType: h.assetType || h.type,
                  oldPrice,
                  newPrice,
                  source: res.source,
                  asOfDate: priceAsOf,
                  tradingDate: res.tradingDate,
                  freshness: res.freshness,
                  priceChanged: false,
                });
              }
            }
          } else if (res.isUnlisted) {
            summary.totalFailed += matchedHoldings.length;
            for (const h of matchedHoldings) {
              await repository.updateInvestment(h.id, {
                assetType: 'UNLISTED_EQUITY',
                priceStatus: 'unlisted',
                priceSource: 'MANUAL',
                priceFailureReason: res.errorMessage || 'Unlisted Equity (Private Market)',
                lastPriceAttemptAt: now,
              });
              summary.failedHoldings.push({
                id: h.id,
                name: h.displayName || h.name,
                symbol: h.symbol,
                schemeCode: h.schemeCode,
                assetType: 'UNLISTED_EQUITY',
                reason: 'Unlisted Equity (Private/Grey Market)',
                lastKnownPrice: h.currentPrice,
                isUnlisted: true,
              });
            }
          } else {
            summary.totalFailed += matchedHoldings.length;
            for (const h of matchedHoldings) {
              await repository.updateInvestment(h.id, {
                priceStatus: 'failed',
                priceFailureReason: res.errorMessage || 'Market quote unavailable',
                lastPriceAttemptAt: now,
              });
              summary.failedHoldings.push({
                id: h.id,
                name: h.displayName || h.name,
                symbol: h.symbol,
                schemeCode: h.schemeCode,
                assetType: h.assetType || h.type,
                reason: res.errorMessage || 'Market quote unavailable from public provider',
                lastKnownPrice: h.currentPrice,
                isUnlisted: false,
                needsRemapping: res.needsRemapping,
                remappingCandidates: res.remappingCandidates,
              });
            }
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : 'Network exception during fetch';
          summary.totalFailed += matchedHoldings.length;
          for (const h of matchedHoldings) {
            await repository.updateInvestment(h.id, {
              priceStatus: 'failed',
              priceFailureReason: msg,
              lastPriceAttemptAt: now,
            });
            summary.failedHoldings.push({
              id: h.id,
              name: h.displayName || h.name,
              symbol: h.symbol,
              schemeCode: h.schemeCode,
              assetType: h.assetType || h.type,
              reason: msg,
              lastKnownPrice: h.currentPrice,
              isUnlisted: false,
            });
          }
        }
      });

      summary.totalSuccess = summary.totalUpdated + summary.totalUnchanged;
      summary.isCompleteSuccess = summary.totalFailed === 0 && summary.totalAttempted > 0;
      summary.hasPartialFailures = summary.totalSuccess > 0 && summary.totalFailed > 0;

      if (summary.isCompleteSuccess) {
        summary.statusHeadline = `All ${summary.totalSuccess} eligible quotes refreshed`;
      } else if (summary.hasPartialFailures) {
        summary.statusHeadline = `Partial refresh: ${summary.totalSuccess} verified, ${summary.totalFailed} retained previous valuation`;
      } else if (summary.totalFailed > 0) {
        summary.statusHeadline = `Could not refresh quotes for ${summary.totalFailed} asset(s)`;
      } else {
        summary.statusHeadline = 'Portfolio prices are up to date';
      }

      const settingsPatch: Record<string, unknown> = {
        lastMarketPriceRefreshAt: now,
      };
      if (summary.totalFailed > 0) {
        settingsPatch.lastMarketPriceFailureAt = now;
        settingsPatch.lastMarketPriceError = summary.failedHoldings[0]?.reason || summary.statusHeadline;
      }
      await repository.updateSettings(settingsPatch);

      await repository.logAuditEvent(
        'ACCOUNT_UPDATED',
        'investment_market_refresh',
        'portfolio',
        `Refreshed ${summary.totalUpdated} investment holdings`,
        {
          totalAttempted: summary.totalAttempted,
          totalUpdated: summary.totalUpdated,
          totalUnchanged: summary.totalUnchanged,
          totalFailed: summary.totalFailed,
          timestamp: now,
        }
      );

      return summary;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Strict Security Identity, Exchange & Price Safety Validation
   */
  validateSecurityPriceResult(
    holding: InvestmentHolding,
    result: MarketPriceResult
  ): { isValid: boolean; reason?: string } {
    if (!result.isSuccess) {
      return { isValid: false, reason: result.errorMessage || 'Price fetch was unsuccessful' };
    }

    if (result.price <= 0 || isNaN(result.price) || !isFinite(result.price)) {
      return { isValid: false, reason: 'Invalid or non-positive price received from provider' };
    }

    const rawHoldingType = (holding.assetType || holding.type || '').toString().toUpperCase();
    const holdingNameUpper = (holding.displayName || holding.name || '').toUpperCase();
    const holdingSymUpper = (holding.symbol || '').toUpperCase();
    const holdingExchange = (holding.exchange || '').toString().toUpperCase();

    // 0. Exchange-Specific Protection: Never label NSE quote as BSE or vice versa
    if (
      (rawHoldingType === 'STOCK' || rawHoldingType === 'ETF') &&
      (holdingExchange === 'BSE' || holdingExchange === 'NSE')
    ) {
      const resSource = (result.exchange || result.source || '').toString().toUpperCase();
      if ((resSource === 'BSE' || resSource === 'NSE') && resSource !== holdingExchange) {
        return {
          isValid: false,
          reason: `Exchange mismatch: holding is configured for ${holdingExchange}, but provider returned ${resSource} quote. Rejected.`,
        };
      }
    }

    // 1. Unlisted Equity Protection
    const isUnlistedHolding =
      rawHoldingType === 'UNLISTED_EQUITY' ||
      holding.priceStatus === 'unlisted' ||
      !!resolveUnlistedSecurity(holdingNameUpper) ||
      !!resolveUnlistedSecurity(holdingSymUpper);

    if (isUnlistedHolding) {
      if (
        result.source === 'NSE' ||
        result.source === 'BSE' ||
        (result.symbolOrIdentifier || '').toUpperCase() === 'SBIN'
      ) {
        return {
          isValid: false,
          reason: 'Security is an unlisted equity. Public exchange quotes (e.g. SBIN) rejected.',
        };
      }
    }

    // 2. IPO Protection
    if (rawHoldingType === 'IPO') {
      return {
        isValid: false,
        reason: 'IPO holding awaiting public secondary listing. Secondary market quote rejected.',
      };
    }

    // 3. SBI Disambiguation
    const isSbiAmcHolding =
      holdingNameUpper.includes('SBI AMC') ||
      holdingNameUpper.includes('SBI FUNDS MANAGEMENT') ||
      holdingNameUpper.includes('SBI ASSET MANAGEMENT') ||
      holdingNameUpper.includes('SBI MUTUAL FUND AMC') ||
      holdingSymUpper === 'SBIFML' ||
      holdingSymUpper === 'SBIFM' ||
      holdingSymUpper === 'SBIAMC' ||
      holdingSymUpper === 'SBI-AMC' ||
      holdingSymUpper === 'SBI_AMC' ||
      holdingSymUpper === 'SBIFMPL' ||
      resolveUnlistedSecurity(holdingNameUpper)?.symbol === 'SBIFML' ||
      resolveUnlistedSecurity(holdingSymUpper)?.symbol === 'SBIFML';

    if (isSbiAmcHolding) {
      const resSym = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').toUpperCase();
      if (
        resSym === 'SBIN' ||
        resSym === 'SBICARD' ||
        resSym === 'SBILIFE' ||
        resSym.startsWith('SETF') ||
        result.source === 'AMFI' ||
        result.source === 'NSE' ||
        result.source === 'BSE'
      ) {
        return {
          isValid: false,
          reason: `Security mismatch: holding is SBI Funds Management Limited (Pre-IPO Equity), but provider returned public quote for ${resSym || result.source}. Rejected to prevent incorrect pricing.`,
        };
      }
    }

    // 4. Exact SBI Entity Matching
    if (holdingSymUpper === 'SBICARD' || holdingNameUpper.includes('SBI CARD')) {
      const resSym = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').toUpperCase();
      if (resSym !== 'SBICARD') {
        return { isValid: false, reason: `Expected SBICARD quote, received ${resSym}. Rejected.` };
      }
    }

    if (holdingSymUpper === 'SBILIFE' || holdingNameUpper.includes('SBI LIFE')) {
      const resSym = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').toUpperCase();
      if (resSym !== 'SBILIFE') {
        return { isValid: false, reason: `Expected SBILIFE quote, received ${resSym}. Rejected.` };
      }
    }

    if (holdingSymUpper === 'SBIN' || holdingNameUpper === 'STATE BANK OF INDIA') {
      const resSym = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').toUpperCase();
      if (resSym !== 'SBIN') {
        return { isValid: false, reason: `Expected SBIN quote, received ${resSym}. Rejected.` };
      }
    }

    // 5. Instrument Type Matching
    if (rawHoldingType === 'MUTUAL_FUND') {
      if (result.source !== 'AMFI' && result.instrumentType !== 'MUTUAL_FUND') {
        return {
          isValid: false,
          reason: 'Holding is a Mutual Fund, but non-AMFI quote was returned. Rejected.',
        };
      }
    } else if (rawHoldingType === 'STOCK' || rawHoldingType === 'ETF') {
      if (result.source === 'AMFI' || result.instrumentType === 'MUTUAL_FUND') {
        return {
          isValid: false,
          reason: 'Holding is a Stock/ETF, but Mutual Fund NAV was returned. Rejected.',
        };
      }
    } else if (rawHoldingType === 'GOLD' || rawHoldingType === 'SGB' || rawHoldingType === 'JEWELLERY') {
      const resSymUpper = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').toUpperCase();
      const resInst = (result.instrumentType || '').toString().toUpperCase();
      if (
        resSymUpper === 'GOLDBEES' ||
        resSymUpper === 'HDFCGOLD' ||
        resSymUpper === 'SETFGOLD' ||
        resInst === 'ETF' ||
        resInst === 'STOCK' ||
        resInst === 'MUTUAL_FUND' ||
        result.source === 'AMFI'
      ) {
        return {
          isValid: false,
          reason: `Holding is ${rawHoldingType}, which cannot accept ${resSymUpper || resInst || result.source} unit prices. Retaining manual valuation.`,
        };
      }
      if (rawHoldingType === 'SGB' && resInst && resInst !== 'SGB') {
        return {
          isValid: false,
          reason: `Holding is Sovereign Gold Bond (SGB), but provider returned ${resInst} price. Rejected to prevent cross-instrument pricing.`,
        };
      }
      if (rawHoldingType === 'GOLD' || rawHoldingType === 'JEWELLERY') {
        const holdingUnit = (holding.unit || 'GRAM').toString().trim().toUpperCase();
        if (holdingUnit !== 'GRAM' && holdingUnit !== 'GRAMS' && resSymUpper.includes('GRAM')) {
          return {
            isValid: false,
            reason: `Unit mismatch: holding unit is ${holdingUnit}, but quote is priced per GRAM. Rejected.`,
          };
        }
        if (resSymUpper.includes('DERIVED')) {
          return {
            isValid: false,
            reason: 'Derived ETF gold prices cannot be assigned to physical gold or jewellery holdings. Rejected.',
          };
        }
      }
    }

    // 6. Symbol Identity match for Stocks & ETFs
    if (rawHoldingType === 'STOCK' || rawHoldingType === 'ETF') {
      const holdingTicker = holdingSymUpper.replace(/\.NS$|\.BO$/, '').trim();
      const resTicker = (result.symbolOrIdentifier || '').replace(/\.NS$|\.BO$/, '').trim().toUpperCase();

      if (holdingTicker && resTicker && holdingTicker !== resTicker) {
        const resolved = resolveIndianStockSymbol(holdingNameUpper);
        const resolvedByCode = holding.bseCode ? resolveIndianStockSymbol(holding.bseCode) : undefined;
        const matchesDirectory =
          (resolved && resolved.symbol.toUpperCase() === resTicker) ||
          (resolvedByCode && resolvedByCode.symbol.toUpperCase() === resTicker);
        if (!matchesDirectory) {
          return {
            isValid: false,
            reason: `Returned ticker ${resTicker} does not match holding symbol ${holdingTicker}. Rejected.`,
          };
        }
      }
    }

    return { isValid: true };
  }
}

export const marketPriceService = new MarketPriceService();
