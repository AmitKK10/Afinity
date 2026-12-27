import React from 'react';
import {
  Wallet,
  Plus,
  ShieldCheck,
  EyeOff,
  AlertCircle,
  ArrowLeftRight,
  History,
} from 'lucide-react';
import { WalletPositionSummary } from '../../services/calculations';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';

interface WalletDashboardHeroProps {
  summary: WalletPositionSummary;
  onAddWallet: () => void;
  onTransfer?: () => void;
  onViewTransferHistory?: () => void;
}

export const WalletDashboardHero: React.FC<WalletDashboardHeroProps> = ({
  summary,
  onAddWallet,
  onTransfer,
  onViewTransferHistory,
}) => {
  const hasNegative = summary.negativeBalancesLiability > 0;

  return (
    <section
      id="wallet-dashboard-hero"
      data-ui-v2=""
      className="relative overflow-hidden rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-[var(--card-shadow-elevated)]"
    >
      {/* Cool digital-pass prism crown (distinct from Cash Vault metallic brass) */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, var(--color-info) 25%, var(--color-accent-primary-hover) 58%, var(--color-positive) 82%, transparent 100%)',
          opacity: 0.78,
        }}
      />

      {/* Subtle ambient depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-16 h-56 w-56 rounded-full blur-3xl opacity-[0.12]"
        style={{
          background:
            'radial-gradient(circle, var(--color-info) 0%, var(--color-accent-primary) 55%, transparent 72%)',
        }}
      />

      <div className="relative z-10 p-5 sm:p-6 space-y-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] border border-[var(--color-info-border)] flex items-center justify-center text-[var(--color-info)] shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
                Stored Value Passes
              </div>
              <h2 className="font-display text-lg sm:text-xl text-[var(--color-text-primary)] leading-tight truncate">
                Digital Wallets
              </h2>
            </div>
          </div>

          <span className="text-[11px] font-semibold text-[var(--color-text-muted)] tabular-nums pt-0.5">
            {summary.activeWalletsCount} Active{' '}
            {summary.activeWalletsCount === 1 ? 'Wallet' : 'Wallets'}
          </span>
        </div>

        {/* Dominant Balance + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-1">
              Total Stored Balance
            </div>
            <MoneyDisplay
              amount={summary.totalBalance}
              size="hero"
              className="font-display font-normal text-[var(--color-text-primary)] leading-[1.04] tracking-[-0.025em]"
            />
            <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">
              Prepaid shopping balances, UPI wallets & reward stores
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              id="btn-hero-add-wallet"
              type="button"
              onClick={onAddWallet}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Wallet</span>
            </button>

            {onTransfer && (
              <button
                id="btn-hero-transfer-wallet"
                type="button"
                onClick={onTransfer}
                className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
                <span>Transfer</span>
              </button>
            )}

            {onViewTransferHistory && (
              <button
                id="btn-hero-history-wallet"
                type="button"
                onClick={onViewTransferHistory}
                className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <History className="w-3.5 h-3.5" />
                <span>Logs</span>
              </button>
            )}
          </div>
        </div>

        {/* Hairline Sub-Breakdown Strip */}
        <div
          className={`pt-4 border-t border-[var(--color-divider)] grid gap-4 sm:gap-6 ${
            hasNegative ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
          }`}
        >
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
              <span className="truncate">Included in Net Worth</span>
            </div>
            <div className="mt-1 font-display text-lg sm:text-xl text-[var(--color-positive)] tabular-nums leading-tight">
              {formatRupee(summary.includedInNetWorth)}
            </div>
          </div>

          <div className="min-w-0 sm:pl-5 sm:border-l border-[var(--color-divider)]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
              <span className="truncate">Excluded from Net Worth</span>
            </div>
            <div className="mt-1 font-display text-lg sm:text-xl text-[var(--color-text-primary)] tabular-nums leading-tight">
              {formatRupee(summary.excludedFromNetWorth)}
            </div>
          </div>

          {hasNegative && (
            <div className="min-w-0 sm:pl-5 sm:border-l border-[var(--color-divider)]">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-negative)] flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Overdraft Liability</span>
              </div>
              <div className="mt-1 font-display text-lg sm:text-xl text-[var(--color-negative)] tabular-nums leading-tight">
                {formatRupee(-Math.abs(summary.negativeBalancesLiability))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
