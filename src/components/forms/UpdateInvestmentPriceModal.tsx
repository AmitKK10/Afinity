import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
  ArrowUpRight,
  ArrowDownRight,
  Zap,
  AlertCircle,
  CheckCircle2,
  Lock,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { InvestmentHolding, MarketPriceResult } from '../../types';
import {
  formatRupee,
  formatPercentage,
  getGlobalDisplayPreferences,
} from '../../utils/formatters';
import {
  calculateInvestmentValue,
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from '../../services/calculations';
import { marketPriceService } from '../../services/marketPrice/marketPriceService';
import { resolveUnlistedSecurity } from '../../services/marketPrice/indianMarketDirectory';
import { cn } from '../../utils/cn';

interface UpdateInvestmentPriceModalProps {
  isOpen: boolean;
  onClose: () => void;
  holding: InvestmentHolding | null;
  onUpdatePrice: (
    id: string,
    newPrice: number,
    priceSource?: string,
    metadata?: any
  ) => Promise<any>;
  onSuccess?: (msg: string) => void;
}

export const UpdateInvestmentPriceModal: React.FC<UpdateInvestmentPriceModalProps> = ({
  isOpen,
  onClose,
  holding,
  onUpdatePrice,
  onSuccess,
}) => {
  const [newPrice, setNewPrice] = useState<string>('');
  const [selectedSource, setSelectedSource] = useState<string>('MANUAL');
  const [lockManual, setLockManual] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isFetchingLive, setIsFetchingLive] = useState<boolean>(false);
  const [liveResult, setLiveResult] = useState<MarketPriceResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (holding) {
      setNewPrice(holding.currentPrice?.toString() || '');
      setSelectedSource(holding.priceSource || 'MANUAL');
      setLockManual(Boolean(holding.manualPriceLocked));
      setLiveResult(null);
      setError(null);
    }
  }, [holding]);

  if (!holding) return null;

  const currentPrice = Number(holding.currentPrice || 0);
  const parsedNewPrice = parseFloat(newPrice);
  const isValidPrice = !isNaN(parsedNewPrice) && parsedNewPrice >= 0;

  const priceDiff = isValidPrice ? parsedNewPrice - currentPrice : 0;
  const priceDiffPct = currentPrice > 0 ? (priceDiff / currentPrice) * 100 : 0;

  const qty = Number(
    holding.quantity !== undefined ? holding.quantity : holding.unitsHeld || 0
  );
  const avgBuy = Number(holding.averageBuyPrice || 0);
  const investedAmount =
    holding.investedAmount && holding.investedAmount > 0
      ? Number(holding.investedAmount)
      : Math.round(qty * avgBuy * 100) / 100;

  const newCurrentValue = isValidPrice
    ? calculateInvestmentValue(qty, parsedNewPrice)
    : Number(holding.currentValue || 0);

  const newPnl = calculateInvestmentProfitLoss(investedAmount, newCurrentValue);
  const newPnlPct = calculateInvestmentReturnPercentage(
    investedAmount,
    newCurrentValue
  );

  const privacyMode = getGlobalDisplayPreferences().privacyMode;
  const unitLabel = holding.unit || 'units';
  const qtyLabel = privacyMode
    ? `•• ${unitLabel}`
    : `${qty.toLocaleString('en-IN')} ${unitLabel}`;

  const handleFetchLivePrice = async () => {
    setIsFetchingLive(true);
    setError(null);
    try {
      const provider = marketPriceService.getProvider();
      const rawType = (holding.assetType || holding.type || 'STOCK')
        .toString()
        .toUpperCase();

      const isUnlistedHolding =
        rawType === 'UNLISTED_EQUITY' ||
        rawType === 'IPO' ||
        holding.priceStatus === 'unlisted' ||
        !!resolveUnlistedSecurity(holding.displayName || '') ||
        !!resolveUnlistedSecurity(holding.name || '') ||
        !!resolveUnlistedSecurity(holding.symbol || '');

      if (isUnlistedHolding) {
        setError(
          rawType === 'IPO'
            ? 'This IPO holding is awaiting secondary market listing. Live exchange quotes are unavailable.'
            : `${holding.displayName || holding.name} is an unlisted equity traded privately. Please enter your valuation manually.`
        );
        setIsFetchingLive(false);
        return;
      }

      let res: MarketPriceResult;
      const queryOpts = {
        exchange:
          holding.exchange === 'NSE' || holding.exchange === 'BSE'
            ? holding.exchange
            : undefined,
        bseCode: holding.bseCode,
        isin: holding.isin,
        providerSymbol: holding.providerSymbol,
        name: holding.name,
      };
      if (rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS') {
        const codeOrName = holding.schemeCode || holding.symbol || holding.name;
        res = await provider.getMutualFundNAV(codeOrName, holding.name);
      } else if (rawType === 'GOLD' || rawType === 'SGB' || rawType === 'JEWELLERY') {
        res = await provider.getGoldPrice(holding.unit || 'GRAM', rawType);
      } else if (rawType === 'ETF' && provider.getEtfPrice) {
        res = await provider.getEtfPrice(holding.symbol || holding.bseCode || holding.name, queryOpts);
      } else {
        res = await provider.getStockPrice(holding.symbol || holding.bseCode || holding.name, queryOpts);
      }

      setLiveResult(res);

      if (res.isSuccess && res.price > 0) {
        const validation = marketPriceService.validateSecurityPriceResult(
          holding,
          res
        );
        if (!validation.isValid) {
          setError(
            validation.reason ||
              'Security validation rejected: mismatched price received.'
          );
          setLiveResult(null);
          return;
        }
        setNewPrice(res.price.toString());
        setSelectedSource(res.source);
      } else {
        setError(
          res.errorMessage || 'Live quote unavailable from market provider.'
        );
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch live quote');
    } finally {
      setIsFetchingLive(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidPrice) {
      setError('Please enter a valid non-negative market price');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const metadata =
        selectedSource !== 'MANUAL' && liveResult?.isSuccess
          ? {
              priceUpdatedAt: now,
              priceAsOfDate: liveResult.asOfDate || liveResult.dataAsOf || liveResult.quoteTimestamp || now,
              priceFetchedAt: liveResult.fetchedAt || now,
              priceStatus: liveResult.freshness === 'STALE' ? ('stale' as const) : ('updated' as const),
              dayChange: liveResult.changeAmount,
              dayChangePercentage: liveResult.changePercentage,
              priceProvider: liveResult.provider || liveResult.providerName,
              priceFreshness: liveResult.freshness,
              quoteClassification: liveResult.quoteClassification,
              priceTradingDate: liveResult.tradingDate,
              previousClose: liveResult.previousClose,
              providerSymbol: liveResult.providerSymbol,
              exchange: liveResult.exchange,
              manualPriceLocked: false,
            }
          : {
              priceUpdatedAt: now,
              priceFetchedAt: now,
              priceStatus: 'manual' as const,
              priceProvider: 'Manual Entry',
              priceFreshness: 'MANUAL',
              quoteClassification: 'Manual Valuation',
              manualPriceLocked: lockManual,
            };

      await onUpdatePrice(holding.id, parsedNewPrice, selectedSource, metadata);
      onSuccess?.(
        `Updated price for ${holding.displayName || holding.name} to ${formatRupee(parsedNewPrice, { decimals: 2 })}`
      );
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update price');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Market Valuation"
      subtitle={holding.displayName || holding.name}
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Current Snapshot */}
        <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] tabular-nums">
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Recorded Price
            </span>
            <span className="font-display text-lg font-medium text-[var(--color-text-primary)] block mt-0.5">
              {formatRupee(currentPrice, { decimals: 2 })}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
              Source: {holding.priceSource || 'MANUAL'}
            </span>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Units Held
            </span>
            <span className="font-display text-lg font-medium text-[var(--color-text-primary)] block mt-0.5">
              {qtyLabel}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
              Avg Buy: {formatRupee(avgBuy, { decimals: 2 })}
            </span>
          </div>
        </div>

        {/* Live Quote Action */}
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)]">
          <div className="min-w-0">
            <span className="text-[var(--color-text-primary)] font-semibold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] shrink-0" />
              <span>Fetch Market Quote</span>
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
              AMFI (MFs) · NSE/BSE (Stocks &amp; ETFs)
            </span>
          </div>

          <button
            type="button"
            onClick={handleFetchLivePrice}
            disabled={isFetchingLive}
            className="px-3.5 min-h-[38px] rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isFetchingLive && 'animate-spin')} />
            <span>{isFetchingLive ? 'Querying…' : 'Fetch Quote'}</span>
          </button>
        </div>

        {liveResult && liveResult.isSuccess && (
          <div className="p-3 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] space-y-1">
            <div className="flex items-center justify-between font-semibold tabular-nums">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{liveResult.provider || liveResult.providerName} · {liveResult.exchange || liveResult.source}</span>
              </span>
              <span className="text-sm">
                {formatRupee(liveResult.price, { decimals: 2 })}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] opacity-85">
              <span>{liveResult.quoteClassification || liveResult.freshness || 'Market quote'}</span>
              <span>{liveResult.tradingDate || liveResult.asOfDate || ''}</span>
            </div>
            {liveResult.previousClose !== undefined && liveResult.previousClose > 0 && (
              <span className="text-[11px] opacity-80 block tabular-nums">
                Prev. close: {formatRupee(liveResult.previousClose, { decimals: 2 })}
              </span>
            )}
          </div>
        )}

        {holding.lastAutoPrice !== undefined && holding.lastAutoPrice > 0 && (holding.manualPriceLocked || selectedSource === 'MANUAL') && (
          <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] text-[var(--color-text-muted)] block tabular-nums">
                Last auto quote: <strong className="text-[var(--color-text-primary)]">{formatRupee(holding.lastAutoPrice, { decimals: 2 })}</strong> ({holding.lastAutoSource || 'Market'})
              </span>
              {holding.lastAutoAsOfDate && (
                <span className="text-[10px] text-[var(--color-text-dim)] block">
                  {holding.lastAutoAsOfDate}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={async () => {
                setIsSubmitting(true);
                try {
                  await onUpdatePrice(holding.id, holding.lastAutoPrice!, holding.lastAutoSource || 'NSE', {
                    restoreAutoPrice: true,
                    manualPriceLocked: false,
                    priceStatus: 'updated',
                    priceAsOfDate: holding.lastAutoAsOfDate,
                  });
                  onSuccess?.(`Restored automatic pricing for ${holding.displayName || holding.name}`);
                  onClose();
                } catch (err: unknown) {
                  setError(err instanceof Error ? err.message : 'Failed to restore automatic price');
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="px-2.5 min-h-[34px] rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-strong)] text-[11px] font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0 hover:bg-[var(--color-bg-hover)]"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restore Auto</span>
            </button>
          </div>
        )}

        {/* New Price Input */}
        <div>
          <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] block mb-1.5">
            New Market Price / NAV (₹) *
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] font-semibold text-sm">
              ₹
            </span>
            <input
              type="number"
              step="any"
              required
              min="0"
              value={newPrice}
              onChange={(e) => {
                setNewPrice(e.target.value);
                setSelectedSource('MANUAL');
              }}
              placeholder="e.g. 1045.50"
              className="w-full pl-8 pr-4 min-h-[46px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] tabular-nums font-semibold text-base focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>
        </div>

        {selectedSource === 'MANUAL' && (
          <label className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 cursor-pointer">
            <span className="flex items-center gap-2 text-[var(--color-text-primary)] font-medium">
              <Lock className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
              <span>Lock manual valuation (skip during auto-refresh)</span>
            </span>
            <input
              type="checkbox"
              checked={lockManual}
              onChange={(e) => setLockManual(e.target.checked)}
              className="w-4 h-4 accent-[var(--color-accent-primary)] rounded cursor-pointer"
            />
          </label>
        )}

        {/* Impact Preview */}
        {isValidPrice && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5 tabular-nums">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[var(--color-text-dim)]">
                Price Delta
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 font-semibold',
                  priceDiff >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {priceDiff >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {formatRupee(priceDiff, { showSign: true, decimals: 2 })} (
                {formatPercentage(priceDiffPct, true)})
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--color-divider)] text-[11px]">
              <div>
                <span className="text-[var(--color-text-dim)] block">
                  New Portfolio Value
                </span>
                <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(newCurrentValue)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[var(--color-text-dim)] block">
                  New Unrealized P/L
                </span>
                <span
                  className={cn(
                    'text-sm font-semibold',
                    newPnl >= 0
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                >
                  {formatRupee(newPnl, { showSign: true })} (
                  {formatPercentage(newPnlPct, true)})
                </span>
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || !isValidPrice}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] disabled:opacity-50 text-[var(--color-accent-contrast)] font-semibold text-xs sm:text-[13px] flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <RefreshCw className={cn('w-4 h-4', isSubmitting && 'animate-spin')} />
          <span>{isSubmitting ? 'Updating Valuation…' : 'Confirm Price Update'}</span>
        </button>
      </form>
    </Modal>
  );
};
