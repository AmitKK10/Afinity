import React, { useState } from 'react';
import {
  AlertTriangle,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Landmark,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import { SIPSafetyReport } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface SIPSafetyAlertBannerProps {
  report: SIPSafetyReport | null;
  onRefresh?: () => void;
  onNavigateToTransfer?: (bankId?: string) => void;
  onNavigateToSIPs?: () => void;
  className?: string;
}

export const SIPSafetyAlertBanner: React.FC<SIPSafetyAlertBannerProps> = ({
  report,
  onRefresh,
  onNavigateToTransfer,
  onNavigateToSIPs,
  className,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  if (!report || isDismissed) return null;

  const insufficientAccounts = report.insufficientBankAccounts || [];
  const hasInsufficient = insufficientAccounts.length > 0;
  const hasAtRisk = (report.atRiskSIPsCount || 0) > 0;

  if (!hasInsufficient && !hasAtRisk) {
    return null;
  }

  const isCritical = hasInsufficient;

  return (
    <div
      id="sip-safety-alert-banner"
      className={cn(
        'af-card rounded-2xl p-4 sm:p-5 border transition-colors',
        isCritical
          ? 'border-[var(--color-negative-border)]'
          : 'border-[var(--color-warning-border)]',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className={cn(
              'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
              isCritical
                ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
            )}
          >
            {isCritical ? (
              <AlertCircle className="w-5 h-5" />
            ) : (
              <AlertTriangle className="w-5 h-5" />
            )}
          </div>

          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-display font-medium text-[var(--color-text-primary)]">
                {isCritical
                  ? `Upcoming SIP shortfall of ${formatRupee(report.totalShortfall ?? report.totalShortfallAmount ?? 0)}`
                  : `${report.atRiskSIPsCount} upcoming SIP(s) need liquidity review`}
              </h4>
              <span
                className={cn(
                  'text-[10px] font-semibold px-2 py-0.5 rounded-md border uppercase tracking-wider',
                  isCritical
                    ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                    : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
                )}
              >
                {isCritical ? 'Shortfall' : 'Review'}
              </span>
            </div>

            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              {isCritical
                ? `${insufficientAccounts.length} linked bank account(s) hold less than total scheduled SIP debits over the next 30 days.`
                : `Total required in next 7 days: ${formatRupee(report.requiredInNext7Days ?? report.totalDueNext7Days ?? 0)}.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
          {onRefresh && (
            <button
              type="button"
              id="btn-refresh-sip-safety"
              onClick={onRefresh}
              aria-label="Re-check balances"
              className="min-h-[40px] min-w-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded((prev) => !prev)}
            className="min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>{isExpanded ? 'Hide' : 'Details'}</span>
            {isExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Dismiss alert"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-[var(--color-divider)] space-y-3">
          <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)] block">
            Affected Bank Accounts
          </span>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {insufficientAccounts.map((item) => {
              const dueTotal =
                item.totalCommittedNext30Days ?? item.totalCommitted ?? item.totalRequiredAmount ?? 0;
              const sipsDue = item.sipsDue || [];
              return (
                <div
                  key={item.bankAccountId}
                  className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-negative-border)] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Landmark className="w-4 h-4 text-[var(--color-negative)] shrink-0" />
                      <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                        {item.bankDisplayName || item.bankName}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[var(--color-negative)] tabular-nums shrink-0">
                      −{formatRupee(item.shortfall)}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums pt-2 border-t border-[var(--color-divider)]">
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        Available
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(item.availableBalance)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        Due (30d)
                      </span>
                      <span className="font-semibold text-[var(--color-warning)]">
                        {formatRupee(dueTotal)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        Deficit
                      </span>
                      <span className="font-semibold text-[var(--color-negative)]">
                        −{formatRupee(item.shortfall)}
                      </span>
                    </div>
                  </div>

                  {sipsDue.length > 0 && (
                    <div className="space-y-1 text-[11px] text-[var(--color-text-muted)]">
                      {sipsDue.map((s) => (
                        <div key={s.sipId} className="flex justify-between gap-2">
                          <span className="truncate">{s.fundName}</span>
                          <span className="tabular-nums shrink-0">
                            {formatRupee(s.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {onNavigateToTransfer && (
                    <button
                      type="button"
                      onClick={() => onNavigateToTransfer(item.bankAccountId)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span>Transfer Funds</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {onNavigateToSIPs && (
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onNavigateToSIPs}
                className="text-xs font-semibold text-[var(--color-accent-primary-hover)] hover:underline cursor-pointer"
              >
                Review all SIP plans →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
