import React, { useMemo } from 'react';
import { Award, TrendingDown, Layers, ChevronRight, Edit2 } from 'lucide-react';
import { InvestmentHolding } from '../../types';
import {
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from '../../services/calculations';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { InvestmentBrandBadge } from '../brand/InvestmentBrandBadge';
import { cn } from '../../utils/cn';

interface InvestmentPerformanceSectionProps {
  holdings: InvestmentHolding[];
  onSelectHolding?: (holding: InvestmentHolding) => void;
  onEditHolding?: (holding: InvestmentHolding) => void;
  onUpdatePrice?: (holding: InvestmentHolding) => void;
}

export const InvestmentPerformanceSection: React.FC<InvestmentPerformanceSectionProps> = ({
  holdings,
  onSelectHolding,
  onEditHolding,
}) => {
  const activeHoldings = useMemo(
    () => holdings.filter((h) => h.status === 'active' || !h.status),
    [holdings]
  );

  const computedList = useMemo(() => {
    return activeHoldings.map((h) => {
      const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
      const avg = Number(h.averageBuyPrice || 0);
      const currPrice = Number(h.currentPrice || 0);
      const invested =
        h.investedAmount !== undefined && h.investedAmount > 0
          ? Number(h.investedAmount)
          : qty * avg;
      const current =
        h.currentValue !== undefined && h.currentValue > 0
          ? Number(h.currentValue)
          : qty * currPrice;
      const hasReturnBasis = invested > 0 && current > 0;
      const pnl = hasReturnBasis
        ? calculateInvestmentProfitLoss(invested, current)
        : 0;
      const retPct = hasReturnBasis
        ? calculateInvestmentReturnPercentage(invested, current)
        : 0;

      return {
        holding: h,
        invested,
        current,
        pnl,
        retPct,
        hasReturnBasis,
      };
    });
  }, [activeHoldings]);

  const topHoldings = useMemo(
    () => [...computedList].sort((a, b) => b.current - a.current).slice(0, 4),
    [computedList]
  );

  const pricedForPerf = useMemo(
    () => computedList.filter((item) => item.hasReturnBasis),
    [computedList]
  );

  const bestPerformer = useMemo(() => {
    if (pricedForPerf.length === 0) return null;
    return [...pricedForPerf].sort((a, b) => b.retPct - a.retPct)[0];
  }, [pricedForPerf]);

  const worstPerformer = useMemo(() => {
    if (pricedForPerf.length <= 1) return null;
    const sorted = [...pricedForPerf].sort((a, b) => a.retPct - b.retPct);
    if (bestPerformer && sorted[0].holding.id === bestPerformer.holding.id) return null;
    return sorted[0];
  }, [pricedForPerf, bestPerformer]);

  if (activeHoldings.length === 0) return null;

  return (
    <section id="investment-performance-section" className="space-y-4">
      {/* Best & Lowest Performers — Clean Editorial Strips */}
      {(bestPerformer || worstPerformer) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {bestPerformer && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectHolding?.(bestPerformer.holding)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectHolding?.(bestPerformer.holding);
                }
              }}
              className="af-card rounded-2xl p-4 sm:p-5 hover:border-[var(--color-border-highlight)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)]">
                  <Award className="w-3.5 h-3.5" />
                  Top Performer
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums',
                      bestPerformer.retPct >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-negative)]'
                    )}
                  >
                    {formatPercentage(bestPerformer.retPct, true)}
                  </span>
                  {onEditHolding && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditHolding(bestPerformer.holding);
                      }}
                      className="p-1.5 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
                      title="Edit holding"
                      aria-label={`Edit ${bestPerformer.holding.displayName || bestPerformer.holding.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-3">
                <InvestmentBrandBadge
                  name={bestPerformer.holding.name}
                  symbol={bestPerformer.holding.symbol}
                  assetType={bestPerformer.holding.assetType || bestPerformer.holding.type}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                    {bestPerformer.holding.displayName || bestPerformer.holding.name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-text-muted)] mt-0.5 tabular-nums">
                    <span>{formatRupee(bestPerformer.current)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={cn(
                        'font-semibold',
                        bestPerformer.pnl >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-negative)]'
                      )}
                    >
                      {formatRupee(bestPerformer.pnl, { showSign: true })}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-text-primary)] transition-colors shrink-0" />
              </div>
            </div>
          )}

          {worstPerformer && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onSelectHolding?.(worstPerformer.holding)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectHolding?.(worstPerformer.holding);
                }
              }}
              className="af-card rounded-2xl p-4 sm:p-5 hover:border-[var(--color-border-highlight)] transition-colors cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]',
                    worstPerformer.retPct < 0
                      ? 'text-[var(--color-negative)]'
                      : 'text-[var(--color-text-muted)]'
                  )}
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  Lowest Performer
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-xs font-semibold tabular-nums',
                      worstPerformer.retPct >= 0
                        ? 'text-[var(--color-positive)]'
                        : 'text-[var(--color-negative)]'
                    )}
                  >
                    {formatPercentage(worstPerformer.retPct, true)}
                  </span>
                  {onEditHolding && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditHolding(worstPerformer.holding);
                      }}
                      className="p-1.5 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
                      title="Edit holding"
                      aria-label={`Edit ${worstPerformer.holding.displayName || worstPerformer.holding.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-3">
                <InvestmentBrandBadge
                  name={worstPerformer.holding.name}
                  symbol={worstPerformer.holding.symbol}
                  assetType={worstPerformer.holding.assetType || worstPerformer.holding.type}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                    {worstPerformer.holding.displayName || worstPerformer.holding.name}
                  </h4>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[var(--color-text-muted)] mt-0.5 tabular-nums">
                    <span>{formatRupee(worstPerformer.current)}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={cn(
                        'font-semibold',
                        worstPerformer.pnl >= 0
                          ? 'text-[var(--color-positive)]'
                          : 'text-[var(--color-negative)]'
                      )}
                    >
                      {formatRupee(worstPerformer.pnl, { showSign: true })}
                    </span>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-text-primary)] transition-colors shrink-0" />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top Portfolio Holdings Ledger */}
      <div className="af-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
            <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] tracking-tight">
              Largest Positions
            </h3>
          </div>
          <span className="text-[11px] text-[var(--color-text-dim)]">
            By market value
          </span>
        </div>

        <div className="divide-y divide-[var(--color-divider)]">
          {topHoldings.map((item, idx) => {
            const isPos = item.pnl >= 0;
            return (
              <div
                key={item.holding.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectHolding?.(item.holding)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectHolding?.(item.holding);
                  }
                }}
                className="py-3 flex items-center justify-between gap-3 hover:bg-[var(--color-bg-hover)] -mx-2 px-2 rounded-xl transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-display text-sm text-[var(--color-text-dim)] w-5 text-center shrink-0 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <InvestmentBrandBadge
                    name={item.holding.name}
                    symbol={item.holding.symbol}
                    assetType={item.holding.assetType || item.holding.type}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <h5 className="text-[13px] sm:text-sm font-medium text-[var(--color-text-primary)] truncate">
                      {item.holding.displayName || item.holding.name}
                    </h5>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)] truncate">
                      <span>{item.holding.broker || item.holding.platform || 'Direct'}</span>
                      {item.holding.symbol && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tracking-wide">{item.holding.symbol}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="text-[13px] sm:text-sm font-semibold text-[var(--color-text-primary)]">
                      {formatRupee(item.current)}
                    </div>
                    {item.hasReturnBasis ? (
                      <div className="flex items-center justify-end gap-1.5 text-[11px] mt-0.5">
                        <span
                          className={
                            isPos
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-negative)]'
                          }
                        >
                          {formatRupee(item.pnl, { showSign: true })}
                        </span>
                        <span
                          className={cn(
                            'font-medium',
                            isPos
                              ? 'text-[var(--color-positive)]'
                              : 'text-[var(--color-negative)]'
                          )}
                        >
                          ({formatPercentage(item.retPct, true)})
                        </span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                        No cost basis
                      </div>
                    )}
                  </div>

                  {onEditHolding && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditHolding(item.holding);
                      }}
                      className="hidden sm:inline-flex p-2 rounded-lg text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
                      title="Edit holding"
                      aria-label={`Edit ${item.holding.displayName || item.holding.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
