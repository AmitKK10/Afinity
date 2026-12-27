import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Landmark,
  ArrowRight,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Bell,
  BellRing,
} from 'lucide-react';
import {
  SIPRecord,
  SIPIndividualSafetyEvaluation,
  BankAccount,
  SIPSafetyStatus,
} from '../../types';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { useFinancialData } from '../../context/FinancialDataContext';

interface UpcomingPaymentRisksSectionProps {
  evaluations: SIPIndividualSafetyEvaluation[];
  sips: SIPRecord[];
  bankAccounts: BankAccount[];
  onTransferFunds?: (bankId?: string) => void;
  onRefreshSafety?: () => void;
  onEditSIP?: (sip: SIPRecord) => void;
  onViewDetailsSIP?: (sip: SIPRecord) => void;
  reminderPreferences?: Record<string, boolean>;
  onToggleReminder?: (sipId: string) => void;
  className?: string;
}

type RiskUrgencyTier = 1 | 2 | 3;

interface CategorizedEvaluation {
  evaluation: SIPIndividualSafetyEvaluation;
  sip: SIPRecord;
  tier: RiskUrgencyTier;
  tierLabel: 'Shortfall' | 'Low Buffer' | 'Funded';
  daysUntil: number;
  shortfallAmount: number;
  bufferAmount: number;
  bankName: string;
  accountNumberMasked: string;
  availableBalance: number;
  requiredAmount: number;
  bankAccountId?: string;
  reminderDateFormatted: string;
}

export const UpcomingPaymentRisksSection: React.FC<UpcomingPaymentRisksSectionProps> = ({
  evaluations,
  sips,
  bankAccounts,
  onTransferFunds,
  onRefreshSafety,
  reminderPreferences: propReminderPrefs,
  onToggleReminder: propOnToggleReminder,
  className,
}) => {
  const [filterTier, setFilterTier] = useState<'all' | 'risks_only' | 'critical' | 'low_buffer' | 'safe'>('all');
  const [isAllSafeExpanded, setIsAllSafeExpanded] = useState(false);
  const [recentToggledId, setRecentToggledId] = useState<string | null>(null);

  const financialData = useFinancialData();
  const contextReminderPrefs = financialData?.sipReminderPreferences || {};
  const contextToggleReminder = financialData?.toggleSIPReminder;
  const activeReminderPrefs = propReminderPrefs || contextReminderPrefs;

  const handleToggleReminder = (sipId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (propOnToggleReminder) propOnToggleReminder(sipId);
    else if (contextToggleReminder) contextToggleReminder(sipId);
    setRecentToggledId(sipId);
    setTimeout(() => setRecentToggledId(null), 2200);
  };

  const bankMap = useMemo(() => {
    const map = new Map<string, BankAccount>();
    bankAccounts.forEach((b) => {
      if (b.id) map.set(b.id, b);
      if (b.bankId) map.set(b.bankId, b);
    });
    return map;
  }, [bankAccounts]);

  const calculateReminderDate = (nextDateStr?: string, deductionDay?: number) => {
    try {
      if (nextDateStr && !isNaN(Date.parse(nextDateStr))) {
        const d = new Date(nextDateStr);
        d.setDate(d.getDate() - 1);
        return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
      }
      const today = new Date();
      const targetDay = (deductionDay ?? 1) - 1;
      const d = new Date(today.getFullYear(), today.getMonth(), targetDay || 1);
      return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    } catch {
      return '1 day prior';
    }
  };

  const categorizedList = useMemo<CategorizedEvaluation[]>(() => {
    const result: CategorizedEvaluation[] = [];
    const activeSIPs = sips.filter((s) => s.sipStatus === 'active');

    activeSIPs.forEach((sip) => {
      const ev = evaluations.find((e) => e.sipId === sip.id);
      const bank = sip.bankAccountId
        ? bankMap.get(sip.bankAccountId) ||
          bankAccounts.find(
            (b) => b.id === sip.bankAccountId || (b.bankId && b.bankId === sip.bankAccountId)
          ) ||
          null
        : null;

      const bankName =
        ev?.bankDisplayName ||
        ev?.bankName ||
        bank?.institutionName ||
        bank?.displayName ||
        bank?.bankName ||
        sip.bankName ||
        'Unlinked Bank';

      const accountNumberMasked =
        ev?.bankAccountNumberMasked ||
        ev?.accountNumberMasked ||
        bank?.accountNumberMasked ||
        (bank?.last4 ? `•••• ${bank.last4}` : sip.accountNumberMasked || '');

      const availableBalance =
        typeof ev?.bankCurrentBalance === 'number'
          ? ev.bankCurrentBalance
          : typeof ev?.availableBalance === 'number'
          ? ev.availableBalance
          : Number(bank?.balance ?? 0);

      const requiredAmount = Number(ev?.requiredAmount ?? ev?.amount ?? sip.amount ?? 0);

      const isCritical =
        ev?.safetyStatus === 'CRITICAL_INSUFFICIENT' ||
        ev?.safetyStatus === 'NO_BANK_LINKED' ||
        ev?.status === 'INSUFFICIENT' ||
        ev?.status === 'NO_BANK_LINKED' ||
        (ev?.shortfall ?? 0) > 0 ||
        availableBalance < requiredAmount ||
        !bank;

      const isLowBuffer =
        !isCritical &&
        (ev?.safetyStatus === 'AT_RISK' ||
          (availableBalance >= requiredAmount && availableBalance < requiredAmount * 1.2));

      const tier: RiskUrgencyTier = isCritical ? 1 : isLowBuffer ? 2 : 3;
      const tierLabel = isCritical ? 'Shortfall' : isLowBuffer ? 'Low Buffer' : 'Funded';

      const shortfallAmount = isCritical
        ? ev?.shortfall && ev.shortfall > 0
          ? ev.shortfall
          : Math.max(0, requiredAmount - availableBalance)
        : 0;

      const bufferAmount = !isCritical ? Math.max(0, availableBalance - requiredAmount) : 0;
      const daysUntil =
        typeof ev?.daysUntilDeduction === 'number'
          ? ev.daysUntilDeduction
          : ev?.daysUntil ?? 999;

      const baseEval: SIPIndividualSafetyEvaluation = ev || {
        sipId: sip.id,
        sip,
        bankAccount: bank,
        bankName,
        accountDisplayName: bankName,
        accountNumberMasked,
        availableBalance,
        requiredAmount,
        shortfall: shortfallAmount,
        isInsufficient: isCritical,
        status: (isCritical ? 'INSUFFICIENT' : 'SUFFICIENT') as SIPSafetyStatus,
        safetyStatus: tier === 1 ? 'CRITICAL_INSUFFICIENT' : tier === 2 ? 'AT_RISK' : 'SAFE',
        nextDeductionDate: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(
          2,
          '0'
        )}-${String(sip.deductionDay).padStart(2, '0')}`,
        daysUntilDeduction: daysUntil,
        relativeDateLabel: `Day ${sip.deductionDay}`,
        isDueWithin7Days: daysUntil <= 7,
        isDueWithin30Days: daysUntil <= 30,
      };

      result.push({
        evaluation: baseEval,
        sip,
        tier,
        tierLabel,
        daysUntil,
        shortfallAmount,
        bufferAmount,
        bankName,
        accountNumberMasked,
        availableBalance,
        requiredAmount,
        bankAccountId: bank?.id || sip.bankAccountId,
        reminderDateFormatted: calculateReminderDate(ev?.nextDeductionDate, sip.deductionDay),
      });
    });

    return result.sort((a, b) => {
      if (a.tier !== b.tier) return a.tier - b.tier;
      return a.daysUntil - b.daysUntil;
    });
  }, [sips, evaluations, bankMap, bankAccounts]);

  const criticalCount = useMemo(() => categorizedList.filter((c) => c.tier === 1).length, [categorizedList]);
  const lowBufferCount = useMemo(() => categorizedList.filter((c) => c.tier === 2).length, [categorizedList]);
  const safeCount = useMemo(() => categorizedList.filter((c) => c.tier === 3).length, [categorizedList]);
  const totalRiskyCount = criticalCount + lowBufferCount;

  const displayedList = useMemo(() => {
    switch (filterTier) {
      case 'risks_only':
        return categorizedList.filter((c) => c.tier === 1 || c.tier === 2);
      case 'critical':
        return categorizedList.filter((c) => c.tier === 1);
      case 'low_buffer':
        return categorizedList.filter((c) => c.tier === 2);
      case 'safe':
        return categorizedList.filter((c) => c.tier === 3);
      default:
        return categorizedList;
    }
  }, [categorizedList, filterTier]);

  const getCountdownText = (daysUntil: number, relativeLabel?: string) => {
    if (daysUntil === 0) return 'Due today';
    if (daysUntil === 1) return 'Due tomorrow';
    if (daysUntil > 1 && daysUntil < 900) return `In ${daysUntil} days`;
    return relativeLabel || 'Upcoming';
  };

  if (categorizedList.length === 0) return null;

  // Serene all-funded state
  if (totalRiskyCount === 0) {
    return (
      <section
        id="upcoming-payment-risks-section-safe"
        className={cn('af-card rounded-2xl p-4 sm:p-5 border border-[var(--color-positive-border)]', className)}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-display font-medium text-[var(--color-text-primary)]">
                All upcoming SIP plans are funded
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                {safeCount} active plan{safeCount === 1 ? '' : 's'} covered by local bank balances
                (not bank-verified auto-debit mandates).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {onRefreshSafety && (
              <button
                type="button"
                id="btn-recheck-sip-risks-safe"
                onClick={onRefreshSafety}
                className="min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-check</span>
              </button>
            )}
            <button
              type="button"
              id="btn-toggle-all-safe-preview"
              onClick={() => setIsAllSafeExpanded((prev) => !prev)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{isAllSafeExpanded ? 'Hide' : 'View'}</span>
              {isAllSafeExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {isAllSafeExpanded && (
          <div className="mt-4 pt-4 border-t border-[var(--color-divider)] divide-y divide-[var(--color-divider)]">
            {categorizedList.map((item) => {
              const isReminderActive = Boolean(
                activeReminderPrefs[item.sip.id] || item.sip.reminderEnabled
              );
              return (
                <div
                  key={item.sip.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-[var(--color-text-primary)] truncate">
                      {item.sip.fundName}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5 tabular-nums">
                      {item.bankName} · {getCountdownText(item.daysUntil, item.evaluation.relativeDateLabel)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      id={`btn-toggle-reminder-safe-${item.sip.id}`}
                      onClick={(e) => handleToggleReminder(item.sip.id, e)}
                      aria-label={`Toggle reminder for ${item.sip.fundName}`}
                      className={cn(
                        'min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center cursor-pointer',
                        isReminderActive
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]'
                          : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-dim)]'
                      )}
                    >
                      {isReminderActive ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                    </button>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(item.requiredAmount)}
                      </div>
                      <div className="text-[10px] text-[var(--color-positive)]">
                        +{formatRupee(item.bufferAmount)} buffer
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    );
  }

  return (
    <section
      id="upcoming-payment-risks-section"
      className={cn(
        'af-card rounded-2xl p-4 sm:p-5 border space-y-4',
        criticalCount > 0
          ? 'border-[var(--color-negative-border)]'
          : 'border-[var(--color-warning-border)]',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'w-10 h-10 rounded-xl border flex items-center justify-center shrink-0',
              criticalCount > 0
                ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
            )}
          >
            {criticalCount > 0 ? <AlertCircle className="w-5 h-5" /> : <AlertTriangle className="w-5 h-5" />}
          </div>
          <div>
            <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
              Funding Readiness Queue
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
              Sorted by shortfall urgency against locally recorded bank balances.
            </p>
          </div>
        </div>

        {onRefreshSafety && (
          <button
            type="button"
            id="btn-recheck-upcoming-risks"
            onClick={onRefreshSafety}
            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer self-end sm:self-start"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Re-check</span>
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {[
          { key: 'all' as const, label: 'All', count: categorizedList.length },
          { key: 'risks_only' as const, label: 'Needs Action', count: totalRiskyCount },
          ...(criticalCount > 0 ? [{ key: 'critical' as const, label: 'Shortfall', count: criticalCount }] : []),
          ...(lowBufferCount > 0 ? [{ key: 'low_buffer' as const, label: 'Low Buffer', count: lowBufferCount }] : []),
          { key: 'safe' as const, label: 'Funded', count: safeCount },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            id={`filter-risks-${tab.key}`}
            onClick={() => setFilterTier(tab.key)}
            className={cn(
              'min-h-[38px] px-3 rounded-xl border text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0',
              filterTier === tab.key
                ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] font-semibold'
                : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            <span>{tab.label}</span>
            <span className="tabular-nums text-[11px] opacity-80">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Hairline Readiness Rows */}
      <div className="divide-y divide-[var(--color-divider)] border-t border-[var(--color-divider)]">
        {displayedList.map((item) => {
          const isCritical = item.tier === 1;
          const isLowBuffer = item.tier === 2;
          const isReminderActive = Boolean(
            activeReminderPrefs[item.sip.id] || item.sip.reminderEnabled
          );
          const isJustToggled = recentToggledId === item.sip.id;

          return (
            <div
              key={item.sip.id}
              id={`sip-risk-item-${item.sip.id}`}
              className="py-3.5 space-y-2.5"
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide',
                        isCritical
                          ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                          : isLowBuffer
                          ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]'
                          : 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                      )}
                    >
                      {item.tierLabel}
                    </span>
                    <h4 className="text-sm font-medium text-[var(--color-text-primary)] break-words">
                      {item.sip.fundName}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 shrink-0" />
                      {item.evaluation.nextDeductionFormatted || item.evaluation.nextDeductionDate} (
                      {getCountdownText(item.daysUntil, item.evaluation.relativeDateLabel)})
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Landmark className="w-3 h-3 shrink-0" />
                      {item.bankName} {item.accountNumberMasked}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4">
                  <div className="flex items-center gap-4 text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block uppercase">
                        Required
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(item.requiredAmount)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block uppercase">
                        Available
                      </span>
                      <span className="font-semibold text-[var(--color-text-secondary)]">
                        {formatRupee(item.availableBalance)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--color-text-dim)] block uppercase">
                        {isCritical ? 'Shortfall' : 'Buffer'}
                      </span>
                      <span
                        className={cn(
                          'font-semibold',
                          isCritical
                            ? 'text-[var(--color-negative)]'
                            : isLowBuffer
                            ? 'text-[var(--color-warning)]'
                            : 'text-[var(--color-positive)]'
                        )}
                      >
                        {isCritical
                          ? `−${formatRupee(item.shortfallAmount)}`
                          : `+${formatRupee(item.bufferAmount)}`}
                      </span>
                    </div>
                  </div>

                  {onTransferFunds && (isCritical || isLowBuffer) && (
                    <button
                      type="button"
                      id={`btn-transfer-risk-${item.sip.id}`}
                      onClick={() => onTransferFunds(item.bankAccountId)}
                      className={cn(
                        'min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0',
                        isCritical
                          ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                          : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                      )}
                    >
                      <span>{isCritical ? 'Top Up' : 'Add Buffer'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  id={`btn-notify-toggle-${item.sip.id}`}
                  onClick={(e) => handleToggleReminder(item.sip.id, e)}
                  className={cn(
                    'min-h-[36px] px-3 rounded-lg border inline-flex items-center gap-1.5 font-medium transition-colors cursor-pointer',
                    isReminderActive
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  )}
                >
                  {isReminderActive ? (
                    <BellRing className="w-3.5 h-3.5" />
                  ) : (
                    <Bell className="w-3.5 h-3.5" />
                  )}
                  <span>{isReminderActive ? 'Reminder on' : 'Remind 1d prior'}</span>
                </button>
                <span className="text-[var(--color-text-dim)] tabular-nums">
                  {isJustToggled
                    ? isReminderActive
                      ? 'Reminder saved'
                      : 'Reminder removed'
                    : `Target alert: ${item.reminderDateFormatted}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
