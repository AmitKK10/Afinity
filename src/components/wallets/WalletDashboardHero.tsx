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
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Math.abs(val));
  };

  const hasNegative = summary.negativeBalancesLiability > 0;

  return (
    <div
      id="wallet-dashboard-hero"
      className="af-hero relative overflow-hidden rounded-2xl p-5 sm:p-6"
    >
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
        {/* Left: Main Balance display */}
        <div>
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border border-[var(--color-info-border)] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
            <span className="text-sm font-semibold text-[var(--color-text-secondary)] font-heading">
              Digital Wallets
            </span>
          </div>

          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-3xl sm:text-4xl font-bold text-[var(--color-text-primary)] tabular-nums tracking-tight font-heading">
              {summary.totalBalance < 0 ? '-' : ''}
              {formatCurrency(summary.totalBalance)}
            </h1>
            <span className="text-xs font-medium text-[var(--color-positive)] bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] px-2.5 py-0.5 rounded-md inline-flex items-center gap-1">
              {summary.activeWalletsCount} Active {summary.activeWalletsCount === 1 ? 'Wallet' : 'Wallets'}
            </span>
          </div>

          {/* Sub-breakdowns */}
          <div className="mt-4 flex items-center gap-2.5 flex-wrap text-xs">
            <div className="flex items-center gap-1.5 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] px-3 py-1.5 rounded-xl">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
              <span className="text-[var(--color-text-muted)]">Included in Net Worth:</span>
              <strong className="text-[var(--color-positive)] tabular-nums">
                {summary.includedInNetWorth < 0 ? '-' : ''}
                {formatCurrency(summary.includedInNetWorth)}
              </strong>
            </div>

            <div className="flex items-center gap-1.5 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] px-3 py-1.5 rounded-xl">
              <EyeOff className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
              <span className="text-[var(--color-text-muted)]">Excluded:</span>
              <strong className="text-[var(--color-text-primary)] tabular-nums">
                {formatCurrency(summary.excludedFromNetWorth)}
              </strong>
            </div>

            {hasNegative && (
              <div className="flex items-center gap-1.5 bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] px-3 py-1.5 rounded-xl text-[var(--color-negative)]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Overdraft Liability:</span>
                <strong className="tabular-nums">
                  -{formatCurrency(summary.negativeBalancesLiability)}
                </strong>
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick actions */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          {onTransfer && (
            <button
              id="btn-hero-transfer-wallet"
              type="button"
              onClick={onTransfer}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer font-heading whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Transfer</span>
            </button>
          )}

          {onViewTransferHistory && (
            <button
              id="btn-hero-history-wallet"
              type="button"
              onClick={onViewTransferHistory}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer font-heading whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
              <span>Logs</span>
            </button>
          )}

          <button
            id="btn-hero-add-wallet"
            type="button"
            onClick={onAddWallet}
            className="af-btn-primary inline-flex items-center justify-center gap-1.5 px-4 min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer font-heading whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add Wallet</span>
          </button>
        </div>
      </div>
    </div>
  );
};
