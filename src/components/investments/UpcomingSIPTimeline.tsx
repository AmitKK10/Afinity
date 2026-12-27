import React, { useMemo } from 'react';
import {
  Calendar,
  Landmark,
  Pencil,
  Play,
  Pause,
  Plus,
  ArrowRightLeft,
} from 'lucide-react';
import { SIPSafetyEvaluation } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface UpcomingSIPTimelineProps {
  evaluations: SIPSafetyEvaluation[];
  onEditSIP: (sipId: string) => void;
  onToggleSIPStatus: (sipId: string) => void;
  onAddSIP?: () => void;
  onTransferFunds?: (bankId?: string) => void;
}

export const UpcomingSIPTimeline: React.FC<UpcomingSIPTimelineProps> = ({
  evaluations,
  onEditSIP,
  onToggleSIPStatus,
  onAddSIP,
  onTransferFunds,
}) => {
  const sortedEvals = useMemo(() => {
    return [...evaluations].sort((a, b) => {
      if (a.isStopped && !b.isStopped) return 1;
      if (!a.isStopped && b.isStopped) return -1;
      return (a.nextDeductionDate || '').localeCompare(b.nextDeductionDate || '');
    });
  }, [evaluations]);

  const groupedTimeline = useMemo(() => {
    const groups: {
      title: string;
      subtitle: string;
      items: SIPSafetyEvaluation[];
      totalAmount: number;
    }[] = [];

    const getDays = (e: SIPSafetyEvaluation) => e.daysUntil ?? e.daysUntilDeduction ?? 99;
    const getAmt = (e: SIPSafetyEvaluation) =>
      e.amount ?? e.requiredAmount ?? Number(e.sip?.amount || 0);

    const immediate = sortedEvals.filter((e) => !e.isStopped && getDays(e) <= 7);
    const thisMonth = sortedEvals.filter((e) => !e.isStopped && getDays(e) > 7 && getDays(e) <= 30);
    const laterOrStopped = sortedEvals.filter((e) => e.isStopped || getDays(e) > 30);

    if (immediate.length > 0) {
      groups.push({
        title: 'Next 7 Days',
        subtitle: 'Immediate liquidity window for active SIP schedules',
        items: immediate,
        totalAmount: immediate.reduce((sum, i) => sum + getAmt(i), 0),
      });
    }

    if (thisMonth.length > 0) {
      groups.push({
        title: 'Days 8 to 30',
        subtitle: 'Upcoming scheduled deductions later this cycle',
        items: thisMonth,
        totalAmount: thisMonth.reduce((sum, i) => sum + getAmt(i), 0),
      });
    }

    if (laterOrStopped.length > 0) {
      groups.push({
        title: 'Beyond 30 Days & Paused',
        subtitle: 'Later quarterly cycles and currently paused plans',
        items: laterOrStopped,
        totalAmount: laterOrStopped.reduce((sum, i) => sum + (i.isStopped ? 0 : getAmt(i)), 0),
      });
    }

    return groups;
  }, [sortedEvals]);

  if (evaluations.length === 0) {
    return (
      <div className="af-card rounded-2xl p-10 text-center space-y-3">
        <Calendar className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
        <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
          No upcoming SIP schedules
        </h3>
        <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
          Add a SIP plan to see chronological monthly deduction dates and balance readiness checks.
        </p>
        {onAddSIP && (
          <button
            type="button"
            onClick={onAddSIP}
            className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add SIP Plan</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div id="upcoming-sip-timeline" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-dim)] block">
            Monthly Editorial Schedule
          </span>
          <h3 className="text-xl font-display font-medium text-[var(--color-text-primary)] mt-0.5">
            Upcoming SIP Calendar
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Scheduled debit dates checked against locally recorded bank balances.
          </p>
        </div>

        {onAddSIP && (
          <button
            type="button"
            onClick={onAddSIP}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add SIP Plan</span>
          </button>
        )}
      </div>

      {groupedTimeline.map((group) => (
        <section key={group.title} className="af-card rounded-2xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 bg-[var(--color-bg-subtle)]">
            <div>
              <h4 className="text-sm font-display font-medium text-[var(--color-text-primary)]">
                {group.title}
              </h4>
              <p className="text-[11px] text-[var(--color-text-muted)]">{group.subtitle}</p>
            </div>
            <div className="text-right tabular-nums">
              <span className="text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Active Window Total
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                {formatRupee(group.totalAmount)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[var(--color-divider)]">
            {group.items.map((item) => {
              const isStopped = Boolean(item.isStopped || item.safetyStatus === 'STOPPED');
              const isNoBank = Boolean(
                item.safetyStatus === 'NO_BANK_LINKED' ||
                  item.status === 'NO_BANK_LINKED' ||
                  (!item.bankAccount && !item.bankName && !item.bankDisplayName)
              );
              const amount = item.amount ?? item.requiredAmount ?? Number(item.sip?.amount || 0);
              const balance = item.availableBalance ?? item.bankCurrentBalance ?? 0;
              const isShortfall =
                !isStopped &&
                !isNoBank &&
                (item.safetyStatus === 'CRITICAL_INSUFFICIENT' ||
                  item.status === 'INSUFFICIENT' ||
                  item.isInsufficient ||
                  (item.shortfall ?? 0) > 0 ||
                  balance < amount);
              const isAtRisk =
                !isStopped &&
                !isShortfall &&
                !isNoBank &&
                (item.safetyStatus === 'AT_RISK' || balance < amount * 1.2);
              const shortfallAmt =
                item.shortfall && item.shortfall > 0 ? item.shortfall : Math.max(0, amount - balance);
              const dayBadge = item.sip?.deductionDay
                ? String(item.sip.deductionDay).padStart(2, '0')
                : '—';

              return (
                <div
                  key={item.sipId}
                  className={cn(
                    'px-4 sm:px-5 py-4 flex flex-col gap-3',
                    isStopped && 'opacity-70'
                  )}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div
                        className={cn(
                          'w-10 h-10 rounded-xl border flex flex-col items-center justify-center shrink-0 tabular-nums',
                          isStopped
                            ? 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-dim)]'
                            : isShortfall
                            ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                            : 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]'
                        )}
                      >
                        <span className="text-sm font-display font-medium leading-none">
                          {dayBadge}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h5 className="text-sm font-medium text-[var(--color-text-primary)] break-words">
                            {item.fundName || item.sip?.fundName}
                          </h5>
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide whitespace-nowrap',
                              isStopped
                                ? 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                                : isShortfall
                                ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                                : isNoBank || isAtRisk
                                ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                                : 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                            )}
                          >
                            {isStopped
                              ? 'Paused'
                              : isNoBank
                              ? 'No bank'
                              : isShortfall
                              ? `Shortfall ${formatRupee(shortfallAmt)}`
                              : isAtRisk
                              ? 'Low buffer'
                              : 'Funded'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          <span>
                            {item.nextDeductionFormatted || item.nextDeductionDate}
                          </span>
                          {(item.relativeDaysLabel || item.relativeDateLabel) && (
                            <>
                              <span>·</span>
                              <span>{item.relativeDaysLabel || item.relativeDateLabel}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Landmark className="w-3 h-3 shrink-0" />
                            {item.bankDisplayName || item.bankName || 'Unlinked'}
                          </span>
                          {!isNoBank && (
                            <span className="text-[var(--color-text-dim)]">
                              (Avail {formatRupee(balance)})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <MoneyDisplay amount={amount} size="md" className="font-semibold" />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleSIPStatus(item.sipId)}
                          aria-label={isStopped ? 'Resume SIP plan' : 'Pause SIP plan'}
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] flex items-center justify-center cursor-pointer"
                        >
                          {isStopped ? (
                            <Play className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                          ) : (
                            <Pause className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditSIP(item.sipId)}
                          aria-label="Edit SIP plan"
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] flex items-center justify-center cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {(isShortfall || isAtRisk) && onTransferFunds && (
                    <button
                      type="button"
                      onClick={() => onTransferFunds(item.bankAccountId || item.bankAccount?.id)}
                      className={cn(
                        'self-start min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer',
                        isShortfall
                          ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                          : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                      )}
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>
                        {isShortfall
                          ? `Transfer to ${item.bankDisplayName || item.bankName || 'bank'}`
                          : `Top up buffer`}
                      </span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
