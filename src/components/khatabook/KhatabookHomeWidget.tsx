import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  ChevronRight,
  Plus,
  Coins,
} from 'lucide-react';
import { FinancialCard } from '../ui/FinancialCard';
import { useFinancialData } from '../../context/FinancialDataContext';
import { KhatabookEntry } from '../../types';
import { formatRupee } from '../../utils/formatters';
import {
  normalizeKhatabookType,
  getKhatabookRemainingAmount,
  getKhatabookStatus,
  getKhatabookDueInfo,
} from '../../services/calculations';

interface KhatabookHomeWidgetProps {
  onNavigateToKhatabook: () => void;
  onAddEntry: () => void;
  onSettleEntry: (entry: KhatabookEntry) => void;
}

export const KhatabookHomeWidget: React.FC<KhatabookHomeWidgetProps> = ({
  onNavigateToKhatabook,
  onAddEntry,
  onSettleEntry,
}) => {
  const { khatabookSummary, khatabookEntries } = useFinancialData();

  const isNetPositive = khatabookSummary.netPosition >= 0;

  const activeEntries = React.useMemo(() => {
    return khatabookEntries
      .filter(
        (e) =>
          (e.status || '').toString().toUpperCase() !== 'ARCHIVED' &&
          getKhatabookStatus(e) !== 'PAID'
      )
      .sort((a, b) => {
        const aStatus = getKhatabookStatus(a);
        const bStatus = getKhatabookStatus(b);
        if (aStatus === 'OVERDUE' && bStatus !== 'OVERDUE') return -1;
        if (bStatus === 'OVERDUE' && aStatus !== 'OVERDUE') return 1;
        return getKhatabookRemainingAmount(b) - getKhatabookRemainingAmount(a);
      })
      .slice(0, 3);
  }, [khatabookEntries]);

  if (khatabookEntries.length === 0) {
    return (
      <FinancialCard variant="elevated" padding="p-5 sm:p-6" className="relative overflow-hidden">
        <div data-ui-v2="" className="space-y-4">
          <div className="flex items-start justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
            <div>
              <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
                Personal Ledger
              </span>
              <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                Dues &amp; Receivables
              </h3>
            </div>
            <button
              type="button"
              id="home-khatabook-view-all-btn"
              onClick={onNavigateToKhatabook}
              className="text-xs font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-0.5 hover:underline cursor-pointer mt-1"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="py-6 px-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-2.5">
            <p className="text-xs text-[var(--color-text-muted)]">
              No active dues or receivables recorded. Track loans or money owed cleanly here.
            </p>
            <button
              type="button"
              id="home-khatabook-empty-add-btn"
              onClick={onAddEntry}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record First Due</span>
            </button>
          </div>
        </div>
      </FinancialCard>
    );
  }

  return (
    <FinancialCard variant="elevated" padding="p-5 sm:p-6" className="relative overflow-hidden">
      <div data-ui-v2="" className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
              Personal Ledger · {khatabookSummary.personCount}{' '}
              {khatabookSummary.personCount === 1 ? 'Person' : 'People'}
            </span>
            <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
              Dues &amp; Receivables
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="home-khatabook-add-btn"
              onClick={onAddEntry}
              className="px-2.5 py-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
              title="Add New Entry"
            >
              <Plus className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span className="hidden sm:inline">Add</span>
            </button>
            <button
              type="button"
              id="home-khatabook-view-all-btn"
              onClick={onNavigateToKhatabook}
              className="px-2.5 py-1.5 rounded-xl text-[var(--color-accent-primary)] text-xs font-semibold inline-flex items-center gap-0.5 hover:underline cursor-pointer"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3 Hairline Columns */}
        <div className="grid grid-cols-3 divide-x divide-[var(--color-divider)] py-1 text-center">
          <div className="pr-2">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Receive</span>
            <span className="font-heading font-semibold text-[var(--color-positive)] text-sm sm:text-base af-tabular-num">
              +{formatRupee(khatabookSummary.totalReceivables)}
            </span>
          </div>
          <div className="px-2">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Owe</span>
            <span className="font-heading font-semibold text-[var(--color-negative)] text-sm sm:text-base af-tabular-num">
              −{formatRupee(khatabookSummary.totalPayables)}
            </span>
          </div>
          <div className="pl-2">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Net</span>
            <span
              className="font-heading font-semibold text-sm sm:text-base af-tabular-num"
              style={{ color: isNetPositive ? 'var(--color-positive)' : 'var(--color-warning)' }}
            >
              {isNetPositive ? '+' : ''}
              {formatRupee(khatabookSummary.netPosition)}
            </span>
          </div>
        </div>

        {khatabookSummary.overdueCount > 0 && (
          <div className="px-3 py-2 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-between text-xs text-[var(--color-negative)]">
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {khatabookSummary.overdueCount} Overdue
            </span>
            <span className="font-semibold af-tabular-num">
              {formatRupee(khatabookSummary.overdueAmount)}
            </span>
          </div>
        )}

        {activeEntries.length > 0 && (
          <div className="divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
            {activeEntries.map((entry) => {
              const type = normalizeKhatabookType(entry.entryType || entry.type);
              const isReceivable = type === 'RECEIVABLE';
              const remaining = getKhatabookRemainingAmount(entry);
              const dueInfo = getKhatabookDueInfo(entry);

              return (
                <div
                  key={entry.id}
                  className="py-3 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: isReceivable
                          ? 'var(--color-positive-soft)'
                          : 'var(--color-negative-soft)',
                        borderColor: isReceivable
                          ? 'var(--color-positive-border)'
                          : 'var(--color-negative-border)',
                        color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                      }}
                    >
                      {isReceivable ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--color-text-primary)] block truncate text-[13px]">
                        {entry.personName}
                      </span>
                      {entry.dueDate && (
                        <span
                          className="text-[11px] block"
                          style={{
                            color: dueInfo.isOverdue
                              ? 'var(--color-negative)'
                              : 'var(--color-text-muted)',
                          }}
                        >
                          {dueInfo.displayText}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className="font-heading font-semibold text-xs sm:text-sm af-tabular-num"
                      style={{
                        color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                      }}
                    >
                      {isReceivable ? '+' : '−'}
                      {formatRupee(remaining)}
                    </span>
                    <button
                      type="button"
                      id={`home-settle-entry-${entry.id}`}
                      onClick={() => onSettleEntry(entry)}
                      className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-accent-primary)] text-[var(--color-text-primary)] hover:text-[var(--color-text-inverse)] border border-[var(--color-border-subtle)] cursor-pointer transition-colors"
                      title={isReceivable ? 'Receive Money' : 'Pay Money'}
                    >
                      <Coins className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FinancialCard>
  );
};
