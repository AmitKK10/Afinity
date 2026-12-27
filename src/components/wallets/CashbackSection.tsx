import React from 'react';
import {
  Gift,
  PlusCircle,
  MinusCircle,
  History,
  ShieldCheck,
  EyeOff,
  ArrowRight,
  RotateCcw,
} from 'lucide-react';
import { CashbackSummary } from '../../services/calculations';
import { DigitalWallet, WalletTransaction } from '../../types';
import { formatRupee } from '../../utils/formatters';

interface CashbackSectionProps {
  summary: CashbackSummary;
  wallets: DigitalWallet[];
  transactions: WalletTransaction[];
  onAddCashback: () => void;
  onUseCashback: () => void;
  onAdjustCashback: () => void;
  onViewHistory: () => void;
}

export const CashbackSection: React.FC<CashbackSectionProps> = ({
  summary,
  transactions,
  onAddCashback,
  onUseCashback,
  onAdjustCashback,
  onViewHistory,
}) => {
  const recentCashbackTx = transactions
    .filter(
      (tx) =>
        tx.type === 'CASHBACK_EARNED' ||
        tx.type === 'CASHBACK_USED' ||
        tx.type === 'CASHBACK_ADJUSTMENT' ||
        tx.type === 'CASHBACK' ||
        tx.type === 'cashback' ||
        tx.type === 'cashback_earned' ||
        tx.type === 'cashback_used'
    )
    .slice(0, 3);

  return (
    <section
      id="cashback-tracking-section"
      data-ui-v2=""
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-5 sm:p-6 shadow-[var(--card-shadow)] space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-divider)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] flex items-center justify-center shrink-0">
            <Gift className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-lg text-[var(--color-text-primary)] leading-tight">
                Cashback & Rewards
              </h3>
              <span className="text-[11px] font-semibold text-[var(--color-text-dim)] tabular-nums">
                {summary.walletCount} {summary.walletCount === 1 ? 'source' : 'sources'}
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Tracked separately from bank balances to prevent double-counting
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full sm:w-auto shrink-0">
          <button
            id="btn-add-cashback"
            type="button"
            onClick={onAddCashback}
            className="min-h-[38px] px-3.5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Earn</span>
          </button>

          <button
            id="btn-use-cashback"
            type="button"
            onClick={onUseCashback}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--color-negative-soft)] hover:opacity-90 border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <MinusCircle className="w-3.5 h-3.5" />
            <span>Use</span>
          </button>

          <button
            id="btn-adjust-cashback"
            type="button"
            onClick={onAdjustCashback}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Adjust</span>
          </button>

          <button
            id="btn-cashback-history"
            type="button"
            onClick={onViewHistory}
            className="min-h-[38px] px-3 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>
      </div>

      {/* Hairline 3-Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)]">
        <div className="pb-3.5 sm:pb-0 sm:pr-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
            Spendable Reward Balance
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl text-[var(--color-text-primary)] tabular-nums leading-tight">
            {formatRupee(summary.currentCashback)}
          </div>
          <div className="mt-1.5">
            {summary.contributesToNetWorth ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-positive)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Included in Net Worth (once)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-warning)]">
                <EyeOff className="w-3.5 h-3.5" />
                Excluded from Net Worth
              </span>
            )}
          </div>
        </div>

        <div className="py-3.5 sm:py-0 sm:px-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)]">
            Cumulative Earned
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl text-[var(--color-positive)] tabular-nums leading-tight">
            {formatRupee(Math.abs(summary.totalEarned), { showSign: summary.totalEarned > 0 })}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)]">
            Cards, shopping, banks & UPI rewards
          </p>
        </div>

        <div className="pt-3.5 sm:pt-0 sm:pl-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-negative)]">
            Cumulative Used
          </div>
          <div className="mt-1 font-display text-2xl sm:text-3xl text-[var(--color-negative)] tabular-nums leading-tight">
            {summary.totalUsed > 0
              ? formatRupee(-Math.abs(summary.totalUsed))
              : formatRupee(0)}
          </div>
          <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)]">
            Redemptions & shopping bill offsets
          </p>
        </div>
      </div>

      {/* Editorial Recent Cashback Activity Ledger */}
      {recentCashbackTx.length > 0 && (
        <div className="pt-4 border-t border-[var(--color-divider)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
              Recent Reward Activity
            </span>
            <button
              type="button"
              onClick={onViewHistory}
              className="text-[11px] font-semibold text-[var(--color-accent-primary-hover)] inline-flex items-center gap-1 hover:opacity-80 cursor-pointer"
            >
              <span>View Ledger</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="divide-y divide-[var(--color-divider)]">
            {recentCashbackTx.map((tx) => {
              const isEarned =
                tx.type === 'CASHBACK_EARNED' ||
                tx.type === 'cashback_earned' ||
                ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'in');
              const isAdj =
                tx.type === 'CASHBACK_ADJUSTMENT' || tx.type === 'cashback_adjustment';

              return (
                <div
                  key={tx.id}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                          isEarned
                            ? 'text-[var(--color-positive)]'
                            : isAdj
                            ? 'text-[var(--color-info)]'
                            : 'text-[var(--color-negative)]'
                        }`}
                      >
                        {isEarned ? 'Earned' : isAdj ? 'Adjusted' : 'Used'}
                      </span>
                      <span className="text-[var(--color-text-primary)] font-medium truncate">
                        {tx.reason || (isEarned ? 'Cashback Credit' : isAdj ? 'Balance Adjusted' : 'Cashback Redemption')}
                      </span>
                    </div>
                    {tx.source && (
                      <div className="text-[10px] text-[var(--color-text-dim)] mt-0.5 truncate">
                        {tx.source}
                      </div>
                    )}
                  </div>

                  <span
                    className={`font-semibold tabular-nums shrink-0 ${
                      isEarned
                        ? 'text-[var(--color-positive)]'
                        : isAdj
                        ? 'text-[var(--color-info)]'
                        : 'text-[var(--color-negative)]'
                    }`}
                  >
                    {isEarned
                      ? formatRupee(Math.abs(Number(tx.amount || 0)), { showSign: true })
                      : isAdj
                      ? formatRupee(Number(tx.amount || 0))
                      : formatRupee(-Math.abs(Number(tx.amount || 0)))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
