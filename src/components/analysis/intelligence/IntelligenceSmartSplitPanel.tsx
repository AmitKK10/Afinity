import React from 'react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceSmartSplitPanel: React.FC<Props> = ({ data }) => {
  const { smartSplitSection, period } = data;

  return (
    <div className="space-y-5" id="intel-panel-smart-split">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Bill Paid Upfront</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(smartSplitSection.totalBillPaidUpfront)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {smartSplitSection.splitCount} split transactions
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Personal Expense Share</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(smartSplitSection.totalPersonalShare)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Counted in your spending</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Recoverable Allocated</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(smartSplitSection.totalRecoverableAllocated)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            Settled: {formatRupee(smartSplitSection.totalRecoverableSettled)}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Pending Recovery</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-warning)] block mt-0.5">
            {formatRupee(smartSplitSection.totalRecoverablePending)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Not counted as expense</span>
        </div>
      </div>

      {smartSplitSection.items.length === 0 ? (
        <p className="text-xs text-[var(--color-text-muted)] py-3">
          No Smart Split transactions recorded during {period.label}.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
          <table className="w-full text-xs text-left min-w-[520px]">
            <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th className="px-3 py-2.5 font-semibold">Date</th>
                <th className="px-3 py-2.5 font-semibold">Description</th>
                <th className="px-3 py-2.5 font-semibold text-right">Bill Paid</th>
                <th className="px-3 py-2.5 font-semibold text-right">My Share</th>
                <th className="px-3 py-2.5 font-semibold text-right">Recoverable</th>
                <th className="px-3 py-2.5 font-semibold text-right">Pending</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
              {smartSplitSection.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2 whitespace-nowrap text-[var(--color-text-secondary)]">{item.date}</td>
                  <td className="px-3 py-2">
                    <p className="font-medium text-[var(--color-text-primary)]">{item.title}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)]">
                      {item.categoryName} · {item.participantsCount} participant{item.participantsCount === 1 ? '' : 's'}
                    </p>
                  </td>
                  <td className="px-3 py-2 text-right">{formatRupee(item.totalBillPaid)}</td>
                  <td className="px-3 py-2 text-right font-semibold text-[var(--color-negative)]">
                    {formatRupee(item.myShare)}
                  </td>
                  <td className="px-3 py-2 text-right text-[var(--color-info)]">
                    {formatRupee(item.recoverableAmount)}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold text-[var(--color-warning)]">
                    {formatRupee(item.pendingRecoverable)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
