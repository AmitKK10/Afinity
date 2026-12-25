/**
 * Afinity Centralized Investment Market Price Refresh Service
 * Orchestrates real-time market updates, symbol deduplication, robust partial-failure tolerance,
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
import { repository } from '../repository';

// Default interval values in milliseconds
export const REFRESH_INTERVAL_HOURS: Record<InvestmentPriceRefreshFrequency, number> = {
  twice_daily: 12,
  once_daily: 24,
  manual_only: Infinity,
};

export class MarketPriceService {
  private provider: MarketPriceProvider;
  private isRefreshing: boolean = false;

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
   * Check if a specific holding is due for a price refresh based on its last updated time.
   */
  isHoldingDueForRefresh(
    holding: InvestmentHolding,
    frequency: InvestmentPriceRefreshFrequency = 'twice_daily',
    force: boolean = false
  ): boolean {
    // Never auto-refresh archived holdings
    if (holding.status === 'archived') return false;

    // Unlisted equities and IPO applications/holdings do not have public exchange auto-refreshes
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
   * Determine the current price status badge for an individual holding.
   */
  getHoldingPriceStatus(
    holding: InvestmentHolding,
    frequency: InvestmentPriceRefreshFrequency = 'twice_daily'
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

    if (holding.priceFailureReason && !holding.priceUpdatedAt) {
      return 'failed';
    }

    const source = (holding.priceSource || '').toString().toUpperCase();
    if (source === 'MANUAL') {
      return 'manual';
    }

    const lastUpdated = holding.priceUpdatedAt || holding.updatedAt || holding.lastUpdated;
    if (!lastUpdated) return 'stale';

    const lastTime = new Date(lastUpdated).getTime();
    if (isNaN(lastTime)) return 'stale';

    const elapsedHours = (Date.now() - lastTime) / (1000 * 60 * 60);

    if (elapsedHours < 6) {
      return 'live';
    } else if (elapsedHours < 36) {
      return 'updated';
    } else if (elapsedHours < 72) {
      return 'recent';
    } else {
      return 'stale';
    }
  }

  /**
   * Primary method to refresh portfolio investment prices.
   * Handles symbol deduplication, error isolation, partial failures, and metadata persistence.
   */
  async refreshPortfolioPrices(
    holdings: InvestmentHolding[],
    options: RefreshPortfolioOptions = {}
  ): Promise<PortfolioPriceRefreshSummary> {
    const { force = false, frequency = 'twice_daily' } = options;
    const now = new Date().toISOString();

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

    // Prevent concurrent runs
    if (this.isRefreshing) {
      return {
        ...summary,
        isCompleteSuccess: false,
        statusHeadline: 'Refresh already in progress',
        failedHoldings: [{ id: 'system', name: 'System', reason: 'A price refresh is already in progress' }],
      };
    }

    // Check device online status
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
      // 1. Filter eligible active holdings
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
        summary.statusHeadline = 'All investment prices are already current';
        this.isRefreshing = false;
        return summary;
      }

      summary.totalAttempted = dueHoldings.length;

      // 2. Group holdings by unique resolution key to deduplicate API queries
      const symbolMap = new Map<string, InvestmentHolding[]>();

      for (const holding of dueHoldings) {
        const rawType = (holding.assetType || holding.type || 'STOCK').toString().toUpperCase();
        const holdingNameUpper = (holding.displayName || holding.name || '').toUpperCase();
        const holdingSymUpper = (holding.symbol || '').toUpperCase();
        let key = '';

        if (
          rawType === 'UNLISTED_EQUITY' ||
          holding.priceStatus === 'unlisted' ||
          resolveUnlistedSecurity(holdingNameUpper) ||
          resolveUnlistedSecurity(holdingSymUpper)
        ) {
          key = `UNLISTED:${holding.symbol || holding.name}`;
        } else if (rawType === 'IPO') {
          key = `IPO:${holding.symbol || holding.name}`;
        } else if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
          key = `MF:${holding.schemeCode || holding.symbol || holding.name}`;
        } else if (rawType === 'SGB') {
          key = `SGB:${holding.symbol || holding.name}:${holding.unit || 'GRAM'}`;
        } else if (rawType === 'GOLD' || rawType === 'JEWELLERY') {
          key = `GOLD:${holding.unit || 'GRAM'}`;
        } else if (rawType === 'ETF') {
          key = `ETF:${holding.symbol || holding.name}`;
        } else {
          key = `STOCK:${holding.symbol || holding.name}`;
        }

        const list = symbolMap.get(key) || [];
        list.push(holding);
        symbolMap.set(key, list);
      }

      // 3. Execute price requests for unique symbols concurrently
      const entries = Array.from(symbolMap.entries());

      await Promise.all(
        entries.map(async ([key, matchedHoldings]) => {
          const representative = matchedHoldings[0];
          const rawType = (representative.assetType || representative.type || 'STOCK').toString().toUpperCase();
          const repNameUpper = (representative.displayName || representative.name || '').toUpperCase();
          const repSymUpper = (representative.symbol || '').toUpperCase();

          try {
            let res: MarketPriceResult;

            if (
              rawType === 'UNLISTED_EQUITY' ||
              representative.priceStatus === 'unlisted' ||
              resolveUnlistedSecurity(repNameUpper) ||
              resolveUnlistedSecurity(repSymUpper)
            ) {
              const unlistedItem = resolveUnlistedSecurity(repSymUpper) || resolveUnlistedSecurity(repNameUpper);
              res = {
                symbolOrIdentifier: unlistedItem?.symbol || representative.symbol || representative.name,
                price: 0,
                currency: 'INR',
                source: 'MANUAL',
                timestamp: now,
                fetchedAt: now,
                isSuccess: false,
                isUnlisted: true,
                instrumentType: 'UNLISTED_EQUITY',
                providerName: 'Unlisted Equity Registry',
                errorMessage: `${unlistedItem?.name || representative.name} is an unlisted security. Live exchange quote unavailable.`,
              };
            } else if (rawType === 'IPO') {
              res = {
                symbolOrIdentifier: representative.symbol || representative.name,
                price: 0,
                currency: 'INR',
                source: 'MANUAL',
                timestamp: now,
                fetchedAt: now,
                isSuccess: false,
                errorMessage: 'IPO holding awaiting public secondary listing. Secondary market quote unavailable.',
              };
            } else if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
              const codeOrName = representative.schemeCode || representative.symbol || representative.name;
              res = await this.provider.getMutualFundNAV(codeOrName, representative.name);
            } else if (rawType === 'GOLD' || rawType === 'SGB' || rawType === 'JEWELLERY') {
              res = await this.provider.getGoldPrice(representative.unit || 'GRAM');
            } else if (rawType === 'ETF' && this.provider.getEtfPrice) {
              const symbol = representative.symbol || representative.name;
              res = await this.provider.getEtfPrice(symbol);
            } else {
              const symbol = representative.symbol || representative.name;
              res = await this.provider.getStockPrice(symbol);
            }

            if (res.isSuccess && res.price > 0) {
              const priceStatus: InvestmentPriceStatus = 'updated';
              const priceAsOf = res.asOfDate || res.dataAsOf || now;

              for (const h of matchedHoldings) {
                // Strict Security Identity & Safety Validation
                const validation = this.validateSecurityPriceResult(h, res);
                if (!validation.isValid) {
                  // REJECT THE PRICE! Do not save it.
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

                const oldPrice = Number(h.currentPrice || 0);
                const newPrice = res.price;

                await repository.updateInvestmentPrice(h.id, newPrice, res.source, {
                  priceUpdatedAt: now,
                  priceAsOfDate: priceAsOf,
                  priceFetchedAt: res.fetchedAt || now,
                  priceStatus,
                  dayChange: res.changeAmount,
                  dayChangePercentage: res.changePercentage,
                  priceFailureReason: undefined,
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
                    priceChanged: false,
                  });
                }
              }
            } else if (res.isUnlisted) {
              // Unlisted entity: mark explicitly without falsifying market data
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
              // Failed price fetch: retain previous price and record explicit failure reason
              summary.totalFailed += matchedHoldings.length;

              for (const h of matchedHoldings) {
                await repository.updateInvestment(h.id, {
                  priceStatus: 'failed',
                  priceFailureReason: res.errorMessage || 'Live market quote unavailable',
                  lastPriceAttemptAt: now,
                });

                summary.failedHoldings.push({
                  id: h.id,
                  name: h.displayName || h.name,
                  symbol: h.symbol,
                  schemeCode: h.schemeCode,
                  assetType: h.assetType || h.type,
                  reason: res.errorMessage || 'Live market quote unavailable from public provider',
                  lastKnownPrice: h.currentPrice,
                  isUnlisted: false,
                });
              }
            }
          } catch (err: any) {
            summary.totalFailed += matchedHoldings.length;

            for (const h of matchedHoldings) {
              await repository.updateInvestment(h.id, {
                priceStatus: 'failed',
                priceFailureReason: err?.message || 'Network exception during fetch',
                lastPriceAttemptAt: now,
              });

              summary.failedHoldings.push({
                id: h.id,
                name: h.displayName || h.name,
                symbol: h.symbol,
                schemeCode: h.schemeCode,
                assetType: h.assetType || h.type,
                reason: err?.message || 'Failed to query market provider',
                lastKnownPrice: h.currentPrice,
                isUnlisted: false,
              });
            }
          }
        })
      );

      // 4. Calculate final independent counts and statuses
      summary.totalSuccess = summary.totalUpdated + summary.totalUnchanged;
      summary.isCompleteSuccess = summary.totalFailed === 0 && summary.totalAttempted > 0;
      summary.hasPartialFailures = summary.totalSuccess > 0 && summary.totalFailed > 0;

      if (summary.isCompleteSuccess) {
        summary.statusHeadline = `All ${summary.totalSuccess} asset prices verified live`;
      } else if (summary.hasPartialFailures) {
        summary.statusHeadline = `Partial refresh: ${summary.totalSuccess} verified, ${summary.totalFailed} retained manual valuation`;
      } else if (summary.totalFailed > 0) {
        summary.statusHeadline = `Could not fetch live quotes for ${summary.totalFailed} asset(s)`;
      } else {
        summary.statusHeadline = 'Portfolio prices are up to date';
      }

      // 4. Update last market price refresh timestamp in user settings
      await repository.updateSettings({
        lastMarketPriceRefreshAt: now,
      });

      // 5. Log audit event for price refresh operation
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
   * Strict Security Identity & Price Safety Validation (Requirement 6)
   * Verifies symbol identity, exchange source, security name, unlisted protection,
   * instrument type, and price validity. If mismatched, rejects the price to prevent corruption.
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

    // 1. Unlisted Equity Protection: Never accept public market quotes (e.g. SBIN for SBI AMC)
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

    // 2. IPO Protection: Pre-listing IPO holdings cannot take secondary market quotes
    if (rawHoldingType === 'IPO') {
      return {
        isValid: false,
        reason: 'IPO holding awaiting public secondary listing. Secondary market quote rejected.',
      };
    }

    // 3. SBI Disambiguation: Prevent confusing SBI AMC / SBI Funds Management with SBIN / SBICARD / SBILIFE / AMFI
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
        // Also check if holding name resolved to a directory stock with that ticker
        const resolved = resolveIndianStockSymbol(holdingNameUpper);
        if (!resolved || resolved.symbol.toUpperCase() !== resTicker) {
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

// Global Singleton Service Instance
export const marketPriceService = new MarketPriceService();
