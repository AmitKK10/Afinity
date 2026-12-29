import React, { useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronUp,
  Building2,
  CreditCard,
} from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';
import {
  AggregateFundingSafetyReport,
  formatLocalDateShort,
} from '../../../utils/financialHorizon';
import { cn } from '../../../utils/cn';

interface HorizonFundingSafetyPanelProps {
  report: AggregateFundingSafetyReport;
}

export const HorizonFundingSafetyPanel: React.FC<HorizonFundingSafetyPanelProps> = ({
  report,
}) => {
  const [expandedAccountKey, setExpandedAccountKey] = useState<string | null>(
    () => report.accounts.find((a) => a.isShortfall)?.accountKey || null
  );

  return (
    <section
      id="horizon-funding-safety-panel"
      className="af-card rounded-3xl p-5 sm:p-6 space-y-5"
      aria-label="Funding Safety Command Center"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--color-divider)]">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: report.hasShortfall
                ? 'var(--color-negative-soft)'
                : 'var(--color-positive-soft)',
              borderColor: report.hasShortfall
                ? 'var(--color-negative-border)'
                : 'var(--color-positive-border)',
              color: report.hasShortfall ? 'var(--color-negative)' : 'var(--color-positive)',
            }}
          >
            {report.hasShortfall ? (
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            ) : (
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
              Liquidity Coverage
            </span>
            <h3 className="font-heading text-xl font-semibold text-[var(--color-text-primary)]">
              Funding Safety Command Center
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Combines pending bills, transfers, SIPs, and card dues per account. Expected income is never counted as available cash.
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <div className="text-[11px] text-[var(--color-text-muted)]">Aggregate Shortfall</div>
          <div
            className="font-heading text-2xl font-semibold af-tabular-num"
            style={{
              color: report.hasShortfall ? 'var(--color-negative)' : 'var(--color-positive)',
            }}
          >
            {report.hasShortfall ? formatRupee(report.totalShortfall) : '₹0'}
          </div>
        </div>
      </div>

      {/* Per-Account Aggregate Breakdown + Conditional Funding Timeline */}
      {report.accounts.length === 0 ? (
        <p className="text-xs text-[var(--color-text-muted)] py-4">
          No pending linked obligations in the selected horizon window.
        </p>
      ) : (
        <div className="divide-y divide-[var(--color-divider)]">
          {report.accounts.map((acc) => {
            const expanded = expandedAccountKey === acc.accountKey;
            const utilPct =
              acc.availableBalance > 0
                ? Math.min(100, Math.round((acc.totalRequired / acc.availableBalance) * 100))
                : acc.totalRequired > 0
                ? 100
                : 0;

            return (
              <div key={acc.accountKey} className="py-4 first:pt-0 last:pb-0 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Building2 className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-sm text-[var(--color-text-primary)]">
                        {acc.accountName}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-dim)]">·</span>
                      <span
                        className="text-xs font-semibold"
                        style={{
                          color: acc.isShortfall ? 'var(--color-negative)' : 'var(--color-positive)',
                        }}
                      >
                        {acc.riskLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs text-[var(--color-text-muted)] mt-1 af-tabular-num">
                      <span>Balance: {formatRupee(acc.availableBalance)}</span>
                      {acc.cardTotal > 0 && <span>Card: {formatRupee(acc.cardTotal)}</span>}
                      {acc.sipTotal > 0 && <span>SIP: {formatRupee(acc.sipTotal)}</span>}
                      {acc.expenseTotal > 0 && <span>Bills: {formatRupee(acc.expenseTotal)}</span>}
                      {acc.transferOutTotal > 0 && <span>Transfers: {formatRupee(acc.transferOutTotal)}</span>}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-left sm:text-right">
                      <div className="font-heading text-base font-semibold af-tabular-num text-[var(--color-text-primary)]">
                        {formatRupee(acc.totalRequired)} required
                      </div>
                      <div
                        className="text-xs font-semibold af-tabular-num"
                        style={{
                          color: acc.isShortfall ? 'var(--color-negative)' : 'var(--color-positive)',
                        }}
                      >
                        {acc.isShortfall
                          ? `Shortfall ${formatRupee(acc.shortfall)}`
                          : `${formatRupee(acc.projectedRemaining)} remaining`}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedAccountKey(expanded ? null : acc.accountKey)}
                      aria-expanded={expanded}
                      aria-label={`${expanded ? 'Hide' : 'Show'} conditional funding timeline for ${acc.accountName}`}
                      className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer shrink-0"
                    >
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Utilization hairline */}
                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${utilPct}%`,
                      backgroundColor: acc.isShortfall
                        ? 'var(--color-negative)'
                        : utilPct >= 80
                        ? 'var(--color-warning)'
                        : 'var(--color-positive)',
                    }}
                  />
                </div>

                {/* Conditional Funding Timeline */}
                {expanded && (
                  <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        Conditional Funding Timeline
                      </span>
                      <span className="text-[var(--color-text-dim)]">
                        Projected if pending items execute · excludes expected income
                      </span>
                    </div>

                    <div className="divide-y divide-[var(--color-divider)] text-xs">
                      <div className="py-1.5 flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
                        <span>Current balance</span>
                        <span className="font-semibold af-tabular-num text-[var(--color-text-primary)]">
                          {formatRupee(acc.availableBalance)}
                        </span>
                      </div>
                      {acc.timeline.map((step) => (
                        <div
                          key={step.occurrenceId}
                          className="py-1.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 truncate">
                            <span className="af-tabular-num text-[var(--color-text-dim)] mr-2">
                              {formatLocalDateShort(step.date)}
                            </span>
                            <span className="text-[var(--color-text-primary)] font-medium">
                              {step.name}
                            </span>
                            <span className="text-[var(--color-text-muted)] af-tabular-num ml-1.5">
                              (−{formatRupee(step.amount)})
                            </span>
                          </div>
                          <span
                            className="font-semibold af-tabular-num shrink-0"
                            style={{
                              color: step.causesShortfall
                                ? 'var(--color-negative)'
                                : 'var(--color-text-primary)',
                            }}
                          >
                            {formatRupee(step.projectedBalanceAfter)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Unassigned Obligations Alert */}
      {report.unassignedObligations.length > 0 && (
        <div
          className="p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs"
          style={{
            backgroundColor: 'var(--color-warning-soft)',
            borderColor: 'var(--color-warning-border)',
          }}
        >
          <AlertTriangle
            className="w-4 h-4 shrink-0 mt-0.5"
            style={{ color: 'var(--color-warning)' }}
            aria-hidden="true"
          />
          <div className="space-y-0.5">
            <div className="font-semibold text-[var(--color-text-primary)]">
              {report.unassignedObligations.length} obligation{report.unassignedObligations.length === 1 ? '' : 's'} missing a linked funding account ({formatRupee(report.totalUnassignedAmount)})
            </div>
            <p className="text-[var(--color-text-secondary)]">
              These commitments cannot be verified against a bank balance until a funding source is assigned.
            </p>
          </div>
        </div>
      )}

      {/* Shared Credit Limit Pool Summary (UI 08 consistency — prevents double counting!) */}
      {report.sharedLimitGroups.length > 0 && (
        <div className="pt-4 border-t border-[var(--color-divider)] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-primary)]">
            <CreditCard className="w-4 h-4 text-[var(--color-accent-primary)]" aria-hidden="true" />
            <span>Shared Credit Limit Pools</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {report.sharedLimitGroups.map((pool) => (
              <div
                key={pool.groupKey}
                className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5"
              >
                <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                  {pool.cardNames.join(' + ')}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                  <span>Used {formatRupee(pool.combinedOutstanding)}</span>
                  <span>Limit {formatRupee(pool.sharedLimit)} ({pool.utilizationPercent}%)</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-card)] overflow-hidden">
                  <div
                    className={cn('h-full rounded-full')}
                    style={{
                      width: `${pool.utilizationPercent}%`,
                      backgroundColor:
                        pool.utilizationPercent >= 70
                          ? 'var(--color-negative)'
                          : pool.utilizationPercent >= 40
                          ? 'var(--color-warning)'
                          : 'var(--color-accent-primary)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Honest Local Reminder Capability Notice */}
      <div className="pt-3 border-t border-[var(--color-divider)] flex items-start gap-2.5 text-xs text-[var(--color-text-muted)]">
        <Bell className="w-4 h-4 shrink-0 mt-0.5 text-[var(--color-text-dim)]" aria-hidden="true" />
        <p>
          <span className="font-semibold text-[var(--color-text-secondary)]">Reminder note:</span>{' '}
          Deadlines are surfaced locally inside Afinity whenever you open the app. Background push notifications while the app is closed are not guaranteed on all browsers or devices.
        </p>
      </div>
    </section>
  );
};
