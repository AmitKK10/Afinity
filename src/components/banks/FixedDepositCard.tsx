import React, { useState } from 'react';
import {
  RefreshCw,
  ArrowRightLeft,
  Clock,
  MoreHorizontal,
  Edit3,
  Archive,
  RotateCcw,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import { FixedDepositAccount } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import {
  calculateFDEstimatedMaturity,
  calculateAccruedFDValue,
  getDaysToMaturity,
} from '../../services/calculations';
import { cn } from '../../utils/cn';

interface FixedDepositCardProps {
  fd: FixedDepositAccount;
  variant?: 'certificate' | 'ledger';
  onActionClick: (fd: FixedDepositAccount, action: 'withdraw' | 'renew' | 'close') => void;
  onEdit: (fd: FixedDepositAccount) => void;
  onArchiveToggle: (fd: FixedDepositAccount) => void;
  onDeleteFD?: (fd: FixedDepositAccount) => void;
}

export const FixedDepositCard: React.FC<FixedDepositCardProps> = ({
  fd,
  variant = 'certificate',
  onActionClick,
  onEdit,
  onArchiveToggle,
  onDeleteFD,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const isArchived = fd.status === 'archived';
  const principal = Number(fd.principal ?? fd.balance ?? 0);
  const interestRate = Number(fd.interestRate ?? 0);

  // Dates & maturity progress
  const now = new Date();
  const startDate = fd.startDate ? new Date(fd.startDate) : null;
  const maturityDate = fd.maturityDate ? new Date(fd.maturityDate) : null;
  const hasValidDates =
    startDate !== null &&
    maturityDate !== null &&
    !isNaN(startDate.getTime()) &&
    !isNaN(maturityDate.getTime()) &&
    maturityDate.getTime() > startDate.getTime();

  const totalDurationMs = hasValidDates
    ? maturityDate!.getTime() - startDate!.getTime()
    : 0;
  const elapsedMs = hasValidDates
    ? Math.max(0, Math.min(totalDurationMs, now.getTime() - startDate!.getTime()))
    : 0;
  const progressPercent = hasValidDates
    ? Math.round((elapsedMs / totalDurationMs) * 100)
    : 0;

  const maturityInfo = fd.maturityDate
    ? getDaysToMaturity(fd.maturityDate)
    : { daysRemaining: 0, isMatured: fd.fdStatus === 'matured', label: 'Date not set' };
  const isMatured = fd.fdStatus === 'matured' || maturityInfo.isMatured;
  const isNearMaturity = !isMatured && maturityInfo.daysRemaining > 0 && maturityInfo.daysRemaining <= 30;

  // Authoritative values — NO fabricated * 1.1 fallback!
  const estimatedCurrentValue =
    typeof fd.estimatedCurrentValue === 'number' && Number.isFinite(fd.estimatedCurrentValue)
      ? fd.estimatedCurrentValue
      : hasValidDates && interestRate > 0
      ? calculateAccruedFDValue(principal, interestRate, fd.startDate, fd.maturityDate, fd.interestType)
      : principal;

  const computedMaturityAmount: number | null =
    typeof fd.maturityAmount === 'number' && Number.isFinite(fd.maturityAmount) && fd.maturityAmount > 0
      ? fd.maturityAmount
      : hasValidDates && interestRate > 0
      ? calculateFDEstimatedMaturity(
          principal,
          interestRate,
          totalDurationMs / (365.25 * 24 * 3600 * 1000),
          fd.interestType
        ).maturityAmount
      : null;

  const interestFrequencyLabel = () => {
    switch (fd.interestType) {
      case 'compound_monthly':
        return 'Monthly compound';
      case 'compound_annually':
        return 'Annual compound';
      case 'compound_quarterly':
      case 'cumulative':
        return 'Quarterly compound';
      case 'payout':
        return 'Interest payout';
      case 'simple':
        return 'Simple interest';
      default:
        return 'Term deposit';
    }
  };

  const statusText = isArchived
    ? 'Archived'
    : isMatured
    ? 'Matured'
    : isNearMaturity
    ? `${maturityInfo.daysRemaining}d to maturity`
    : fd.maturityDate
    ? `${maturityInfo.daysRemaining} days left`
    : 'Maturity unset';

  const renderMenu = () => (
    <div className="relative shrink-0">
      <button
        id={`btn-fd-menu-${fd.id}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((prev) => !prev);
        }}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
        title="Fixed deposit options"
        aria-label={`Options for ${fd.displayName || fd.name}`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {showMenu && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setShowMenu(false)} />
          <div
            data-ui-v2=""
            className="absolute right-0 top-10 z-30 w-52 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] shadow-[var(--card-shadow-elevated)] py-1 text-xs divide-y divide-[var(--color-divider)]"
          >
            <div className="py-1">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onActionClick(fd, 'withdraw');
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-positive)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 font-medium cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Withdraw / Liquidate</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onActionClick(fd, 'renew');
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renew Deposit</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onEdit(fd);
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
                <span>Edit Certificate</span>
              </button>
            </div>
            <div className="py-1">
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onArchiveToggle(fd);
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
              >
                {isArchived ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                    <span>Restore FD</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
                    <span>Archive FD</span>
                  </>
                )}
              </button>
              {onDeleteFD && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onDeleteFD(fd);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] flex items-center gap-2.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete FD</span>
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );

  // ── Ledger Variant ──
  if (variant === 'ledger') {
    return (
      <div
        id={`fd-card-${fd.id}`}
        data-ui-v2=""
        className={cn(
          'flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 sm:px-4 border-b border-[var(--color-divider)] hover:bg-[var(--color-bg-subtle)] transition-colors',
          isArchived && 'opacity-65'
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] flex items-center justify-center text-[var(--color-positive)] shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                {fd.displayName || fd.name}
              </span>
              <span className="text-xs font-serif font-semibold text-[var(--color-positive)] tabular-nums">
                {interestRate.toFixed(2)}% p.a.
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {fd.institutionName || fd.bankName || 'Bank'}
              {fd.accountNumberMasked ? ` · ${fd.accountNumberMasked}` : ''}
              {' · '}
              {statusText}
              {fd.maturityDate
                ? ` (${new Date(fd.maturityDate).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })})`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 pl-11 sm:pl-0 shrink-0">
          <div className="text-left sm:text-right">
            <MoneyDisplay
              amount={estimatedCurrentValue}
              size="md"
              className="text-[var(--color-positive)] af-tabular-num"
            />
            <div className="text-[10px] text-[var(--color-text-muted)] tabular-nums">
              {computedMaturityAmount !== null ? (
                <>
                  Mat.{' '}
                  <MoneyDisplay
                    amount={computedMaturityAmount}
                    size="xs"
                    className="inline text-[var(--color-text-secondary)]"
                  />
                </>
              ) : (
                'Maturity pending'
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              id={`btn-withdraw-${fd.id}`}
              type="button"
              onClick={() => onActionClick(fd, 'withdraw')}
              className="px-2.5 min-h-[36px] rounded-lg border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[11px] font-semibold text-[var(--color-positive)] hover:brightness-110 cursor-pointer whitespace-nowrap"
            >
              Withdraw
            </button>
            <button
              id={`btn-renew-${fd.id}`}
              type="button"
              onClick={() => onActionClick(fd, 'renew')}
              className="px-2.5 min-h-[36px] rounded-lg text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] cursor-pointer whitespace-nowrap"
            >
              Renew
            </button>
            {renderMenu()}
          </div>
        </div>
      </div>
    );
  }

  // ── Private Banking Term Deposit Certificate (default) ──
  return (
    <article
      id={`fd-card-${fd.id}`}
      data-ui-v2=""
      className={cn(
        'relative rounded-2xl border bg-[var(--color-bg-card)] shadow-[var(--card-shadow)] p-1.5 transition-all hover:shadow-[var(--card-shadow-elevated)]',
        isNearMaturity
          ? 'border-[var(--color-warning-border)]'
          : 'border-[var(--color-border-default)] hover:border-[var(--color-border-strong)]',
        isArchived && 'opacity-65'
      )}
    >
      {/* Inner hairline certificate frame */}
      <div className="rounded-xl border border-[var(--color-divider)] p-3.5 sm:p-5 flex flex-col gap-3.5 sm:gap-4 h-full">
        {/* Top Row: Certificate Kicker + Interest Rate Showcase */}
        <div className="flex items-start justify-between gap-2.5 sm:gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-positive)] shrink-0" />
              <span>Term Deposit</span>
            </div>
            <h3 className="text-[15px] sm:text-base font-semibold text-[var(--color-text-primary)] font-serif leading-snug line-clamp-2">
              {fd.displayName || fd.name}
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              <span className="text-[var(--color-text-secondary)] font-medium">
                {fd.institutionName || fd.bankName || 'Bank'}
              </span>
              {fd.accountNumberMasked && (
                <>
                  <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                  <span className="font-mono tabular-nums">{fd.accountNumberMasked}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-start gap-1 shrink-0">
            <div className="text-right pr-1">
              <div className="text-xl sm:text-2xl font-serif font-semibold leading-none text-[var(--color-positive)] af-display-num">
                {interestRate > 0 ? `${interestRate.toFixed(2)}%` : '—'}
              </div>
              <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)]">
                p.a. yield
              </span>
            </div>
            {renderMenu()}
          </div>
        </div>

        {/* Hairline 3-Column Financial Strip */}
        <div className="grid grid-cols-3 gap-2 py-3 border-y border-[var(--color-divider)] divide-x divide-[var(--color-divider)]">
          <div className="pr-2 space-y-0.5 min-w-0">
            <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block truncate">
              Principal
            </span>
            <MoneyDisplay
              amount={principal}
              size="sm"
              className="text-[var(--color-text-primary)] af-tabular-num"
            />
          </div>

          <div className="px-2 space-y-0.5 min-w-0">
            <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block truncate">
              Accrued
            </span>
            <MoneyDisplay
              amount={estimatedCurrentValue}
              size="sm"
              className="text-[var(--color-positive)] af-tabular-num"
            />
          </div>

          <div className="pl-2 space-y-0.5 min-w-0">
            <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block truncate">
              At Maturity
            </span>
            {computedMaturityAmount !== null ? (
              <MoneyDisplay
                amount={computedMaturityAmount}
                size="sm"
                className="text-[var(--color-accent-primary)] af-tabular-num"
              />
            ) : (
              <span className="text-xs font-medium text-[var(--color-text-muted)] block">
                Not set
              </span>
            )}
          </div>
        </div>

        {/* Maturity Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 font-medium tabular-nums',
                isMatured
                  ? 'text-[var(--color-positive)]'
                  : isNearMaturity
                  ? 'text-[var(--color-warning)]'
                  : 'text-[var(--color-text-secondary)]'
              )}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{statusText}</span>
            </span>

            <span className="text-[var(--color-text-muted)] tabular-nums truncate">
              {maturityDate && !isNaN(maturityDate.getTime())
                ? `Matures ${maturityDate.toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}`
                : 'No maturity date'}
            </span>
          </div>

          {hasValidDates && (
            <div className="relative h-1.5 w-full rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPercent}%`,
                  backgroundColor: isMatured
                    ? 'var(--color-positive)'
                    : isNearMaturity
                    ? 'var(--color-warning)'
                    : 'var(--color-positive)',
                }}
              />
            </div>
          )}

          {hasValidDates && (
            <div className="flex items-center justify-between text-[10px] text-[var(--color-text-dim)] tabular-nums">
              <span>
                Opened{' '}
                {startDate!.toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
              <span>{progressPercent}% elapsed</span>
            </div>
          )}
        </div>

        {/* Footer: Terms & Direct Actions */}
        <div className="mt-auto pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2.5">
          <div className="text-[11px] text-[var(--color-text-muted)]">
            <span>{interestFrequencyLabel()}</span>
            {fd.autoRenew && (
              <>
                <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                <span className="text-[var(--color-accent-primary)] font-medium">Auto-Renew</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id={`btn-withdraw-${fd.id}`}
              type="button"
              onClick={() => onActionClick(fd, 'withdraw')}
              className="px-3 min-h-[38px] rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] text-xs font-semibold hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
            >
              Withdraw
            </button>
            <button
              id={`btn-renew-${fd.id}`}
              type="button"
              onClick={() => onActionClick(fd, 'renew')}
              className="px-3 min-h-[38px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              Renew
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
