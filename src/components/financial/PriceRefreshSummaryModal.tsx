import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Info,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import {
  PortfolioPriceRefreshSummary,
  PriceRefreshFailureItem,
} from '../../types';
import { formatRupee, formatRelativeTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface PriceRefreshSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  summary: PortfolioPriceRefreshSummary | null;
  onForceRefresh?: () => void;
  onInspectHolding?: (holdingId: string) => void;
}

type SummaryFilterTab = 'all' | 'failed' | 'updated' | 'unchanged';

export const PriceRefreshSummaryModal: React.FC<PriceRefreshSummaryModalProps> = ({
  isOpen,
  onClose,
  summary,
  onForceRefresh,
  onInspectHolding,
}) => {
  const [activeFilter, setActiveFilter] = useState<SummaryFilterTab>('all');
  const [selectedFailure, setSelectedFailure] =
    useState<PriceRefreshFailureItem | null>(null);

  if (!isOpen || !summary) return null;

  const totalAttempted = summary.totalAttempted || 0;
  const totalUpdated = summary.totalUpdated || 0;
  const totalUnchanged = summary.totalUnchanged || 0;
  const totalSuccess =
    summary.totalSuccess !== undefined
      ? summary.totalSuccess
      : totalUpdated + totalUnchanged;
  const totalFailed = summary.totalFailed || 0;

  const updatedList = summary.updatedHoldings || [];
  const unchangedList = summary.unchangedHoldings || [];
  const failedList = summary.failedHoldings || [];

  const isCompleteSuccess = summary.isCompleteSuccess;
  const hasPartialFailures =
    summary.hasPartialFailures || (totalSuccess > 0 && totalFailed > 0);
  const isAllFailed = totalSuccess === 0 && totalFailed > 0;

  const filterTabs: Array<{ id: SummaryFilterTab; label: string; count: number }> = [
    { id: 'all', label: 'All', count: totalAttempted },
    { id: 'failed', label: 'Retained / Failed', count: failedList.length },
    { id: 'updated', label: 'Updated', count: updatedList.length },
    { id: 'unchanged', label: 'Unchanged', count: unchangedList.length },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Market Price Sync Report"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-5 sm:p-6 space-y-5 max-h-[90vh] flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                'w-10 h-10 rounded-xl flex items-center justify-center border shrink-0',
                isCompleteSuccess
                  ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                  : hasPartialFailures
                  ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                  : isAllFailed
                  ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                  : 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]'
              )}
            >
              {isCompleteSuccess ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : hasPartialFailures ? (
                <AlertTriangle className="w-5 h-5" />
              ) : isAllFailed ? (
                <AlertCircle className="w-5 h-5" />
              ) : (
                <Info className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-display font-medium text-[var(--color-text-primary)]">
                Market Price Sync Report
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                {formatRelativeTime(summary.timestamp)} ·{' '}
                {summary.statusHeadline || `${totalSuccess} verified, ${totalFailed} retained`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-4 gap-3 pb-3 border-b border-[var(--color-divider)] shrink-0 tabular-nums">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
              Attempted
            </span>
            <span className="font-display text-xl font-medium text-[var(--color-text-primary)]">
              {totalAttempted}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-positive)]">
              Updated
            </span>
            <span className="font-display text-xl font-medium text-[var(--color-positive)]">
              {totalUpdated}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
              Unchanged
            </span>
            <span className="font-display text-xl font-medium text-[var(--color-text-primary)]">
              {totalUnchanged}
            </span>
          </div>
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-[var(--color-warning)]">
              Retained
            </span>
            <span className="font-display text-xl font-medium text-[var(--color-warning)]">
              {totalFailed}
            </span>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 shrink-0">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={cn(
                'px-3 min-h-[34px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer tabular-nums',
                activeFilter === tab.id
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
              )}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>

        {/* Scrollable Diagnostics */}
        <div className="overflow-y-auto space-y-4 pr-1 flex-1 min-h-0">
          {(activeFilter === 'all' || activeFilter === 'failed') &&
            failedList.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-warning)] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Retained / Unresolved ({failedList.length})
                </h4>

                <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
                  {failedList.map((item, index) => {
                    const isSelected = selectedFailure === item;
                    return (
                      <div
                        key={item.id || index}
                        onClick={() => setSelectedFailure(isSelected ? null : item)}
                        className="py-3 space-y-1.5 cursor-pointer hover:bg-[var(--color-bg-hover)] -mx-2 px-2 rounded-lg transition-colors text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                              {item.name}
                            </span>
                            <span className="text-[11px] text-[var(--color-text-dim)]">
                              {[item.assetType, item.symbol].filter(Boolean).join(' · ')}
                              {item.isUnlisted ? ' · Unlisted' : ''}
                            </span>
                          </div>
                          <span className="text-[11px] text-[var(--color-warning)] font-medium shrink-0">
                            Retained
                          </span>
                        </div>

                        <p className="text-[11px] text-[var(--color-text-muted)] leading-snug">
                          {item.reason}
                        </p>

                        {isSelected && (
                          <div className="pt-2 flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-[var(--color-text-dim)] tabular-nums">
                              Last recorded:{' '}
                              <strong className="text-[var(--color-text-primary)]">
                                {item.lastKnownPrice
                                  ? formatRupee(item.lastKnownPrice, { decimals: 2 })
                                  : 'Manual'}
                              </strong>
                            </span>
                            {onInspectHolding &&
                              item.id !== 'system' &&
                              item.id !== 'network' && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onClose();
                                    onInspectHolding(item.id);
                                  }}
                                  className="text-[var(--color-accent-primary-hover)] font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
                                >
                                  <span>Update Manually</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          {(activeFilter === 'all' || activeFilter === 'updated') &&
            updatedList.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Updated Holdings ({updatedList.length})
                </h4>

                <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
                  {updatedList.map((h, i) => (
                    <div
                      key={h.id || i}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--color-text-primary)] block truncate">
                          {h.name}
                        </span>
                        <span className="text-[11px] text-[var(--color-text-dim)]">
                          {h.source} {h.asOfDate ? `· ${h.asOfDate}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 tabular-nums font-medium">
                        <span className="text-[var(--color-text-dim)] line-through">
                          {formatRupee(h.oldPrice, { decimals: 2 })}
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                        <span className="text-[var(--color-positive)] font-semibold">
                          {formatRupee(h.newPrice, { decimals: 2 })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {(activeFilter === 'all' || activeFilter === 'unchanged') &&
            unchangedList.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verified Unchanged ({unchangedList.length})
                </h4>

                <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
                  {unchangedList.map((h, i) => (
                    <div
                      key={h.id || i}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--color-text-primary)] block truncate">
                          {h.name}
                        </span>
                        <span className="text-[11px] text-[var(--color-text-dim)]">
                          {h.source}
                        </span>
                      </div>
                      <span className="font-semibold text-[var(--color-text-secondary)] tabular-nums">
                        {formatRupee(h.newPrice, { decimals: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {activeFilter === 'failed' && failedList.length === 0 && (
            <div className="py-8 text-center text-xs text-[var(--color-positive)]">
              <CheckCircle2 className="w-5 h-5 mx-auto mb-1.5" />
              <span>All attempted assets returned verified quotes.</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-[var(--color-divider)] shrink-0">
          {onForceRefresh ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onForceRefresh();
              }}
              className="text-[var(--color-accent-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-query All</span>
            </button>
          ) : (
            <span className="text-[11px] text-[var(--color-text-dim)]">
              Market Price Engine
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 min-h-[40px] rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-semibold text-xs transition-colors cursor-pointer"
          >
            Close Report
          </button>
        </div>
      </div>
    </div>
  );
};
