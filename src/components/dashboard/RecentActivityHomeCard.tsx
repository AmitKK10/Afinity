import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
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

  // Latest 6 transactions sorted by date descending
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
        return <ArrowDownLeft className="w-4 h-4 stroke-[2.5]" />;
      case 'TRANSFER':
        return <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />;
      case 'CARD_PAYMENT':
        return <CreditCardIcon className="w-4 h-4 stroke-[2.5]" />;
      case 'INVESTMENT':
        return <Coins className="w-4 h-4 stroke-[2.5]" />;
      case 'EXPENSE':
      default:
        return <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />;
    }
  };

  const getTxTypeBadgeClass = (type: string) => {
    switch (type) {
      case 'INCOME':
        return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'TRANSFER':
        return 'text-cyan-300 bg-cyan-500/10 border-cyan-500/20';
      case 'CARD_PAYMENT':
        return 'text-purple-300 bg-purple-500/10 border-purple-500/20';
      case 'INVESTMENT':
        return 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20';
      case 'EXPENSE':
      default:
        return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    }
  };

  return (
    <div
      id="recent-activity-home-card"
      className={cn(
        'rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#0c1322] via-[#091120] to-[#070c18] border border-cyan-500/30 shadow-xl space-y-4',
        className
      )}
    >
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-2xl bg-cyan-500/20 border border-cyan-500/30 flex items-center justify-center text-cyan-400 flex-shrink-0">
            <Clock className="w-4 h-4 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider font-heading">
                Recent Financial Activity
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
                Authoritative SSOT
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Latest actual inflows, outlays, capital deployments, and account transfers
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/cashflow')}
          className="text-xs font-bold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 transition-colors self-start sm:self-auto cursor-pointer font-heading"
        >
          <span>View Full Ledger</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Transaction Feed */}
      {recentList.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-900/40 border border-dashed border-slate-800 text-center space-y-1">
          <p className="text-xs text-slate-400 font-medium">
            No financial transactions recorded yet.
          </p>
          <p className="text-[11px] text-slate-500">
            Use the Quick Action buttons above to log your first income, expense, or transfer.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {recentList.map((tx) => {
            const isIncome = tx.type === 'INCOME';
            const isTransfer = tx.type === 'TRANSFER';
            const isCardPayment = tx.type === 'CARD_PAYMENT';
            const isInvestment = tx.type === 'INVESTMENT';

            return (
              <div
                key={tx.id}
                onClick={() => onInspectTransaction(tx)}
                className="p-3 sm:p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800/80 hover:border-cyan-500/40 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
              >
                {/* Left: Icon & Details */}
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 sm:mt-0',
                      getTxTypeBadgeClass(tx.type)
                    )}
                  >
                    {renderTxIcon(tx.type)}
                  </div>

                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white truncate max-w-[200px] group-hover:text-cyan-300 transition-colors">
                        {tx.merchant || tx.description || 'Financial Record'}
                      </span>
                      <span className="text-[9.5px] uppercase font-bold tracking-wider font-heading px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {isInvestment
                          ? 'INVESTMENT'
                          : isCardPayment
                          ? 'CARD PAYMENT'
                          : tx.type}
                      </span>
                      {tx.categoryName && (
                        <span className="text-[10px] text-slate-400 font-mono">
                          • {tx.categoryName}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-400 font-mono flex items-center gap-2 flex-wrap">
                      <span>{formatFinancialDate(tx.date)}</span>
                      <span>•</span>
                      <span className="truncate max-w-[130px]">
                        {tx.paymentSourceName || 'Account'}
                      </span>
                      {tx.destinationName && (
                        <>
                          <span className="text-cyan-400">→</span>
                          <span className="text-slate-300 truncate max-w-[130px]">
                            {tx.destinationName}
                          </span>
                        </>
                      )}

                      {/* Extra Badges: Split, Refund, Cashback, Goal, SIP */}
                      {tx.isSplit && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-amber-300 bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-800/40">
                          <Users className="w-2.5 h-2.5" />
                          <span>Split</span>
                        </span>
                      )}
                      {tx.refundDetails && tx.refundDetails.totalRefunded > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-emerald-300 bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-800/40">
                          <RotateCcw className="w-2.5 h-2.5" />
                          <span>Refunded</span>
                        </span>
                      )}
                      {tx.cashbackDetails?.enabled && tx.cashbackDetails.amount > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-teal-300 bg-teal-950/60 px-1.5 py-0.2 rounded border border-teal-800/40">
                          <Gift className="w-2.5 h-2.5" />
                          <span>Cashback</span>
                        </span>
                      )}
                      {tx.goalContributionDetails && (
                        <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-cyan-300 bg-cyan-950/60 px-1.5 py-0.2 rounded border border-cyan-800/40">
                          <Target className="w-2.5 h-2.5" />
                          <span>Goal: {tx.goalContributionDetails.goalName}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: Amount & Inspect */}
                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                  <div className="text-left sm:text-right font-mono">
                    <div
                      className={cn(
                        'text-sm font-black',
                        isIncome
                          ? 'text-emerald-400'
                          : isTransfer
                          ? 'text-cyan-300'
                          : isCardPayment
                          ? 'text-purple-300'
                          : isInvestment
                          ? 'text-indigo-400'
                          : 'text-rose-400'
                      )}
                    >
                      {isIncome
                        ? `+₹${formatRupee(tx.amount)}`
                        : isTransfer
                        ? `↔ ₹${formatRupee(tx.amount)}`
                        : isCardPayment
                        ? `₹${formatRupee(tx.amount)}`
                        : isInvestment
                        ? `₹${formatRupee(tx.amount)}`
                        : `−₹${formatRupee(tx.amount)}`}
                    </div>
                    {tx.isSplit && tx.totalAmount && (
                      <span className="text-[10px] text-slate-500 block">
                        (₹{formatRupee(tx.totalAmount)} total bill)
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onInspectTransaction(tx);
                    }}
                    className="p-1.5 rounded-xl bg-slate-800 hover:bg-cyan-950 border border-slate-700 hover:border-cyan-700 text-slate-300 hover:text-cyan-300 text-xs font-bold transition-all cursor-pointer flex items-center gap-1 font-heading"
                    title="Inspect complete double-entry audit trail"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
                    <span className="hidden sm:inline">Audit</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
