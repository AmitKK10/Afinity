import React from 'react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceAdjustmentsPanel: React.FC<Props> = ({ data }) => {
  const { adjustmentsSection } = data;

  return (
    <div className="space-y-5" id="intel-panel-adjustments">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Gross Spending</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(adjustmentsSection.grossExpenseBeforeAdjustments)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Personal share before refunds</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Expense Refunds</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-positive)] block mt-0.5">
            {formatRupee(adjustmentsSection.totalRefunds)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Deducted once from gross</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Cashback Earned</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(adjustmentsSection.totalCashbackCombined)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            Tx {formatRupee(adjustmentsSection.totalCashbackFromTransactions)} · Wallet {formatRupee(adjustmentsSection.totalCashbackFromWalletsUnique)}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Net Effective Spending</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(adjustmentsSection.netEffectiveSpending)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Cashback tracked separately</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-4 space-y-2.5">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Refund Ledger ({adjustmentsSection.refundEntries.length})
          </h3>
          {adjustmentsSection.refundEntries.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No refunds recorded in this period.</p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] af-tabular-num">
              {adjustmentsSection.refundEntries.slice(0, 10).map((rf) => (
                <div key={rf.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--color-text-primary)] truncate">{rf.title}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)] truncate">{rf.date} · → {rf.destination}</p>
                  </div>
                  <span className="font-semibold text-[var(--color-positive)] whitespace-nowrap">
                    {formatRupee(rf.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-4 space-y-2.5">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Cashback Rewards ({adjustmentsSection.cashbackEntries.length})
          </h3>
          {adjustmentsSection.cashbackEntries.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No cashback rewards recorded in this period.</p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] af-tabular-num">
              {adjustmentsSection.cashbackEntries.slice(0, 10).map((cb) => (
                <div key={cb.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--color-text-primary)] truncate">{cb.title}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)] truncate">
                      {cb.date} · {cb.destination} ({cb.source})
                    </p>
                  </div>
                  <span className="font-semibold text-[var(--color-info)] whitespace-nowrap">
                    {formatRupee(cb.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
