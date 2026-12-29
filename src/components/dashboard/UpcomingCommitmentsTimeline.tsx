import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CreditCard,
  Coins,
  Building2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Clock,
  BookOpen,
} from 'lucide-react';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import {
  diffLocalDays,
  parseLocalDateKey,
  toLocalDateKey,
} from '../../utils/financialHorizon';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateCardBillingCycle } from '../../services/calculations';
import { cn } from '../../utils/cn';

export interface TimelineCommitmentItem {
  id: string;
  sourceId: string;
  type: 'SIP' | 'CREDIT_CARD' | 'RECURRING' | 'DUE';
  title: string;
  subtitle?: string;
  amount: number;
  dateObj: Date;
  dateFormatted: string;
  daysUntil: number;
  relativeText: string;
  isOverdue: boolean;
  linkedBankId?: string;
  linkedBankName: string;
  bankBalance: number;
  isCovered: boolean;
  shortfall: number;
  safetyStatus: 'SUFFICIENT' | 'INSUFFICIENT' | 'NO_BANK' | 'MANUAL_PAY';
  safetyLabel: string;
  autoPay: boolean;
  route: string;
}

interface UpcomingCommitmentsTimelineProps {
  className?: string;
}

export const UpcomingCommitmentsTimeline: React.FC<UpcomingCommitmentsTimelineProps> = ({
  className,
}) => {
  const navigate = useNavigate();
  const { bankAccounts, sips, creditCards, recurringCommitments, khatabookEntries } =
    useFinancialData();
  const [typeFilter, setTypeFilter] = useState<'all' | 'sip' | 'credit' | 'recurring' | 'due'>(
    'all'
  );

  const timelineItems = useMemo<TimelineCommitmentItem[]>(() => {
    const items: TimelineCommitmentItem[] = [];
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();
    const currentDay = now.getDate();

    const bankMap = new Map<string, any>();
    (bankAccounts || []).forEach((b) => {
      if (b.id) bankMap.set(b.id, b);
      if (b.bankId) bankMap.set(b.bankId, b);
    });

    const todayKey = toLocalDateKey(now);
    const activeBanks = (bankAccounts || []).filter((b) => !b.status || b.status.toLowerCase() === 'active');

    const activeSips = (sips || []).filter(
      (s) => s.sipStatus === 'active' && s.status !== 'archived'
    );
    activeSips.forEach((sip) => {
      const deductionDay = Number(sip.deductionDay || 1);
      let targetDate: Date;

      if (deductionDay >= currentDay) {
        const maxDaysThisMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        targetDate = new Date(
          currentYear,
          currentMonth,
          Math.min(deductionDay, maxDaysThisMonth),
          10,
          0,
          0
        );
      } else {
        const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
        const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
        const maxDaysNextMonth = new Date(nextMonthYear, nextMonth + 1, 0).getDate();
        targetDate = new Date(
          nextMonthYear,
          nextMonth,
          Math.min(deductionDay, maxDaysNextMonth),
          10,
          0,
          0
        );
      }

      const targetKey = toLocalDateKey(targetDate);
      const daysUntil = diffLocalDays(targetKey, todayKey);

      if (daysUntil >= 0 && daysUntil <= 30) {
        let bank = sip.bankAccountId ? bankMap.get(sip.bankAccountId) : null;
        if (!bank && sip.bankName) {
          bank = activeBanks.find(
            (b) =>
              (b.institutionName &&
                b.institutionName.toLowerCase() === sip.bankName?.toLowerCase()) ||
              (b.displayName && b.displayName.toLowerCase() === sip.bankName?.toLowerCase()) ||
              (b.name && b.name.toLowerCase() === sip.bankName?.toLowerCase())
          );
        }

        const bankName = bank?.displayName || bank?.name || sip.bankName || 'No Bank Linked';
        const bankBalance = Number(bank?.balance ?? 0);
        const amount = Number(sip.amount || 0);

        let safetyStatus: TimelineCommitmentItem['safetyStatus'] = 'SUFFICIENT';
        let safetyLabel = 'Sufficient Balance';
        let isCovered = true;
        let shortfall = 0;

        if (!bank) {
          safetyStatus = 'NO_BANK';
          safetyLabel = 'No Bank Linked';
          isCovered = false;
          shortfall = amount;
        } else if (bankBalance < amount) {
          safetyStatus = 'INSUFFICIENT';
          shortfall = amount - bankBalance;
          safetyLabel = `Shortfall ${formatRupee(shortfall)}`;
          isCovered = false;
        }

        let relativeText = `In ${daysUntil} days`;
        if (daysUntil === 0) relativeText = 'Due Today';
        else if (daysUntil === 1) relativeText = 'Tomorrow';

        items.push({
          id: `timeline-sip-${sip.id}`,
          sourceId: sip.id,
          type: 'SIP',
          title: sip.fundName || 'Mutual Fund SIP',
          subtitle: sip.category || sip.platform || 'SIP Deduction',
          amount,
          dateObj: targetDate,
          dateFormatted: formatFinancialDate(targetDate.toISOString()),
          daysUntil,
          relativeText,
          isOverdue: false,
          linkedBankId: bank?.id,
          linkedBankName: bankName,
          bankBalance,
          isCovered,
          shortfall,
          safetyStatus,
          safetyLabel,
          autoPay: true,
          route: `/investments?tab=sips&sip=${sip.id}`,
        });
      }
    });

    const activeCards = (creditCards || []).filter(
      (c) => c.status !== 'archived' && c.status !== 'closed'
    );
    activeCards.forEach((card) => {
      const outstanding = Number(
        card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0
      );

      if (outstanding > 0) {
        const billing = calculateCardBillingCycle(card, now);
        const daysUntilDue = billing.daysUntilDue;

        if (daysUntilDue >= -7 && daysUntilDue <= 30) {
          const dueDateKey = (billing.currentDueDate || card.dueDate || '').slice(0, 10);
          const dueDateObj = (dueDateKey ? parseLocalDateKey(dueDateKey) : null) || new Date();

          let bank = card.paymentBankAccountId ? bankMap.get(card.paymentBankAccountId) : null;
          if (!bank && card.paymentBankName) {
            bank = activeBanks.find(
              (b) =>
                (b.institutionName &&
                  b.institutionName.toLowerCase() === card.paymentBankName?.toLowerCase()) ||
                (b.displayName &&
                  b.displayName.toLowerCase() === card.paymentBankName?.toLowerCase()) ||
                (b.name && b.name.toLowerCase() === card.paymentBankName?.toLowerCase())
            );
          }

          const isAutoPay = Boolean(card.autoPay || card.isAutoPayEnabled);
          const bankName =
            bank?.displayName ||
            bank?.name ||
            card.paymentBankName ||
            (isAutoPay ? 'No Bank Linked' : 'Manual Payment');
          const bankBalance = Number(bank?.balance ?? 0);

          let safetyStatus: TimelineCommitmentItem['safetyStatus'] = 'SUFFICIENT';
          let safetyLabel = 'Sufficient Balance';
          let isCovered = true;
          let shortfall = 0;

          if (isAutoPay) {
            if (!bank) {
              safetyStatus = 'NO_BANK';
              safetyLabel = 'No Bank Linked';
              isCovered = false;
              shortfall = outstanding;
            } else if (bankBalance < outstanding) {
              safetyStatus = 'INSUFFICIENT';
              shortfall = outstanding - bankBalance;
              safetyLabel = `Shortfall ${formatRupee(shortfall)}`;
              isCovered = false;
            }
          } else {
            safetyStatus = 'MANUAL_PAY';
            safetyLabel = 'Manual Payment';
            isCovered = bankBalance >= outstanding;
            shortfall = isCovered ? 0 : outstanding - bankBalance;
          }

          let relativeText = `In ${daysUntilDue} days`;
          if (billing.isOverdue) relativeText = 'Overdue';
          else if (daysUntilDue === 0) relativeText = 'Due Today';
          else if (daysUntilDue === 1) relativeText = 'Tomorrow';

          items.push({
            id: `timeline-cc-${card.id}`,
            sourceId: card.id,
            type: 'CREDIT_CARD',
            title: card.displayName || card.cardName || 'Credit Card',
            subtitle: `${card.issuer || 'Card'} •••• ${card.lastFourDigits || card.last4 || '••••'}`,
            amount: outstanding,
            dateObj: dueDateObj,
            dateFormatted: billing.currentDueDate
              ? formatFinancialDate(billing.currentDueDate)
              : card.dueDate || 'Due Date',
            daysUntil: daysUntilDue,
            relativeText,
            isOverdue: billing.isOverdue,
            linkedBankId: bank?.id,
            linkedBankName: bankName,
            bankBalance,
            isCovered,
            shortfall,
            safetyStatus,
            safetyLabel,
            autoPay: isAutoPay,
            route: `/credit?card=${card.id}`,
          });
        }
      }
    });

    const activeRecurring = (recurringCommitments || []).filter(
      (r) => r.status === 'ACTIVE' && r.type !== 'INCOME'
    );
    activeRecurring.forEach((rc) => {
      const day = Number(rc.dayOfMonth || 1);
      let targetDate: Date;
      if (day >= currentDay) {
        const maxDaysThisMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
        targetDate = new Date(currentYear, currentMonth, Math.min(day, maxDaysThisMonth), 10, 0, 0);
      } else {
        const nextMonthYear = currentMonth === 11 ? currentYear + 1 : currentYear;
        const nextMonth = currentMonth === 11 ? 0 : currentMonth + 1;
        const maxDaysNextMonth = new Date(nextMonthYear, nextMonth + 1, 0).getDate();
        targetDate = new Date(nextMonthYear, nextMonth, Math.min(day, maxDaysNextMonth), 10, 0, 0);
      }
      const targetKey = toLocalDateKey(targetDate);
      const daysUntil = diffLocalDays(targetKey, todayKey);
      if (daysUntil >= 0 && daysUntil <= 30) {
        const bank = rc.sourceId ? bankMap.get(rc.sourceId) : null;
        const bankName = bank?.displayName || bank?.name || rc.sourceName || 'Bank Account';
        const bankBalance = Number(bank?.balance ?? 0);
        const amount = Number(rc.amount || 0);
        const isCovered = !bank || bankBalance >= amount;
        items.push({
          id: `timeline-rc-${rc.id}`,
          sourceId: rc.id,
          type: 'RECURRING',
          title: rc.name,
          subtitle: `${rc.categoryName || 'Recurring'} • ${rc.frequency}`,
          amount,
          dateObj: targetDate,
          dateFormatted: formatFinancialDate(targetDate.toISOString()),
          daysUntil,
          relativeText:
            daysUntil === 0 ? 'Due Today' : daysUntil === 1 ? 'Tomorrow' : `In ${daysUntil} days`,
          isOverdue: false,
          linkedBankId: bank?.id,
          linkedBankName: bankName,
          bankBalance,
          isCovered,
          shortfall: isCovered ? 0 : amount - bankBalance,
          safetyStatus: isCovered ? 'SUFFICIENT' : 'INSUFFICIENT',
          safetyLabel: isCovered
            ? 'Sufficient Balance'
            : `Shortfall ${formatRupee(amount - bankBalance)}`,
          autoPay: false,
          route: '/cashflow/upcoming',
        });
      }
    });

    const activeDues = (khatabookEntries || []).filter(
      (k) => k.status === 'active' && !k.isSettled && k.dueDate
    );
    activeDues.forEach((due) => {
      const dueDateObj = parseLocalDateKey(due.dueDate!);
      if (!dueDateObj) return;
      const daysUntil = diffLocalDays(toLocalDateKey(dueDateObj), todayKey);
      if (daysUntil >= -7 && daysUntil <= 30) {
        const isPayable = due.type === 'payable';
        const amount = Number(due.amount || 0);
        items.push({
          id: `timeline-due-${due.id}`,
          sourceId: due.id,
          type: 'DUE',
          title: `${isPayable ? 'Pay to' : 'Collect from'} ${due.personName}`,
          subtitle: isPayable ? 'Payable Due' : 'Receivable Due',
          amount,
          dateObj: dueDateObj,
          dateFormatted: formatFinancialDate(due.dueDate!),
          daysUntil,
          relativeText:
            daysUntil < 0
              ? 'Overdue'
              : daysUntil === 0
              ? 'Due Today'
              : daysUntil === 1
              ? 'Tomorrow'
              : `In ${daysUntil} days`,
          isOverdue: daysUntil < 0,
          linkedBankName: isPayable ? 'Settlement Obligation' : 'Receivable Inflow',
          bankBalance: 0,
          isCovered: true,
          shortfall: 0,
          safetyStatus: 'SUFFICIENT',
          safetyLabel: isPayable ? 'Payment Due' : 'To Collect',
          autoPay: false,
          route: '/accounts',
        });
      }
    });

    return items.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
  }, [bankAccounts, sips, creditCards, recurringCommitments, khatabookEntries]);

  const displayedItems = useMemo(() => {
    if (typeFilter === 'sip') return timelineItems.filter((i) => i.type === 'SIP');
    if (typeFilter === 'credit') return timelineItems.filter((i) => i.type === 'CREDIT_CARD');
    if (typeFilter === 'recurring') return timelineItems.filter((i) => i.type === 'RECURRING');
    if (typeFilter === 'due') return timelineItems.filter((i) => i.type === 'DUE');
    return timelineItems;
  }, [timelineItems, typeFilter]);

  const totalCommitments = useMemo(
    () =>
      timelineItems
        .filter((i) => i.safetyLabel !== 'To Collect')
        .reduce((sum, i) => sum + i.amount, 0),
    [timelineItems]
  );
  const totalCoveredCount = useMemo(
    () => timelineItems.filter((i) => i.isCovered).length,
    [timelineItems]
  );

  const filterTabs = [
    { key: 'all' as const, label: `All (${timelineItems.length})` },
    { key: 'sip' as const, label: `SIPs (${timelineItems.filter((i) => i.type === 'SIP').length})` },
    {
      key: 'credit' as const,
      label: `Cards (${timelineItems.filter((i) => i.type === 'CREDIT_CARD').length})`,
    },
    {
      key: 'recurring' as const,
      label: `Bills (${timelineItems.filter((i) => i.type === 'RECURRING').length})`,
    },
    { key: 'due' as const, label: `Dues (${timelineItems.filter((i) => i.type === 'DUE').length})` },
  ];

  return (
    <section
      id="upcoming-30-days-timeline-section"
      data-ui-v2=""
      className={cn(
        'p-5 sm:p-6 rounded-3xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-sm space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Payment Schedule
          </span>
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
              Upcoming 30 Days
            </h3>
            <span className="text-xs font-medium text-[var(--color-text-muted)] af-tabular-num">
              {timelineItems.length} scheduled
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto max-w-full">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setTypeFilter(tab.key)}
              className={cn(
                'px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer',
                typeFilter === tab.key
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-1 text-xs">
        <div className="flex items-center gap-2 text-[var(--color-text-secondary)]">
          <Clock className="w-4 h-4 text-[var(--color-accent-primary)]" />
          <span>Next 30 Days Outflow</span>
          <span className="font-heading font-semibold text-[var(--color-text-primary)] text-base af-tabular-num">
            {formatRupee(totalCommitments)}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
            {totalCoveredCount} of {timelineItems.length} covered
          </span>
          <div className="w-20 h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                backgroundColor: 'var(--color-positive)',
                width: `${
                  timelineItems.length > 0 ? (totalCoveredCount / timelineItems.length) * 100 : 100
                }%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Timeline List */}
      {displayedItems.length === 0 ? (
        <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] space-y-1">
          <Calendar className="w-6 h-6 text-[var(--color-text-dim)] mx-auto mb-2" />
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            No upcoming commitments in the next 30 days
          </p>
          <p className="text-xs text-[var(--color-text-muted)]">
            {typeFilter !== 'all'
              ? 'Switch filters above to inspect other scheduled obligations.'
              : 'All active SIPs, card statements, bills, and dues are clear.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
          {displayedItems.map((item) => {
            const isCovered = item.isCovered;
            return (
              <div
                key={item.id}
                onClick={() => navigate(item.route)}
                className="py-3.5 px-2 -mx-2 rounded-xl hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {/* Editorial Date Column */}
                  <div className="w-12 text-center shrink-0">
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)] block">
                      {item.dateFormatted.split(' ')[1] || 'DUE'}
                    </span>
                    <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] leading-tight block af-tabular-num">
                      {item.dateFormatted.split(' ')[0] || ''}
                    </span>
                    <span
                      className="text-[10px] font-medium block mt-0.5 whitespace-nowrap"
                      style={{
                        color: item.isOverdue
                          ? 'var(--color-negative)'
                          : item.daysUntil <= 2
                          ? 'var(--color-warning)'
                          : 'var(--color-text-dim)',
                      }}
                    >
                      {item.relativeText}
                    </span>
                  </div>

                  <div className="h-10 w-px bg-[var(--color-divider)] shrink-0" />

                  {/* Icon & Details */}
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
                        item.isOverdue || !isCovered
                          ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                          : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-accent-primary)]'
                      )}
                    >
                      {item.type === 'SIP' ? (
                        <Coins className="w-4 h-4" />
                      ) : item.type === 'CREDIT_CARD' ? (
                        <CreditCard className="w-4 h-4" />
                      ) : item.type === 'RECURRING' ? (
                        <Calendar className="w-4 h-4" />
                      ) : (
                        <BookOpen className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[13px] font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-primary)] transition-colors truncate">
                          {item.title}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] font-medium shrink-0">
                          {item.type === 'SIP'
                            ? 'SIP'
                            : item.type === 'CREDIT_CARD'
                            ? 'Card'
                            : item.type === 'RECURRING'
                            ? 'Bill'
                            : 'Due'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)] mt-0.5 truncate">
                        <Building2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.linkedBankName}</span>
                        {item.bankBalance > 0 && (
                          <>
                            <span>·</span>
                            <span className="af-tabular-num shrink-0">
                              Bal {formatRupee(item.bankBalance)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Amount & Safety */}
                <div className="flex items-center justify-between sm:justify-end gap-3 pl-16 sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <div className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] af-tabular-num">
                      {formatRupee(item.amount)}
                    </div>
                    <div
                      className="flex items-center sm:justify-end gap-1 mt-0.5 text-[11px] font-medium"
                      style={{ color: isCovered ? 'var(--color-positive)' : 'var(--color-negative)' }}
                    >
                      {isCovered ? (
                        <CheckCircle2 className="w-3 h-3 shrink-0" />
                      ) : (
                        <AlertCircle className="w-3 h-3 shrink-0" />
                      )}
                      <span>{item.safetyLabel}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] group-hover:translate-x-0.5 transition-all shrink-0" />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
