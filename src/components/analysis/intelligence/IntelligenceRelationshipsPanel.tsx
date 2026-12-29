import React from 'react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee, formatSignedRupee } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceRelationshipsPanel: React.FC<Props> = ({ data }) => {
  const { relationshipsSection } = data;
  const { summary, personBreakdown } = relationshipsSection;

  return (
    <div className="space-y-5" id="intel-panel-relationships">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Pending Receivables</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-positive)] block mt-0.5">
            {formatRupee(summary.totalReceivables)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Owed to you · Non-cash asset</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Pending Payables</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(summary.totalPayables)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Owed by you · No auto-offset</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Net Relationship (Info)</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatSignedRupee(relationshipsSection.netPositionInformationalOnly)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Informational difference only</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Period Settlements</span>
          <span className="font-heading text-base font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(relationshipsSection.periodSettlementsReceived + relationshipsSection.periodSettlementsPaid)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            In {formatRupee(relationshipsSection.periodSettlementsReceived)} · Out {formatRupee(relationshipsSection.periodSettlementsPaid)}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Person-Wise Outstanding Balances
          </h3>
          <span className="text-[11px] text-[var(--color-text-muted)]">
            Receivables and payables are never automatically offset
          </span>
        </div>

        {personBreakdown.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)] py-3">
            No pending receivables or payables recorded.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
            <table className="w-full text-xs text-left min-w-[440px]">
              <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Person / Entity</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Receivable</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Payable</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Entries</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Overdue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                {personBreakdown.map((p) => (
                  <tr key={p.personName}>
                    <td className="px-3 py-2 font-medium text-[var(--color-text-primary)]">{p.personName}</td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--color-positive)]">
                      {p.receivable > 0 ? formatRupee(p.receivable) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--color-negative)]">
                      {p.payable > 0 ? formatRupee(p.payable) : '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-[var(--color-text-secondary)]">{p.entryCount}</td>
                    <td
                      className="px-3 py-2 text-right"
                      style={{ color: p.overdueCount > 0 ? 'var(--color-warning)' : 'var(--color-text-dim)' }}
                    >
                      {p.overdueCount > 0 ? p.overdueCount : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
