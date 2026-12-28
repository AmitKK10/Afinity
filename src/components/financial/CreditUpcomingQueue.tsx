/**
 * CreditUpcomingQueue.tsx — Premium V3 Upcoming Payment Center
 * Highlights overdue and due-soon credit card obligations cleanly without pulse/bounce slop.
 */

import React, { useMemo } from 'react';
import { CalendarClock, AlertTriangle, TrendingDown, ShieldCheck } from 'lucide-react';
import { CreditCard } from '../../types';
import { calculateCardBillingCycle } from '../../services/calculations';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface CreditUpcomingQueueProps {
  creditCards: CreditCard[];
  onPayBill: (card: CreditCard) => void;
  onSelectCard?: (card: CreditCard) => void;
}

export const CreditUpcomingQueue: React.FC<CreditUpcomingQueueProps> = ({
  creditCards,
  onPayBill,
  onSelectCard,
}) => {
  const queueItems = useMemo(() => {
    return creditCards
      .filter((c) => {
        if (c.status !== 'active') return false;
        const out = Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0);
        const hasDay = Boolean(c.statementDay || c.billingCycleDate);
        return out > 0 && hasDay;
      })
      .map((card) => {
        const cycle = calculateCardBillingCycle(card);
        const outstanding = Number(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0);
        return { card, cycle, outstanding };
      })
      .filter((item) => item.cycle.isOverdue || item.cycle.daysUntilDue <= 15)
      .sort((a, b) => a.cycle.daysUntilDue - b.cycle.daysUntilDue);
  }, [creditCards]);

  if (queueItems.length === 0) {
    return (
      <div
        id="credit-upcoming-queue"
        className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-5 flex items-center gap-3"
      >
        <div className="w-9 h-9 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)] shrink-0">
          <ShieldCheck className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[var(--color-text-primary)] font-heading">
            No urgent card bills in the next 15 days
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            All cards with configured statement days are either settled or due later in the cycle.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section id="credit-upcoming-queue" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarClock className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
            Upcoming Payment Center
          </h3>
        </div>
        <span className="text-[11px] font-medium text-[var(--color-text-muted)] tabular-nums shrink-0">
          {queueItems.length} {queueItems.length === 1 ? 'bill' : 'bills'} due soon
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {queueItems.map(({ card, cycle, outstanding }) => {
          const isOverdue = cycle.isOverdue;
          const isUrgent = !isOverdue && cycle.daysUntilDue <= 3;
          const toneColor = isOverdue
            ? 'var(--color-negative)'
            : isUrgent
            ? 'var(--color-warning)'
            : 'var(--color-text-secondary)';
          const toneBg = isOverdue
            ? 'var(--color-negative-soft)'
            : isUrgent
            ? 'var(--color-warning-soft)'
            : 'var(--color-bg-subtle)';
          const toneBorder = isOverdue
            ? 'var(--color-negative-border)'
            : isUrgent
            ? 'var(--color-warning-border)'
            : 'var(--color-border-default)';

          const lastFour = card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••';
          const minDue = Number(card.minAmountDue !== undefined ? card.minAmountDue : card.minimumDue || 0);

          return (
            <div
              key={card.id}
              className="rounded-2xl p-4 border bg-[var(--color-bg-card)] flex flex-col justify-between gap-3 transition-colors"
              style={{ borderColor: isOverdue || isUrgent ? toneBorder : 'var(--color-border-default)' }}
            >
              <div className="flex items-start justify-between gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectCard?.(card)}
                  className="text-left min-w-0 flex-1 cursor-pointer space-y-0.5"
                >
                  <div className="flex items-center gap-1.5">
                    {isOverdue && (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: toneColor }} />
                    )}
                    <span className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                      {card.displayName || card.cardName}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                    {card.issuer || card.bankName} · •••• {lastFour}
                  </div>
                </button>

                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap tabular-nums"
                  style={{ backgroundColor: toneBg, borderColor: toneBorder, color: toneColor }}
                >
                  {isOverdue
                    ? `${Math.abs(cycle.daysUntilDue)}d overdue`
                    : cycle.daysUntilDue === 0
                    ? 'Due today'
                    : `In ${cycle.daysUntilDue}d`}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3 pt-2 border-t border-[var(--color-border-subtle)]">
                <div>
                  <span className="text-[10px] text-[var(--color-text-dim)] block">
                    {cycle.currentDueDate ? `Due ${formatFinancialDate(cycle.currentDueDate)}` : 'Upcoming Due'}
                  </span>
                  <MoneyDisplay amount={outstanding} size="lg" className="text-[var(--color-text-primary)]" />
                  {minDue > 0 && (
                    <span className="text-[11px] text-[var(--color-text-dim)] block tabular-nums">
                      Min due {formatRupee(minDue)}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onPayBill(card)}
                  className="af-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer font-heading shrink-0 whitespace-nowrap"
                >
                  <TrendingDown className="w-3.5 h-3.5" />
                  <span>Pay Bill</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
