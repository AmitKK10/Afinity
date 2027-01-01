import React, { useState, useRef, useEffect } from 'react';
import {
  MoreVertical,
  Edit2,
  RefreshCw,
  Archive,
  RotateCcw,
  History,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  Lock,
  AlertCircle,
  Clock,
  CheckCircle2,
  Gem,
  ScrollText,
  Coins,
  Radio,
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

export type HoldingCardVariant = 'portfolio' | 'ledger' | 'terminal';

interface InvestmentHoldingCardProps {
  holding: InvestmentHolding;
  variant?: HoldingCardVariant;
  onUpdatePrice: (holding: InvestmentHolding) => void;
  onEdit: (holding: InvestmentHolding) => void;
  onViewHistory: (holding: InvestmentHolding) => void;
  onArchive: (id: string) => void;
  onRestore?: (id: string) => void;
  onDelete?: (id: string) => void;
  onSelect?: (holding: InvestmentHolding) => void;
  isArchived?: boolean;
}

function formatQty(qty: number, unitLabel: string): string {
  if (getGlobalDisplayPreferences().privacyMode) {
    return `•• ${unitLabel}`;
  }
  const display =
    Number.isInteger(qty)
      ? qty.toLocaleString('en-IN')
      : Number(qty.toFixed(4)).toString();
  return `${display} ${unitLabel}`;
}

export const InvestmentHoldingCard: React.FC<InvestmentHoldingCardProps> = ({
  holding,
  variant = 'portfolio',
  onUpdatePrice,
  onEdit,
  onViewHistory,
  onArchive,
  onRestore,
  onDelete,
  onSelect,
  isArchived = false,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showMenu]);

  const rawType = (holding.assetType || holding.type || 'other').toString().toUpperCase();
  const isUnlisted =
    rawType === 'UNLISTED_EQUITY' ||
    holding.priceStatus === 'unlisted' ||
    !!resolveUnlistedSecurity(holding.displayName || '') ||
    !!resolveUnlistedSecurity(holding.name || '') ||
    !!resolveUnlistedSecurity(holding.symbol || '');
  const isStock = !isUnlisted && (rawType === 'STOCK' || rawType === 'STOCKS');
  const isMF = rawType === 'MUTUAL_FUND' || rawType === 'MUTUAL_FUNDS';
  const isETF = rawType === 'ETF' || rawType === 'ETFS';
  const isIPO = rawType === 'IPO';
  const isJewellery = rawType === 'JEWELLERY' || /jewel|ornament|necklace|bangle|ring/i.test(holding.name || '');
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

  const brokerName = holding.broker || holding.platform || (isGold || isJewellery ? 'Physical Vault' : 'Direct');
  const unitLabel =
    holding.unit ||
    (isStock
      ? qty === 1
        ? 'share'
        : 'shares'
      : isGold || isJewellery
      ? 'g'
      : 'units');

  const assetTypeLabel = isStock
    ? 'Equity'
    : isETF
    ? 'Index ETF'
    : isMF
    ? 'Mutual Fund'
    : isUnlisted
    ? 'Unlisted Equity'
    : isIPO
    ? 'IPO'
    : isSGB
    ? 'SGB Bond'
    : isJewellery
    ? 'Jewellery'
    : isGold
    ? 'Physical Gold'
    : 'Asset';

  const priceTime = formatPriceUpdatedTime(
    holding.priceUpdatedAt || holding.updatedAt || holding.lastUpdated
  );
  const sourceName = (holding.priceSource || 'MANUAL').toUpperCase();
  const exchangeLabel =
    holding.exchange && holding.exchange !== 'MANUAL'
      ? holding.exchange.toUpperCase()
      : sourceName === 'NSE' || sourceName === 'BSE' || sourceName === 'AMFI'
      ? sourceName
      : undefined;
  const isMarket =
    sourceName === 'AMFI' ||
    sourceName === 'NSE' ||
    sourceName === 'BSE' ||
    sourceName === 'MARKET';
  const hasFailed = !isUnlisted && holding.priceStatus === 'failed';
  const isStale = !isUnlisted && holding.priceStatus === 'stale';
  const isManualLocked = Boolean(holding.manualPriceLocked);
  const remapHint = getCorporateActionRemap(holding.symbol);
  const rawPriceStatus = String(holding.priceStatus || '').toLowerCase();
  const isCached = rawPriceStatus === 'cached';
  const freshnessLabel =
    holding.priceFreshness === 'DELAYED'
      ? 'Delayed'
      : holding.priceFreshness === 'CLOSING_PRICE'
      ? 'Closing'
      : holding.priceFreshness === 'WEEKEND_CLOSE'
      ? 'Weekend Close'
      : holding.priceFreshness === 'RECENT_CLOSE'
      ? 'Prev. Close'
      : holding.priceFreshness === 'LATEST_AVAILABLE'
      ? 'Latest Avail.'
      : holding.priceFreshness === 'STALE'
      ? 'Stale'
      : undefined;

  const statusMeta = !hasValuation
    ? { label: 'Unavailable', tone: 'text-[var(--color-text-dim)]', icon: Clock }
    : isUnlisted
    ? { label: 'Manual · Private', tone: 'text-[var(--color-text-muted)]', icon: Lock }
    : remapHint
    ? { label: 'Remap Ticker', tone: 'text-[var(--color-warning)]', icon: AlertCircle }
    : isManualLocked
    ? { label: 'Manual · Locked', tone: 'text-[var(--color-text-secondary)]', icon: Lock }
    : hasFailed
    ? { label: 'Quote Failed', tone: 'text-[var(--color-negative)]', icon: AlertCircle }
    : isStale
    ? { label: `Stale${exchangeLabel ? ` · ${exchangeLabel}` : ''}`, tone: 'text-[var(--color-warning)]', icon: Clock }
    : isCached
    ? { label: `Cached · ${sourceName}`, tone: 'text-[var(--color-text-muted)]', icon: Clock }
    : isMarket
    ? {
        label: `${freshnessLabel || 'Updated'} · ${exchangeLabel || sourceName}`,
        tone:
          holding.priceFreshness === 'STALE'
            ? 'text-[var(--color-warning)]'
            : 'text-[var(--color-positive)]',
        icon: Radio,
      }
    : { label: 'Manual Valuation', tone: 'text-[var(--color-text-muted)]', icon: CheckCircle2 };

  const StatusIcon = statusMeta.icon;

  const displayName = holding.displayName || holding.name;

  const handleCardClick = (e: React.MouseEvent) => {
    if (
      (e.target as HTMLElement).closest('button') ||
      (e.target as HTMLElement).closest('.menu-container')
    ) {
      return;
    }
    onSelect?.(holding);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(holding);
    }
  };

  const renderDropdownMenu = () => (
    <div ref={menuRef} className="menu-container relative shrink-0">
      <button
        id={`holding-menu-btn-${holding.id}`}
        type="button"
        aria-label={`More actions for ${displayName}`}
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((prev) => !prev);
        }}
        className="p-2 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {showMenu && (
        <div
          className="absolute right-0 top-full mt-1 w-48 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-modal)] shadow-2xl py-1.5 z-40 text-xs"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              onUpdatePrice(holding);
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
            <span>Update Price</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              onEdit(holding);
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <span>Edit Details</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              onViewHistory(holding);
            }}
            className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <span>Price History</span>
          </button>

          <div className="my-1 border-t border-[var(--color-divider)]" />

          {isArchived ? (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onRestore?.(holding.id);
              }}
              className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-positive)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Holding</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onArchive(holding.id);
              }}
              className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-warning)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive Holding</span>
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onDelete(holding.id);
              }}
              className="w-full px-3.5 py-2.5 flex items-center gap-2.5 text-left text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Permanently</span>
            </button>
          )}
        </div>
      )}
    </div>
  );

  /* ========== VARIANT 2: EDITORIAL LEDGER (Hairline horizontal row) ========== */
  if (variant === 'ledger') {
    return (
      <div
        id={`holding-card-${holding.id}`}
        role="button"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'py-3.5 px-3 sm:px-4 flex items-center justify-between gap-3 border-b border-[var(--color-divider)] last:border-b-0 hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer relative',
          isArchived && 'opacity-65'
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <InvestmentBrandBadge
            name={holding.name}
            symbol={holding.symbol}
            assetType={rawType}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <h4 className="text-[13px] sm:text-sm font-medium text-[var(--color-text-primary)] truncate">
                {displayName}
              </h4>
              {isArchived && (
                <span className="text-[10px] uppercase tracking-wider text-[var(--color-warning)] shrink-0">
                  Archived
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--color-text-dim)] mt-0.5 tabular-nums">
              <span>{assetTypeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{formatQty(qty, unitLabel)}</span>
              {holding.symbol && (
                <>
                  <span aria-hidden="true" className="hidden sm:inline">·</span>
                  <span className="hidden sm:inline">{holding.symbol}</span>
                </>
              )}
              <span aria-hidden="true" className="hidden md:inline">·</span>
              <span className={cn('hidden md:inline', statusMeta.tone)}>
                {statusMeta.label}
              </span>
            </div>
          </div>
        </div>

        <div className="hidden sm:block text-right tabular-nums shrink-0 pr-2">
          <span className="block text-[11px] text-[var(--color-text-dim)]">
            {isMF ? 'NAV' : isGold || isJewellery ? 'Rate/g' : 'LTP'}
          </span>
          <span className="block text-xs text-[var(--color-text-secondary)]">
            {currPrice > 0 ? formatRupee(currPrice, { decimals: 2 }) : '—'}
          </span>
        </div>

        <div className="text-right tabular-nums shrink-0">
          <div className="text-[13px] sm:text-sm font-semibold text-[var(--color-text-primary)]">
            {hasValuation ? formatRupee(currentValue) : 'Unavailable'}
          </div>
          {hasValuation && hasCostBasis ? (
            <div
              className={cn(
                'text-[11px] font-medium',
                isPositive
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-negative)]'
              )}
            >
              {formatRupee(pnl, { showSign: true })} ({formatPercentage(pnlPct, true)})
            </div>
          ) : (
            <div className="text-[11px] text-[var(--color-text-dim)]">No cost basis</div>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            id={`holding-quick-edit-${holding.id}`}
            type="button"
            aria-label={`Edit ${displayName}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(holding);
            }}
            className="hidden sm:flex p-2 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer min-h-[36px] min-w-[36px] items-center justify-center"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          {renderDropdownMenu()}
        </div>
      </div>
    );
  }

  /* ========== VARIANT 3: COMPACT TERMINAL (Dense scannable quote strip) ========== */
  if (variant === 'terminal') {
    return (
      <div
        id={`holding-card-${holding.id}`}
        role="button"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'py-2.5 px-3 flex items-center justify-between gap-2 border-b border-[var(--color-divider)] last:border-b-0 hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer tabular-nums relative',
          isArchived && 'opacity-65'
        )}
      >
        <div className="min-w-0 flex-1 flex items-center gap-2">
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full shrink-0',
              hasFailed
                ? 'bg-[var(--color-negative)]'
                : isStale
                ? 'bg-[var(--color-warning)]'
                : isUnlisted
                ? 'bg-[var(--color-text-dim)]'
                : isMarket
                ? 'bg-[var(--color-positive)]'
                : 'bg-[var(--color-accent-primary-hover)]'
            )}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-[12px] sm:text-[13px] font-semibold text-[var(--color-text-primary)] truncate">
                {holding.symbol || displayName}
              </span>
              {holding.symbol && (
                <span className="text-[11px] text-[var(--color-text-dim)] truncate hidden sm:inline">
                  {displayName}
                </span>
              )}
            </div>
            <span className="block text-[10px] text-[var(--color-text-dim)] truncate">
              {assetTypeLabel} · {formatQty(qty, unitLabel)} · {brokerName}
            </span>
          </div>
        </div>

        <div className="hidden md:block text-right shrink-0 w-24 text-xs text-[var(--color-text-muted)]">
          {avgPrice > 0 ? formatRupee(avgPrice) : '—'}
        </div>

        <div className="hidden sm:block text-right shrink-0 w-24 text-xs text-[var(--color-text-secondary)]">
          {currPrice > 0 ? formatRupee(currPrice) : '—'}
        </div>

        <div className="text-right shrink-0 w-24 sm:w-28">
          <span className="block text-[12px] sm:text-[13px] font-semibold text-[var(--color-text-primary)]">
            {hasValuation ? formatRupee(currentValue) : '—'}
          </span>
          {hasValuation && hasCostBasis ? (
            <span
              className={cn(
                'block text-[10px] font-semibold',
                isPositive
                  ? 'text-[var(--color-positive)]'
                  : 'text-[var(--color-negative)]'
              )}
            >
              {formatPercentage(pnlPct, true)}
            </span>
          ) : (
            <span className="block text-[10px] text-[var(--color-text-dim)]">—</span>
          )}
        </div>

        <div className="flex items-center shrink-0">
          <button
            id={`holding-quick-edit-${holding.id}`}
            type="button"
            aria-label={`Edit ${displayName}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(holding);
            }}
            className="hidden sm:flex p-1.5 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          {renderDropdownMenu()}
        </div>
      </div>
    );
  }

  /* ========== VARIANT 1: SIGNATURE PORTFOLIO (Asset-class personality cards) ========== */
  const surfacePersonality = isGold
    ? 'border-[var(--color-warning-border)] bg-[linear-gradient(145deg,var(--color-warning-soft),var(--color-bg-card)_58%)]'
    : isSGB
    ? 'border-[var(--color-border-strong)] bg-[linear-gradient(160deg,var(--color-accent-primary-soft),var(--color-bg-card)_55%)]'
    : isJewellery
    ? 'border-[var(--color-border-strong)] bg-[linear-gradient(145deg,var(--color-bg-card-secondary),var(--color-bg-card))]'
    : isUnlisted
    ? 'border-[var(--color-border-default)] bg-[var(--color-bg-card-secondary)]'
    : 'bg-[var(--color-bg-card)] border-[var(--color-border-card)]';

  return (
    <article
      id={`holding-card-${holding.id}`}
      role="button"
      tabIndex={0}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      className={cn(
        'relative rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer group hover:border-[var(--color-border-highlight)]',
        surfacePersonality,
        isArchived && 'opacity-70'
      )}
    >
      {/* SGB Certificate subtle double top hairline */}
      {isSGB && (
        <div
          className="pointer-events-none absolute inset-x-4 top-1.5 h-px border-t border-dashed border-[var(--color-border-strong)] opacity-60"
          aria-hidden="true"
        />
      )}

      {/* Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <InvestmentBrandBadge
            name={holding.name}
            symbol={holding.symbol}
            assetType={rawType}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
              {isGold && <Coins className="w-3 h-3 text-[var(--color-warning)] shrink-0" />}
              {isSGB && <ScrollText className="w-3 h-3 text-[var(--color-accent-primary-hover)] shrink-0" />}
              {isJewellery && <Gem className="w-3 h-3 text-[var(--color-warning)] shrink-0" />}
              {isUnlisted && <Lock className="w-3 h-3 shrink-0" />}
              <span className="truncate">{assetTypeLabel}</span>
              {isArchived && (
                <span className="text-[var(--color-warning)]">· Archived</span>
              )}
            </div>
            <h4 className="mt-0.5 text-[14px] sm:text-[15px] font-semibold text-[var(--color-text-primary)] truncate leading-snug">
              {displayName}
            </h4>
            <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--color-text-muted)] mt-0.5">
              {holding.symbol && (
                <span className="font-medium tracking-wide text-[var(--color-text-secondary)]">
                  {holding.symbol}
                </span>
              )}
              {holding.symbol && <span aria-hidden="true">·</span>}
              <span className="truncate">{brokerName}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            id={`holding-quick-edit-${holding.id}`}
            type="button"
            aria-label={`Edit ${displayName}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit(holding);
            }}
            className="p-2 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
            title="Edit holding"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          {renderDropdownMenu()}
        </div>
      </div>

      {/* Valuation & P/L Statement */}
      <div className="mt-4 pt-3.5 border-t border-[var(--color-divider)] flex items-end justify-between gap-3">
        <div className="min-w-0">
          <span className="block text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-dim)]">
            {isJewellery
              ? 'Recorded Value'
              : isGold
              ? 'Bullion Valuation'
              : isUnlisted
              ? 'Private Valuation'
              : 'Current Value'}
          </span>
          <span className="block mt-0.5 font-display text-[22px] sm:text-[24px] leading-tight font-medium text-[var(--color-text-primary)] tabular-nums truncate">
            {hasValuation ? formatRupee(currentValue) : 'Unavailable'}
          </span>
        </div>

        <div className="text-right shrink-0 tabular-nums">
          {hasValuation && hasCostBasis ? (
            <>
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 text-[13px] font-semibold',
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
              <span
                className={cn(
                  'block text-[11px] font-medium mt-0.5',
                  isPositive
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {formatRupee(pnl, { showSign: true })}
              </span>
            </>
          ) : (
            <span className="text-[11px] text-[var(--color-text-dim)]">
              {hasCostBasis ? 'Awaiting quote' : 'No cost basis'}
            </span>
          )}
        </div>
      </div>

      {/* Metadata Hairline Grid */}
      <div className="mt-3 pt-3 border-t border-[var(--color-divider)] grid grid-cols-3 gap-2 text-[11px] tabular-nums">
        <div className="min-w-0">
          <span className="block text-[10px] text-[var(--color-text-dim)]">
            {isGold || isJewellery ? 'Weight' : 'Quantity'}
          </span>
          <span className="block font-medium text-[var(--color-text-secondary)] truncate mt-0.5">
            {formatQty(qty, unitLabel)}
          </span>
        </div>
        <div className="min-w-0">
          <span className="block text-[10px] text-[var(--color-text-dim)]">
            {isMF ? 'Avg NAV' : isGold || isJewellery ? 'Cost/g' : 'Avg Price'}
          </span>
          <span className="block font-medium text-[var(--color-text-secondary)] truncate mt-0.5">
            {avgPrice > 0 ? formatRupee(avgPrice, { decimals: isMF ? 2 : 0 }) : '—'}
          </span>
        </div>
        <div className="min-w-0 text-right">
          <span className="block text-[10px] text-[var(--color-text-dim)]">
            {isMF ? 'Curr NAV' : isGold || isJewellery ? 'Rate/g' : 'CMP'}
          </span>
          <span className="block font-medium text-[var(--color-text-primary)] truncate mt-0.5">
            {currPrice > 0 ? formatRupee(currPrice, { decimals: isMF ? 2 : 0 }) : '—'}
          </span>
        </div>
      </div>

      {/* Footer Status Strip */}
      <div className="mt-3 pt-2.5 border-t border-[var(--color-divider)] flex items-center justify-between gap-2 text-[11px]">
        <span className={cn('inline-flex items-center gap-1 min-w-0 truncate', statusMeta.tone)}>
          <StatusIcon className="w-3 h-3 shrink-0" />
          <span className="truncate">{statusMeta.label}</span>
        </span>
        <span className="text-[var(--color-text-dim)] shrink-0 tabular-nums">
          {holding.schemeCode
            ? `AMFI ${holding.schemeCode}${holding.priceTradingDate ? ` · ${holding.priceTradingDate}` : ''}`
            : holding.priceTradingDate
            ? holding.priceTradingDate
            : priceTime || 'No timestamp'}
        </span>
      </div>
    </article>
  );
};
