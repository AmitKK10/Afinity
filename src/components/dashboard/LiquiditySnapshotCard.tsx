import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Banknote,
  Smartphone,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface LiquiditySnapshotCardProps {
  bankTotal: number;
  cashTotal: number;
  walletTotal: number;
  liquidTotal: number;
  creditCardTotal: number;
  bankCount: number;
  walletCount: number;
  onOpenCashModal?: () => void;
  className?: string;
}

export const LiquiditySnapshotCard: React.FC<LiquiditySnapshotCardProps> = ({
  bankTotal,
  cashTotal,
  walletTotal,
  liquidTotal,
  creditCardTotal,
  bankCount,
  walletCount,
  onOpenCashModal,
  className,
}) => {
  const navigate = useNavigate();

  return (
    <section
      id="liquidity-snapshot-card"
      data-ui-v2=""
      className={cn(
        'rounded-3xl p-5 sm:p-6 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-sm space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Immediate Reserves
          </span>
          <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Available Liquid Money
          </h3>
        </div>

        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer mt-1"
        >
          <span>View Accounts</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Hero Liquid Figure */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Total Accessible Capital
          </span>
          <div className="font-heading text-2xl sm:text-3xl font-semibold text-[var(--color-text-primary)] tracking-tight af-tabular-num mt-0.5">
            {formatRupee(liquidTotal)}
          </div>
        </div>
        <span className="text-[11px] font-medium text-[var(--color-positive)]">
          Direct liquidity
        </span>
      </div>

      {/* 3 Pillars separated by clean hairline rules */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="py-3.5 sm:pr-4 text-left hover:opacity-85 transition-opacity cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium text-[var(--color-text-secondary)]">
              <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Bank Accounts
            </span>
            <span className="text-[10px] af-tabular-num">{bankCount}</span>
          </div>
          <div className="font-heading text-lg font-semibold text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(bankTotal)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Checking &amp; savings
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenCashModal}
          className="py-3.5 sm:px-4 text-left hover:opacity-85 transition-opacity cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium text-[var(--color-text-secondary)]">
              <Banknote className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Physical Cash
            </span>
            <span className="text-[10px] text-[var(--color-accent-primary)] font-semibold">
              Recount
            </span>
          </div>
          <div className="font-heading text-lg font-semibold text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(cashTotal)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            Vault &amp; cash in hand
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/accounts')}
          className="py-3.5 sm:pl-4 text-left hover:opacity-85 transition-opacity cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between text-xs text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium text-[var(--color-text-secondary)]">
              <Smartphone className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Digital Wallets
            </span>
            <span className="text-[10px] af-tabular-num">{walletCount}</span>
          </div>
          <div className="font-heading text-lg font-semibold text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(walletTotal)}
          </div>
          <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
            UPI &amp; prepaid balances
          </span>
        </button>
      </div>

      {/* Credit Card Dues Separation Note */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
        <div className="flex items-center gap-2">
          <CreditCard className="w-3.5 h-3.5 text-[var(--color-negative)] shrink-0" />
          <span>
            Credit Card Outstanding:{' '}
            <strong className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
              {formatRupee(creditCardTotal)}
            </strong>
          </span>
        </div>
        <span className="text-[11px] text-[var(--color-text-dim)]">
          Held separate from liquid assets
        </span>
      </div>
    </section>
  );
};
