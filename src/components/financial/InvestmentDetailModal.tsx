import React from 'react';
import {
  X,
  RefreshCw,
  Edit2,
  History,
  Archive,
  RotateCcw,
  ShieldCheck,
  ShieldAlert,
  Clock,
  AlertCircle,
  Lock,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { InvestmentHolding } from '../../types';
import { InvestmentBrandBadge } from '../brand/InvestmentBrandBadge';
import {
  formatRupee,
  formatPercentage,
  formatPriceUpdatedTime,
  getGlobalDisplayPreferences,
} from '../../utils/formatters';
import {
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from '../../services/calculations';
import { resolveUnlistedSecurity } from '../../services/marketPrice/indianMarketDirectory';
import { getCorporateActionRemap } from '../../services/marketPrice/marketSession';
import { cn } from '../../utils/cn';

interface InvestmentDetailModalProps {
  isOpen: boolean;
  holding: InvestmentHolding | null;
  onClose: () => void;
  onUpdatePrice: (holding: InvestmentHolding) => void;
  onEdit: (holding: InvestmentHolding) => void;
  onViewHistory: (holding: InvestmentHolding) => void;
  onArchive: (id: string) => void;
  onRestore?: (id: string) => void;
}

export const InvestmentDetailModal: React.FC<InvestmentDetailModalProps> = ({
  isOpen,
  holding,
  onClose,
  onUpdatePrice,
  onEdit,
  onViewHistory,
  onArchive,
  onRestore,
}) => {
  if (!isOpen || !holding) return null;

  const rawType = (holding.assetType || holding.type || 'other').toString().toUpperCase();
  const isUnlisted =
    rawType === 'UNLISTED_EQUITY' ||
    holding.priceStatus === 'unlisted' ||
    !!resolveUnlistedSecurity(holding.displayName || '') ||
    !!resolveUnlistedSecurity(holding.name || '') ||
    !!resolveUnlistedSecurity(holding.symbol || '');
  const isStock = !isUnlisted && (rawType === 'STOCK' || rawType === 'STOCKS');
  const isETF = rawType === 'ETF' || rawType === 'ETFS';
  const isMF = rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS';
  const isJewellery = rawType === 'JEWELLERY' || /jewel|ornament/i.test(holding.name || '');
  const isGold = !isJewellery && rawType === 'GOLD';
  const isSGB = rawType === 'SGB';

  const qty = Number(holding.quantity !== undefined ? holding.quantity : holding.unitsHeld || 0);
  const avgPrice = Number(holding.averageBuyPrice || 0);
  const currPrice = Number(holding.currentPrice || 0);

  const investedAmount =
    holding.investedAmount !== undefined && holding.investedAmount > 0
      ? Number(holding.investedAmount)
      : Math.round(qty * avgPrice * 100) / 100;

  const currentValue =
    holding.currentValue !== undefined && holding.currentValue > 0
      ? Number(holding.currentValue)
      : Math.round(qty * currPrice * 100) / 100;

  const hasValuation = currentValue > 0 || currPrice > 0;
  const hasCostBasis = investedAmount > 0;
  const pnl =
    hasValuation && hasCostBasis
      ? calculateInvestmentProfitLoss(investedAmount, currentValue)
      : 0;
  const pnlPct =
    hasValuation && hasCostBasis
      ? calculateInvestmentReturnPercentage(investedAmount, currentValue)
      : 0;
  const isPositive = pnl >= 0;

  const brokerName = holding.broker || holding.platform || 'Direct';
  const unitLabel =
    holding.unit ||
    (isStock ? 'shares' : isGold || isJewellery ? 'grams' : 'units');
  const privacyMode = getGlobalDisplayPreferences().privacyMode;
  const qtyDisplay = privacyMode
    ? `•• ${unitLabel}`
    : `${Number.isInteger(qty) ? qty.toLocaleString('en-IN') : Number(qty.toFixed(4))} ${unitLabel}`;

  const sourceName = (holding.priceSource || 'MANUAL').toUpperCase();
  const priceTime = formatPriceUpdatedTime(
    holding.priceUpdatedAt || holding.updatedAt || holding.lastUpdated
  );
  const isArchived = holding.status === 'archived';
  const isFailed = !isUnlisted && holding.priceStatus === 'failed';
  const isStale = !isUnlisted && holding.priceStatus === 'stale';
  const remapHint = getCorporateActionRemap(holding.symbol);

  const assetLabel = isStock
    ? 'Equity'
    : isETF
    ? 'ETF'
    : isMF
    ? 'Mutual Fund'
    : isUnlisted
    ? 'Unlisted Equity'
    : isSGB
    ? 'Sovereign Gold Bond'
    : isJewellery
    ? 'Jewellery'
    : isGold
    ? 'Physical Gold'
    : 'Investment';

  return (
    <div
      id="investment-detail-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={holding.displayName || holding.name}
        className="w-full max-w-lg rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--color-divider)]">
          <div className="flex items-center gap-3 min-w-0">
            <InvestmentBrandBadge
              name={holding.name}
              symbol={holding.symbol}
              assetType={rawType}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
                <span>{assetLabel}</span>
                {isArchived && (
                  <span className="text-[var(--color-warning)]">· Archived</span>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-display font-medium text-[var(--color-text-primary)] truncate mt-0.5">
                {holding.displayName || holding.name}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-text-muted)] mt-0.5">
                {holding.symbol && (
                  <span className="font-semibold text-[var(--color-text-secondary)]">
                    {holding.symbol}
                  </span>
                )}
                <span>{brokerName}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail modal"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Valuation Hero Block */}
        <div className="rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] font-semibold">
              {isJewellery ? 'Recorded Valuation' : 'Current Market Valuation'}
            </span>
            {hasValuation && hasCostBasis && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 text-xs font-semibold tabular-nums',
                  isPositive
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {isPositive ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {formatPercentage(pnlPct, true)}
              </span>
            )}
          </div>

          <div className="font-display text-3xl font-medium text-[var(--color-text-primary)] tabular-nums">
            {hasValuation ? formatRupee(currentValue) : 'Unavailable'}
          </div>

          {hasValuation && hasCostBasis && (
            <div className="text-xs text-[var(--color-text-muted)] tabular-nums">
              Unrealized P/L:{' '}
              <strong
                className={
                  isPositive
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                }
              >
                {formatRupee(pnl, { showSign: true })}
              </strong>{' '}
              on {formatRupee(investedAmount)} invested
            </div>
          )}
        </div>

        {/* Editorial Position Breakdown */}
        <div className="grid grid-cols-2 gap-x-6 gap-y-3.5 text-xs tabular-nums">
          <div className="pb-2.5 border-b border-[var(--color-divider)]">
            <span className="block text-[11px] text-[var(--color-text-dim)]">
              {isGold || isJewellery ? 'Weight Held' : 'Units Held'}
            </span>
            <span className="block mt-0.5 text-sm font-semibold text-[var(--color-text-primary)]">
              {qtyDisplay}
            </span>
          </div>

          <div className="pb-2.5 border-b border-[var(--color-divider)]">
            <span className="block text-[11px] text-[var(--color-text-dim)]">
              {isMF ? 'Average NAV' : isGold || isJewellery ? 'Avg Cost / g' : 'Average Buy Price'}
            </span>
            <span className="block mt-0.5 text-sm font-semibold text-[var(--color-text-primary)]">
              {avgPrice > 0 ? formatRupee(avgPrice, { decimals: 2 }) : '—'}
            </span>
          </div>

          <div className="pb-2.5 border-b border-[var(--color-divider)]">
            <span className="block text-[11px] text-[var(--color-text-dim)]">
              {isMF ? 'Latest NAV' : isGold || isJewellery ? 'Current Rate / g' : 'Current Price'}
            </span>
            <span className="block mt-0.5 text-sm font-semibold text-[var(--color-text-primary)]">
              {currPrice > 0 ? formatRupee(currPrice, { decimals: 2 }) : '—'}
            </span>
          </div>

          <div className="pb-2.5 border-b border-[var(--color-divider)]">
            <span className="block text-[11px] text-[var(--color-text-dim)]">
              Net Worth Status
            </span>
            <span
              className={cn(
                'inline-flex items-center gap-1 mt-0.5 text-xs font-semibold',
                holding.includeInNetWorth !== false
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-warning)]'
              )}
            >
              {holding.includeInNetWorth !== false ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Included
                </>
              ) : (
                <>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Excluded
                </>
              )}
            </span>
          </div>
        </div>

        {/* Source & Identifiers */}
        <div className="space-y-2 text-xs pt-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--color-text-dim)]">Price Source / Exchange</span>
            <span className="font-medium text-[var(--color-text-secondary)]">
              {isUnlisted
                ? 'Manual (Private Market)'
                : holding.manualPriceLocked
                ? 'Manual (Locked)'
                : `${sourceName}${holding.exchange && holding.exchange !== sourceName ? ` · ${holding.exchange}` : ''}`}
            </span>
          </div>

          {holding.priceProvider && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Provider</span>
              <span className="font-medium text-[var(--color-text-secondary)] truncate max-w-[60%] text-right">
                {holding.priceProvider}
              </span>
            </div>
          )}

          {holding.quoteClassification && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Quote Status</span>
              <span className="font-medium text-[var(--color-text-secondary)]">
                {holding.quoteClassification}
              </span>
            </div>
          )}

          {holding.priceTradingDate && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Trading Date</span>
              <span className="font-medium text-[var(--color-text-secondary)] tabular-nums">
                {holding.priceTradingDate}
              </span>
            </div>
          )}

          {holding.previousClose !== undefined && holding.previousClose > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">Previous Close</span>
              <span className="font-medium text-[var(--color-text-secondary)] tabular-nums">
                {formatRupee(holding.previousClose, { decimals: 2 })}
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--color-text-dim)]">Last Updated</span>
            <span className="font-medium text-[var(--color-text-secondary)]">
              {priceTime || 'Not recorded'}
            </span>
          </div>

          {holding.bseCode && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">BSE Scrip Code</span>
              <span className="font-medium text-[var(--color-text-secondary)] tabular-nums">
                {holding.bseCode}
              </span>
            </div>
          )}

          {holding.isin && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">ISIN</span>
              <span className="font-medium text-[var(--color-text-secondary)] tabular-nums">
                {holding.isin}
              </span>
            </div>
          )}

          {holding.schemeCode && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-dim)]">AMFI Scheme Code</span>
              <span className="font-medium text-[var(--color-text-secondary)] tabular-nums">
                {holding.schemeCode}
              </span>
            </div>
          )}

          {remapHint && (
            <div className="flex items-start gap-2 pt-2 text-[var(--color-warning)] border-t border-[var(--color-divider)]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{remapHint.summary} Use Edit to choose TMPV or TMCV.</span>
            </div>
          )}

          {holding.notes && (
            <div className="pt-2 border-t border-[var(--color-divider)]">
              <span className="block text-[11px] text-[var(--color-text-dim)] mb-1">Notes</span>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                {holding.notes}
              </p>
            </div>
          )}

          {isUnlisted && (
            <div className="flex items-start gap-2 pt-2 text-[var(--color-text-muted)] border-t border-[var(--color-divider)]">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Unlisted security valued manually. Live public exchange feeds do not apply.</span>
            </div>
          )}

          {isFailed && (
            <div className="flex items-start gap-2 pt-2 text-[var(--color-negative)] border-t border-[var(--color-divider)]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Last quote request failed. Retaining the previous recorded valuation.</span>
            </div>
          )}

          {isStale && (
            <div className="flex items-start gap-2 pt-2 text-[var(--color-warning)] border-t border-[var(--color-divider)]">
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Valuation may be stale. Use Update Price to refresh or adjust manually.</span>
            </div>
          )}
        </div>

        {/* Action Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-4 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onUpdatePrice(holding);
            }}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Update Price</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit(holding);
            }}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onViewHistory(holding);
            }}
            className="flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] text-xs font-semibold transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>

          {isArchived ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRestore?.(holding.id);
              }}
              className="flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onArchive(holding.id);
              }}
              className="flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[var(--color-negative-soft)] text-[var(--color-negative)] border border-[var(--color-negative-border)] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
