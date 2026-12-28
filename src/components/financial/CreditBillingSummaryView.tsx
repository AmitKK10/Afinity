/**
 * CreditBillingSummaryView.tsx — Premium V3 Billing Cycle & Deadlines Summary
 * Organizes active cards by authoritative statement/due cycle without fabricating dates
 * or auto-marking bills paid. Masks all amounts via formatRupee / MoneyDisplay.
 */

import React, { useMemo } from 'react';
import {
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  CreditCard as CreditCardIcon,
  Info,
} from 'lucide-react';
import { CreditCard } from '../../types';
import { calculateCardBillingCycle, CardBillingCycleInfo } from '../../services/calculations';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface CreditBillingSummaryViewProps {
  creditCards: CreditCard[];
  onPayBill: (card: CreditCard) => void;
  onSelectCard?: (card: CreditCard) => void;
}

interface CardCycleItem {
  card: CreditCard;
  cycle: CardBillingCycleInfo;
  outstanding: number;
  hasBillingDay: boolean;
}

export const CreditBillingSummaryView: React.FC<CreditBillingSummaryViewProps> = ({
  creditCards,
  onPayBill,
  onSelectCard,
}) => {
  const activeCards = useMemo(
    () => creditCards.filter((c) => c.status === 'active'),
    [creditCards]
  );

  const items: CardCycleItem[] = useMemo(() => {
    return activeCards.map((card) => {
      const hasBillingDay = Boolean(card.statementDay || card.billingCycleDate);
      const outstanding = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
      return {
        card,
        cycle: calculateCardBillingCycle(card),
        outstanding,
        hasBillingDay,
      };
    });
  }, [activeCards]);

  const overdue = items.filter((i) => i.hasBillingDay && i.outstanding > 0 && i.cycle.isOverdue);
  const dueSoon = items.filter(
    (i) => i.hasBillingDay && i.outstanding > 0 && !i.cycle.isOverdue && i.cycle.daysUntilDue <= 7
  );
  const upcoming = items
    .filter((i) => i.hasBillingDay && i.outstanding > 0 && !i.cycle.isOverdue && i.cycle.daysUntilDue > 7)
    .sort((a, b) => a.cycle.daysUntilDue - b.cycle.daysUntilDue);
  const missingBilling = items.filter((i) => !i.hasBillingDay && i.outstanding > 0);
  const settled = items.filter((i) => i.outstanding <= 0);

  const renderGroup = (
    title: string,
    subtitle: string,
    list: CardCycleItem[],
    tone: 'negative' | 'warning' | 'neutral' | 'positive'
  ) => {
    if (list.length === 0) return null;

    const colors = {
      negative: { text: 'var(--color-negative)', bg: 'var(--color-negative-soft)', border: 'var(--color-negative-border)' },
      warning: { text: 'var(--color-warning)', bg: 'var(--color-warning-soft)', border: 'var(--color-warning-border)' },
      neutral: { text: 'var(--color-text-secondary)', bg: 'var(--color-bg-subtle)', border: 'var(--color-border-subtle)' },
      positive: { text: 'var(--color-positive)', bg: 'var(--color-positive-soft)', border: 'var(--color-positive-border)' },
    }[tone];

    return (
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em]" style={{ color: colors.text }}>
              {title} ({list.length})
            </h4>
            <p className="text-[11px] text-[var(--color-text-dim)]">{subtitle}</p>
          </div>
          <span className="text-xs font-semibold font-heading tabular-nums text-[var(--color-text-primary)] shrink-0">
            {formatRupee(list.reduce((sum, i) => sum + Math.max(0, i.outstanding), 0))}
          </span>
        </div>

        <div className="space-y-2">
          {list.map(({ card, cycle, outstanding, hasBillingDay }) => {
            const minDue = Number(card.minAmountDue !== undefined ? card.minAmountDue : card.minimumDue || 0);
            const isRefund = outstanding < 0;
            const lastFour = card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••';

            return (
              <div
                key={card.id}
                className="rounded-2xl bg-[var(--color-bg-card)] border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                style={{ borderColor: tone === 'negative' ? colors.border : 'var(--color-border-default)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectCard?.(card)}
                  className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div
                    className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: colors.bg, borderColor: colors.border, color: colors.text }}
                  >
                    {tone === 'negative' ? (
                      <AlertTriangle className="w-4 h-4" />
                    ) : tone === 'positive' ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : !hasBillingDay ? (
                      <Info className="w-4 h-4" />
                    ) : (
                      <CalendarClock className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                      {card.displayName || card.cardName}
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                      {card.issuer || card.bankName} · •••• {lastFour}
                      {hasBillingDay ? ` · Statement day ${card.statementDay || card.billingCycleDate}` : ' · No statement day configured'}
                    </div>
                    {hasBillingDay ? (
                      <div className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                        {outstanding <= 0
                          ? cycle.nextStatementDate
                            ? `Next statement ${formatFinancialDate(cycle.nextStatementDate)}`
                            : 'No pending payment'
                          : cycle.currentDueDate
                          ? `Due ${formatFinancialDate(cycle.currentDueDate)} · ${
                              cycle.isOverdue
                                ? `${Math.abs(cycle.daysUntilDue)}d overdue`
                                : cycle.daysUntilDue === 0
                                ? 'Due today'
                                : `${cycle.daysUntilDue}d remaining`
                            }`
                          : 'Due date not configured'}
                      </div>
                    ) : (
                      <div className="text-[11px] text-[var(--color-text-dim)]">
                        Add statement day in Edit Card to calculate billing dates.
                      </div>
                    )}
                  </div>
                </button>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--color-border-subtle)]">
                  <div className="text-left sm:text-right">
                    <div className="font-heading font-semibold tabular-nums">
                      {isRefund ? (
                        <span className="text-sm text-[var(--color-positive)]">{formatRupee(Math.abs(outstanding))} Cr</span>
                      ) : (
                        <MoneyDisplay amount={outstanding} size="md" className="text-[var(--color-text-primary)]" />
                      )}
                    </div>
                    {minDue > 0 && outstanding > 0 && (
                      <div className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                        MAD {formatRupee(minDue)}
                      </div>
                    )}
                  </div>

                  {outstanding > 0 && (
                    <button
                      type="button"
                      onClick={() => onPayBill(card)}
                      className="af-btn-primary px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap font-heading"
                    >
                      Pay Bill
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (activeCards.length === 0) {
    return (
      <div className="p-7 rounded-2xl bg-[var(--color-bg-card)] border border-dashed border-[var(--color-border-default)] text-center space-y-2">
        <CreditCardIcon className="w-8 h-8 text-[var(--color-text-dim)] mx-auto" />
        <p className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
          No billing cycles to track
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Add an active credit card with a statement day to view billing deadlines and grace windows.
        </p>
      </div>
    );
  }

  return (
    <section id="credit-billing-summary" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2 pb-2 border-b border-[var(--color-border-subtle)]">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading">
            Billing Cycle Intelligence
          </h3>
          <p className="text-xs text-[var(--color-text-muted)]">
            Computed from each card&apos;s configured statement day and grace window. Bills are never marked paid automatically.
          </p>
        </div>
        <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
          Handles month-end, Feb & leap years
        </span>
      </div>

      {renderGroup('Overdue Payments', 'Past configured due date with positive outstanding balance', overdue, 'negative')}
      {renderGroup('Due Within 7 Days', 'Immediate upcoming billing deadlines', dueSoon, 'warning')}
      {renderGroup('Later This Cycle', 'Scheduled beyond 7 days', upcoming, 'neutral')}
      {renderGroup('Billing Date Missing', 'Cards with dues but no configured statement day', missingBilling, 'warning')}
      {renderGroup('Settled / Credit Balance', 'Zero due or merchant refund credit balance', settled, 'positive')}
    </section>
  );
};
