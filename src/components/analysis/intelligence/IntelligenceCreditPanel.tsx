import React from 'react';
import { Info } from 'lucide-react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceCreditPanel: React.FC<Props> = ({ data }) => {
  const { creditSection } = data;
  const pos = creditSection.position;

  const utilTone =
    pos.totalUtilization >= 50
      ? 'var(--color-negative)'
      : pos.totalUtilization >= 30
      ? 'var(--color-warning)'
      : 'var(--color-positive)';

  return (
    <div className="space-y-5" id="intel-panel-credit">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Outstanding</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(pos.totalOutstanding)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            {creditSection.activeCardsCount} active cards
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Deduplicated Limit</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {formatRupee(pos.totalCreditLimit)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            Shared pools counted once
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Overall Utilization</span>
          <span className="font-heading text-lg font-semibold block mt-0.5" style={{ color: utilTone }}>
            {pos.totalCreditLimit > 0 ? `${pos.totalUtilization.toFixed(1)}%` : 'N/A'}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            Available: {formatRupee(pos.totalAvailableCredit)}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Period Repayments</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {formatRupee(creditSection.periodCardRepayments)}
          </span>
          <span className="text-[10px] text-[var(--color-text-dim)]">
            Spends: {formatRupee(creditSection.periodCreditSpends)}
          </span>
        </div>
      </div>

      {/* Deduplicated Shared Limit Pools */}
      {creditSection.groupSummaries.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
            Shared Credit Limit Pools (Deduplicated)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 af-tabular-num">
            {creditSection.groupSummaries.map((g) => (
              <div
                key={g.groupId}
                className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-text-primary)] truncate">{g.groupName}</p>
                    <p className="text-[10px] text-[var(--color-text-muted)]">
                      {g.issuer} · {g.cardCount} linked cards
                    </p>
                  </div>
                  <span className="font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                    {g.utilizationPct.toFixed(1)}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-pill)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, g.utilizationPct))}%`,
                      backgroundColor:
                        g.utilizationPct >= 50
                          ? 'var(--color-negative)'
                          : g.utilizationPct >= 30
                          ? 'var(--color-warning)'
                          : 'var(--color-positive)',
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--color-text-secondary)]">
                  <span>Used: {formatRupee(g.combinedOutstanding)}</span>
                  <span>Pool Limit: {formatRupee(g.sharedLimit)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Honest Historical Utilization Notice */}
      <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
        <Info className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" aria-hidden="true" />
        <p>{creditSection.historicalUtilizationNote}</p>
      </div>
    </div>
  );
};
