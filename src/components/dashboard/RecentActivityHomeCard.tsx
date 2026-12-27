import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  CreditCard as CreditCardIcon,
  Coins,
  ArrowRight,
  Users,
  RotateCcw,
  Gift,
  Target,
  ShieldCheck,
} from 'lucide-react';
import { CashflowTransaction } from '../../types';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface RecentActivityHomeCardProps {
  cashflowTransactions: CashflowTransaction[];
  onInspectTransaction: (transaction: CashflowTransaction) => void;
  className?: string;
}

export const RecentActivityHomeCard: React.FC<RecentActivityHomeCardProps> = ({
  cashflowTransactions,
  onInspectTransaction,
  className,
}) => {
  const navigate = useNavigate();

  const recentList = useMemo(() => {
    return [...(cashflowTransactions || [])]
      .sort((a, b) => {
        const dateComp = b.date.localeCompare(a.date);
        if (dateComp !== 0) return dateComp;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      })
      .slice(0, 6);
  }, [cashflowTransactions]);

  const renderTxIcon = (type: string) => {
    switch (type) {
      case 'INCOME':
        return <ArrowDownLeft className="w-4 h-4" />;
      case 'TRANSFER':
        return <ArrowLeftRight className="w-4 h-4" />;
      case 'CARD_PAYMENT':
        return <CreditCardIcon className="w-4 h-4" />;
      case 'INVESTMENT':
        return <Coins className="w-4 h-4" />;
      case 'EXPENSE':
      default:
        return <ArrowUpRight className="w-4 h-4" />;
    }
  };

  const getAmountTone = (type: string) => {
    switch (type) {
      case 'INCOME':
        return 'var(--color-positive)';
      case 'EXPENSE':
        return 'var(--color-negative)';
      default:
        return 'var(--color-text-primary)';
    }
  };

  return (
    <section
      id="recent-activity-home-card"
      data-ui-v2=""
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-sm space-y-4',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Recent Entries
          </span>
          <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Financial Activity
          </h3>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer mt-1"
        >
          <span>Full Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {recentList.length === 0 ? (
        <div className="py-8 px-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-subtle)] text-center space-y-1">
          <p className="text-xs font-medium text-[var(--color-text-primary)]">
            No financial transactions recorded yet.
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Use Quick Actions above to log your first income, expense, or transfer.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-divider)]">
          {recentList.map((tx) => {
            const isIncome = tx.type === 'INCOME';
            const isTransfer = tx.type === 'TRANSFER';
            const isCardPayment = tx.type === 'CARD_PAYMENT';
            const isInvestment = tx.type === 'INVESTMENT';

            return (
              <div
                key={tx.id}
                onClick={() => onInspectTransaction(tx)}
                className="py-3.5 px-2 -mx-2 rounded-xl hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 group"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0',
                      isIncome
                        ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                        : tx.type === 'EXPENSE'
                        ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-negative)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-accent-primary)]'
                    )}
                  >
                    {renderTxIcon(tx.type)}
                  </div>

                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[13px] font-semibold text-[var(--color-text-primary)] truncate max-w-[220px] group-hover:text-[var(--color-accent-primary)] transition-colors">
                        {tx.merchant || tx.description || 'Financial Record'}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider font-medium text-[var(--color-text-dim)]">
                        {isInvestment
                          ? 'Investment'
                          : isCardPayment
                          ? 'Card Payment'
                          : tx.type.toLowerCase()}
                      </span>
                      {tx.categoryName && (
                        <span className="text-[11px] text-[var(--color-text-muted)]">
                          · {tx.categoryName}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5 flex-wrap">
                      <span className="af-tabular-num">{formatFinancialDate(tx.date)}</span>
                      <span>·</span>
                      <span className="truncate max-w-[140px]">
                        {tx.paymentSourceName || 'Account'}
                      </span>
                      {tx.destinationName && (
                        <>
                          <span className="text-[var(--color-accent-primary)]">→</span>
                          <span className="truncate max-w-[140px]">{tx.destinationName}</span>
                        </>
                      )}

                      {tx.isSplit && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--color-warning)]">
                          <Users className="w-2.5 h-2.5" />
                          Split
                        </span>
                      )}
                      {tx.refundDetails && tx.refundDetails.totalRefunded > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--color-positive)]">
                          <RotateCcw className="w-2.5 h-2.5" />
                          Refunded
                        </span>
                      )}
                      {tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--color-positive)]">
                          <Gift className="w-2.5 h-2.5" />
                          Cashback
                        </span>
                      )}
                      {tx.goalContributionDetails && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--color-accent-primary)]">
                          <Target className="w-2.5 h-2.5" />
                          {tx.goalContributionDetails.goalName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <div
                      className="font-heading text-sm sm:text-base font-semibold af-tabular-num"
                      style={{ color: getAmountTone(tx.type) }}
                    >
                      {isIncome
                        ? `+${formatRupee(tx.amount)}`
                        : isTransfer
                        ? formatRupee(tx.amount)
                        : isCardPayment || isInvestment
                        ? formatRupee(tx.amount)
                        : `−${formatRupee(tx.amount)}`}
                    </div>
                    {tx.isSplit && tx.totalAmount && (
                      <span className="text-[10px] text-[var(--color-text-dim)] block af-tabular-num">
                        {formatRupee(tx.totalAmount)} bill
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectTransaction(tx);
                    }}
                    className="p-1.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer"
                    title="Inspect audit trail"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
