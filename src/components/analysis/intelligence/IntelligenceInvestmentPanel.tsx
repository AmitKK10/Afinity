import React from 'react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import {
  formatRupee,
  formatSignedPercentage,
  formatSignedRupee,
} from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceInvestmentPanel: React.FC<Props> = ({ data }) => {
  const { investmentSection, period } = data;
  const pnlTone =
    investmentSection.unrealizedPnl > 0
      ? 'var(--color-positive)'
      : investmentSection.unrealizedPnl < 0
      ? 'var(--color-negative)'
      : 'var(--color-text-primary)';

  return (
    <div className="space-y-5" id="intel-panel-investments">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Current Portfolio</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(investmentSection.currentValue)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {investmentSection.activeHoldingsCount} active holdings
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Invested</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(investmentSection.totalInvested)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">Cost basis</span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Unrealized P&amp;L</span>
          <span className="font-heading text-lg font-semibold block mt-0.5" style={{ color: pnlTone }}>
            {formatSignedRupee(investmentSection.unrealizedPnl)}
          </span>
          <span className="text-[10px]" style={{ color: pnlTone }}>
            {formatSignedPercentage(investmentSection.unrealizedPnlPct, { unavailableLabel: 'N/A' })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Active SIP Run Rate</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(investmentSection.activeSipMonthlyTotal)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            / month · {investmentSection.activeSipCount} SIPs
          </span>
        </div>
      </div>

      {/* Asset Class & Broker Allocation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-4 space-y-2.5">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Asset Class Allocation
          </h3>
          {investmentSection.allocation.assetTypeList.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No active investment holdings.</p>
          ) : (
            <div className="space-y-2.5 af-tabular-num">
              {investmentSection.allocation.assetTypeList.map((a) => (
                <div key={a.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-medium text-[var(--color-text-primary)] truncate">
                      {a.label} ({a.count})
                    </span>
                    <span className="text-[var(--color-text-secondary)] whitespace-nowrap">
                      <strong className="text-[var(--color-text-primary)]">{formatRupee(a.currentValue)}</strong>{' '}
                      <span className="text-[10px] text-[var(--color-text-muted)]">({a.percentage.toFixed(1)}%)</span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-pill)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent-primary)]"
                      style={{ width: `${Math.min(100, Math.max(2, a.percentage))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-4 space-y-2.5">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Broker / Platform Split
          </h3>
          {investmentSection.allocation.brokerList.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)]">No broker data available.</p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] af-tabular-num">
              {investmentSection.allocation.brokerList.map((b) => (
                <div key={b.key} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <span className="font-medium text-[var(--color-text-primary)] truncate">
                    {b.brokerName} ({b.count})
                  </span>
                  <span className="whitespace-nowrap">
                    <strong className="text-[var(--color-text-primary)]">{formatRupee(b.currentValue)}</strong>{' '}
                    <span className="text-[10px] text-[var(--color-text-muted)]">({b.percentage.toFixed(1)}%)</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Investment Contribution History Ledger */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Investment Contribution History ({period.label})
          </h3>
          <span className="text-xs font-semibold text-[var(--color-info)] af-tabular-num">
            Total Added: {formatRupee(investmentSection.periodContributionsTotal)}
          </span>
        </div>

        {investmentSection.contributionHistory.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)] py-2">
            No recorded investment contributions in this period.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
            <table className="w-full text-xs text-left min-w-[500px]">
              <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Holding / Fund</th>
                  <th className="px-3 py-2.5 font-semibold">Type</th>
                  <th className="px-3 py-2.5 font-semibold">Source</th>
                  <th className="px-3 py-2.5 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                {investmentSection.contributionHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2 whitespace-nowrap text-[var(--color-text-secondary)]">{item.date}</td>
                    <td className="px-3 py-2 font-medium text-[var(--color-text-primary)]">
                      {item.investmentName}{item.isSip ? ' (SIP)' : ''}
                    </td>
                    <td className="px-3 py-2 text-[var(--color-text-muted)] text-[11px]">{item.investmentType}</td>
                    <td className="px-3 py-2 text-[var(--color-text-secondary)]">{item.sourceName}</td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--color-info)] whitespace-nowrap">
                      {formatRupee(item.amount)}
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
