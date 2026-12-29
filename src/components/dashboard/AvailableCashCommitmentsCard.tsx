import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  Coins,
  CreditCard,
  Building2,
  Info,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { useFinancialData } from '../../context/FinancialDataContext';
import { cn } from '../../utils/cn';

interface AvailableCashCommitmentsCardProps {
  className?: string;
  onManageCommitments?: () => void;
}

export const AvailableCashCommitmentsCard: React.FC<AvailableCashCommitmentsCardProps> = ({
  className,
  onManageCommitments,
}) => {
  const navigate = useNavigate();
  const { bankAccounts, sips, creditCards } = useFinancialData();

  const activeBanks = useMemo(
    () => (bankAccounts || []).filter((b) => !b.status || b.status.toLowerCase() === 'active'),
    [bankAccounts]
  );
  const totalActiveBankBalances = useMemo(
    () => activeBanks.reduce((sum, b) => sum + Number(b.balance || 0), 0),
    [activeBanks]
  );

  const activeSips = useMemo(
    () => (sips || []).filter((s) => s.sipStatus === 'active' && s.status !== 'archived'),
    [sips]
  );
  const upcomingSIPCommitments = useMemo(
    () => activeSips.reduce((sum, s) => sum + Number(s.amount || 0), 0),
    [activeSips]
  );

  const activeCards = useMemo(
    () => (creditCards || []).filter((c) => c.status !== 'archived' && c.status !== 'closed'),
    [creditCards]
  );
  const upcomingCreditCardDues = useMemo(
    () =>
      activeCards.reduce(
        (sum, c) =>
          sum +
          Math.max(
            0,
            Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0)
          ),
        0
      ),
    [activeCards]
  );

  const totalCommitments = upcomingSIPCommitments + upcomingCreditCardDues;
  const safeAvailableCash = totalActiveBankBalances - totalCommitments;
  const isFinanciallySafe = safeAvailableCash >= 0;
  const shortfall = !isFinanciallySafe ? Math.abs(safeAvailableCash) : 0;

  const committedPercentage =
    totalActiveBankBalances > 0
      ? Math.min(100, Math.round((totalCommitments / totalActiveBankBalances) * 100))
      : totalCommitments > 0
      ? 100
      : 0;

  return (
    <section
      id="available-cash-commitments-card"
      data-ui-v2=""
      className={cn(
        'p-5 sm:p-6 rounded-3xl bg-[var(--color-bg-card)] border shadow-sm space-y-5',
        isFinanciallySafe
          ? 'border-[var(--color-border-default)]'
          : 'border-[var(--color-negative-border)]',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-divider)]">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border',
              isFinanciallySafe
                ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
            )}
          >
            {isFinanciallySafe ? (
              <ShieldCheck className="w-5 h-5" />
            ) : (
              <ShieldAlert className="w-5 h-5" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] tracking-tight">
                Available Cash After Commitments
              </h3>
              <span
                className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border"
                style={{
                  backgroundColor: isFinanciallySafe
                    ? 'var(--color-positive-soft)'
                    : 'var(--color-negative-soft)',
                  borderColor: isFinanciallySafe
                    ? 'var(--color-positive-border)'
                    : 'var(--color-negative-border)',
                  color: isFinanciallySafe ? 'var(--color-positive)' : 'var(--color-negative)',
                }}
              >
                {isFinanciallySafe ? 'Covered' : 'Shortfall'}
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {isFinanciallySafe
                ? `Active bank balances cover upcoming SIPs & card dues with ${formatRupee(safeAvailableCash)} unencumbered.`
                : `Active bank balance cannot cover all obligations. Shortfall of ${formatRupee(shortfall)}.`}
            </p>
          </div>
        </div>

        <div className="text-left sm:text-right shrink-0">
          <span className="af-editorial-eyebrow text-[var(--color-text-dim)] block">
            Safe Available Cash
          </span>
          <div
            className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight af-tabular-num mt-0.5"
            style={{ color: isFinanciallySafe ? 'var(--color-positive)' : 'var(--color-negative)' }}
          >
            {formatRupee(safeAvailableCash)}
          </div>
        </div>
      </div>

      {/* Hairline Formula Strip */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-3 items-center border-b border-[var(--color-divider)] pb-5">
        <button
          type="button"
          onClick={() => navigate('/banks')}
          className="md:col-span-2 p-3 rounded-2xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium">
              <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Active Banks
            </span>
            <span>{activeBanks.length}</span>
          </div>
          <div className="font-heading text-base font-semibold text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(totalActiveBankBalances)}
          </div>
        </button>

        <div className="text-[var(--color-text-dim)] font-semibold text-base text-center hidden md:block">
          −
        </div>

        <button
          type="button"
          onClick={() => navigate('/investments?tab=sips')}
          className="md:col-span-2 p-3 rounded-2xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium">
              <Coins className="w-3.5 h-3.5 text-[var(--color-warning)]" />
              Upcoming SIPs
            </span>
            <span>{activeSips.length}</span>
          </div>
          <div className="font-heading text-base font-semibold text-[var(--color-warning)] af-tabular-num">
            {formatRupee(upcomingSIPCommitments)}
          </div>
        </button>

        <div className="text-[var(--color-text-dim)] font-semibold text-base text-center hidden md:block">
          −
        </div>

        <button
          type="button"
          onClick={() => navigate('/credit')}
          className="md:col-span-2 p-3 rounded-2xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer text-left"
        >
          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] mb-1">
            <span className="flex items-center gap-1.5 font-medium">
              <CreditCard className="w-3.5 h-3.5 text-[var(--color-negative)]" />
              Card Dues
            </span>
            <span>{activeCards.length}</span>
          </div>
          <div className="font-heading text-base font-semibold text-[var(--color-negative)] af-tabular-num">
            {formatRupee(upcomingCreditCardDues)}
          </div>
        </button>
      </div>

      {/* Utilization Meter */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-text-muted)]">
          <span>Commitment Utilization ({committedPercentage}% of bank balance)</span>
          <span className="text-[var(--color-text-secondary)] af-tabular-num">
            {formatRupee(totalCommitments)} / {formatRupee(totalActiveBankBalances)}
          </span>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${committedPercentage}%`,
              backgroundColor: isFinanciallySafe ? 'var(--color-accent-primary)' : 'var(--color-negative)',
            }}
          />
        </div>
      </div>

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--color-divider)] text-xs">
        <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isFinanciallySafe
              ? `${Math.max(0, 100 - committedPercentage)}% unencumbered liquidity buffer.`
              : 'Funding recommended to avoid Auto-Pay shortfalls or overdue interest.'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onManageCommitments?.();
              navigate('/investments?tab=sips');
            }}
            className="px-3 py-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <span>SIPs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/credit')}
            className="px-3 py-1.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
          >
            <span>Cards</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
};
