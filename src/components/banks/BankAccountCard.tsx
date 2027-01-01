import React, { useState } from 'react';
import {
  CreditCard,
  ArrowRightLeft,
  Edit3,
  Archive,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  MoreHorizontal,
  XCircle,
  Trash2,
  Scale,
  ShieldCheck,
  Sliders,
  Lock,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
} from 'lucide-react';
import { BankAccount } from '../../types';
import { normalizeBankStatus } from '../../services/bankAccountLifecycleService';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { getBankBrandTheme } from '../../utils/bankThemes';
import { getBankAccountAverageBalanceStatus } from '../../services/calculations';
import { useFinancialData } from '../../context/FinancialDataContext';
import { cn } from '../../utils/cn';

export type BankAccountCardVariant = 'card' | 'ledger' | 'compact';

interface BankAccountCardProps {
  account: BankAccount;
  variant?: BankAccountCardVariant;
  onUpdateBalance: (account: BankAccount) => void;
  onTransfer: (account: BankAccount) => void;
  onCloseAccount: (account: BankAccount) => void;
  onArchiveToggle: (account: BankAccount) => void;
  onDeactivateAccount?: (account: BankAccount) => void;
  onReactivateAccount?: (account: BankAccount) => void;
  onReopenAccount?: (account: BankAccount) => void;
  onDeleteAccount?: (account: BankAccount) => void;
  onPurgeAccount?: (account: BankAccount) => void;
  onEditAccount?: (account: BankAccount) => void;
  onViewDetails?: (account: BankAccount) => void;
}

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  salary: 'Salary Account',
  current: 'Current Account',
  overdraft: 'Overdraft Facility',
  savings: 'Savings Account',
};

export const BankAccountCard: React.FC<BankAccountCardProps> = ({
  account,
  variant = 'card',
  onUpdateBalance,
  onTransfer,
  onCloseAccount,
  onArchiveToggle,
  onDeactivateAccount,
  onReactivateAccount,
  onReopenAccount,
  onDeleteAccount,
  onPurgeAccount,
  onEditAccount,
  onViewDetails,
}) => {
  const { ipoApplications } = useFinancialData();
  const [showMenu, setShowMenu] = useState(false);

  const isOverdrawn = Number(account.balance) < 0;
  const lifecycleStatus = normalizeBankStatus(account.status);
  const isInactive = lifecycleStatus === 'inactive';
  const isArchived = lifecycleStatus === 'closed';
  const institutionLabel = account.institutionName || account.bankName || 'Bank';
  const displayName = account.displayName || account.name;
  const brandTheme = getBankBrandTheme(
    account.institutionName || account.bankName || account.displayName || account.name
  );
  const maskedNumber =
    account.accountNumberMasked || (account.last4 ? `•••• ${account.last4}` : '••••');
  const accountTypeLabel =
    ACCOUNT_TYPE_LABELS[(account.accountType || 'savings').toLowerCase()] || 'Savings Account';

  // Compute active blocked IPOs on this bank account
  const blockedIPOs = (ipoApplications || []).filter((ipo) => {
    const status = (ipo.ipoStatus || 'applied').toLowerCase();
    const isPending = status === 'applied' || status === 'blocked';
    if (!isPending) return false;
    if (ipo.bankAccountId && ipo.bankAccountId === account.id) return true;
    if (!ipo.bankAccountId && ipo.bankUsed) {
      const bUsed = ipo.bankUsed.toLowerCase();
      const accName = (account.displayName || account.name || '').toLowerCase();
      const instName = (account.institutionName || account.bankName || '').toLowerCase();
      return bUsed.includes(accName) || bUsed.includes(instName) || instName.includes(bUsed);
    }
    return false;
  });

  const ipoBlockedAmount = blockedIPOs.reduce((sum, ipo) => {
    const lots = Number(ipo.lotsApplied || 1);
    const perLot = Number(ipo.sharesPerLot || 1);
    const price = Number(ipo.bidPrice || 0);
    const amt =
      ipo.blockedAmount !== undefined && ipo.blockedAmount > 0
        ? Number(ipo.blockedAmount)
        : ipo.applicationAmount !== undefined && ipo.applicationAmount > 0
        ? Number(ipo.applicationAmount)
        : lots * perLot * price;
    return sum + amt;
  }, 0);

  const avgStatus = getBankAccountAverageBalanceStatus(account);

  // Shared context menu popover
  const renderMenu = (alignRight = true) => (
    <div className="relative shrink-0">
      <button
        id={`btn-menu-${account.id}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((prev) => !prev);
        }}
        className="w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
        title="Account options"
        aria-label={`Options for ${displayName}`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {showMenu && (
        <>
          <div
            className="fixed inset-0 z-20"
            onClick={(e) => {
              e.stopPropagation();
              setShowMenu(false);
            }}
          />
          <div
            data-ui-v2=""
            className={cn(
              'absolute top-10 z-30 w-56 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] shadow-[var(--card-shadow-elevated)] py-1 text-xs divide-y divide-[var(--color-divider)]',
              alignRight ? 'right-0' : 'left-0'
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="py-1">
              {onEditAccount && (
                <button
                  id={`btn-menu-edit-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onEditAccount(account);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 font-medium transition-colors cursor-pointer"
                >
                  <Sliders className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                  <span>Edit Bank Details</span>
                </button>
              )}

              {onViewDetails && (
                <button
                  id={`btn-menu-view-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onViewDetails(account);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5 text-[var(--color-text-secondary)]" />
                  <span>View Details &amp; Avg. Bal.</span>
                </button>
              )}

              <button
                id={`btn-menu-adjust-${account.id}`}
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onUpdateBalance(account);
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                <span>Adjust Balance</span>
              </button>

              <button
                id={`btn-menu-transfer-${account.id}`}
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onTransfer(account);
                }}
                className="w-full px-3.5 py-2.5 text-left text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Transfer Money</span>
              </button>
            </div>

            <div className="py-1">
              {lifecycleStatus === 'active' && onDeactivateAccount && (
                <button
                  id={`btn-menu-deactivate-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onDeactivateAccount(account);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  <span>Deactivate Account</span>
                </button>
              )}

              {lifecycleStatus === 'inactive' && onReactivateAccount && (
                <button
                  id={`btn-menu-reactivate-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onReactivateAccount(account);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-positive)] hover:bg-[var(--color-positive-soft)] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>Reactivate Account</span>
                </button>
              )}

              {!isArchived && (
                <button
                  id={`btn-menu-close-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    onCloseAccount(account);
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Close / Archive Account</span>
                </button>
              )}

              {isArchived && (
                <button
                  id={`btn-menu-restore-${account.id}`}
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    if (onReopenAccount) {
                      onReopenAccount(account);
                    } else {
                      onArchiveToggle(account);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 text-left text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reopen Account</span>
                </button>
              )}
            </div>

            {(onDeleteAccount || onPurgeAccount) && (
              <div className="py-1">
                {onDeleteAccount && (
                  <button
                    id={`btn-menu-delete-${account.id}`}
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onDeleteAccount(account);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Account</span>
                  </button>
                )}
                {onPurgeAccount && (
                  <button
                    id={`btn-menu-purge-${account.id}`}
                    type="button"
                    onClick={() => {
                      setShowMenu(false);
                      onPurgeAccount(account);
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] flex items-center gap-2.5 font-semibold transition-colors cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span className="leading-tight">Permanently Purge Account</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  // Subtle accent bar color derived from bank brand or liability status
  const topAccentColor = isOverdrawn
    ? 'var(--color-negative)'
    : isArchived
    ? 'var(--color-border-strong)'
    : brandTheme.accentColor || 'var(--color-accent-primary)';

  // ── Variant 1: Editorial Ledger Row ──
  if (variant === 'ledger') {
    return (
      <div
        id={`bank-account-card-${account.id}`}
        data-ui-v2=""
        className={cn(
          'group flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5 px-3 sm:px-4 border-b border-[var(--color-divider)] transition-colors hover:bg-[var(--color-bg-subtle)]',
          isArchived && 'opacity-65'
        )}
      >
        <div
          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
          onClick={() => onViewDetails && onViewDetails(account)}
        >
          <span
            className="w-1 h-8 rounded-full shrink-0"
            style={{ backgroundColor: topAccentColor, opacity: isArchived ? 0.5 : 0.85 }}
          />
          <BankBrandBadge
            bankName={account.bankName}
            institutionName={institutionLabel}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                {displayName}
              </span>
              {isInactive && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)]">
                  Inactive
                </span>
              )}
              {isArchived && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
                  Closed
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--color-text-muted)]">
              <span>{institutionLabel}</span>
              <span>·</span>
              <span>{accountTypeLabel.replace(' Account', '')}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">{maskedNumber}</span>
              {ipoBlockedAmount > 0 && (
                <>
                  <span>·</span>
                  <span className="text-[var(--color-accent-primary)] font-medium tabular-nums">
                    ASBA {formatRupee(ipoBlockedAmount)}
                  </span>
                </>
              )}
              {avgStatus.monitoringEnabled && avgStatus.status === 'deficit' && (
                <>
                  <span>·</span>
                  <span className="text-[var(--color-warning)] font-medium tabular-nums">
                    Below {avgStatus.period === 'quarterly' ? 'QAB' : 'MAB'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 pl-12 sm:pl-0 shrink-0">
          <div className="text-left sm:text-right">
            <MoneyDisplay
              amount={account.balance}
              size="md"
              className={cn(
                'af-tabular-num',
                isOverdrawn ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
              )}
            />
            {isOverdrawn && (
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-negative)]">
                Overdraft
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              id={`btn-transfer-${account.id}`}
              type="button"
              onClick={() => onTransfer(account)}
              className="px-2.5 min-h-[36px] rounded-lg border border-[var(--color-border-default)] text-[11px] font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Transfer
            </button>
            <button
              id={`btn-adjust-${account.id}`}
              type="button"
              onClick={() => onUpdateBalance(account)}
              className="px-2.5 min-h-[36px] rounded-lg text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Update
            </button>
            {renderMenu()}
          </div>
        </div>
      </div>
    );
  }

  // ── Variant 2: Compact Portfolio Card ──
  if (variant === 'compact') {
    return (
      <article
        id={`bank-account-card-${account.id}`}
        data-ui-v2=""
        className={cn(
          'relative rounded-xl border bg-[var(--color-bg-card)] shadow-[var(--card-shadow)] overflow-hidden transition-colors hover:border-[var(--color-border-strong)] flex flex-col justify-between',
          isOverdrawn
            ? 'border-[var(--color-negative-border)]'
            : 'border-[var(--color-border-default)]',
          isArchived && 'opacity-65'
        )}
      >
        <div
          className="h-[2px] w-full"
          style={{ backgroundColor: topAccentColor, opacity: isArchived ? 0.4 : 0.85 }}
        />
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
              onClick={() => onViewDetails && onViewDetails(account)}
            >
              <BankBrandBadge
                bankName={account.bankName}
                institutionName={institutionLabel}
                size="sm"
              />
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                  {displayName}
                </h3>
                <p className="text-[11px] text-[var(--color-text-muted)] truncate tabular-nums">
                  {institutionLabel} · {maskedNumber}
                  {isInactive && <span className="ml-1.5 text-[var(--color-warning)] font-semibold">· Inactive</span>}
                  {isArchived && <span className="ml-1.5 text-[var(--color-text-dim)] font-semibold">· Closed</span>}
                </p>
              </div>
            </div>
            {renderMenu()}
          </div>

          <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
            <span className="text-[11px] text-[var(--color-text-muted)]">
              {isOverdrawn ? 'Overdraft' : accountTypeLabel.replace(' Account', '')}
            </span>
            <MoneyDisplay
              amount={account.balance}
              size="lg"
              className={cn(
                'af-tabular-num',
                isOverdrawn ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
              )}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              id={`btn-transfer-${account.id}`}
              type="button"
              onClick={() => onTransfer(account)}
              className="flex-1 min-h-[38px] rounded-lg border border-[var(--color-border-default)] text-xs font-semibold text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Transfer
            </button>
            <button
              id={`btn-adjust-${account.id}`}
              type="button"
              onClick={() => onUpdateBalance(account)}
              className="flex-1 min-h-[38px] rounded-lg bg-[var(--color-bg-subtle)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Update
            </button>
          </div>
        </div>
      </article>
    );
  }

  // ── Variant 3: Signature Instrument Card (default) ──
  return (
    <article
      id={`bank-account-card-${account.id}`}
      data-ui-v2=""
      className={cn(
        'group relative rounded-2xl border bg-[var(--color-bg-card)] shadow-[var(--card-shadow)] overflow-hidden transition-all duration-200 hover:border-[var(--color-border-strong)] hover:shadow-[var(--card-shadow-elevated)] flex flex-col justify-between',
        isOverdrawn
          ? 'border-[var(--color-negative-border)]'
          : 'border-[var(--color-border-default)]',
        isArchived && 'opacity-65'
      )}
    >
      {/* Subtle institution hairline top band (theme-safe in light & dark) */}
      <div
        className="h-[3px] w-full"
        style={{
          background: isOverdrawn
            ? 'var(--color-negative)'
            : `linear-gradient(90deg, ${topAccentColor} 0%, transparent 92%)`,
          opacity: isArchived ? 0.35 : 0.9,
        }}
      />

      {/* Very delicate ambient corner wash from institution color */}
      {!isArchived && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-14 -right-14 w-36 h-36 rounded-full blur-3xl opacity-[0.07]"
          style={{ backgroundColor: topAccentColor }}
        />
      )}

      <div className="relative z-10 p-5 flex flex-col gap-4 h-full">
        {/* Header: Emblem, Instrument Title & Context Menu */}
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex items-start gap-3 min-w-0 cursor-pointer"
            onClick={() => onViewDetails && onViewDetails(account)}
            title="View account details & average balance"
          >
            <BankBrandBadge
              bankName={account.bankName}
              institutionName={institutionLabel}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-base font-semibold text-[var(--color-text-primary)] tracking-tight font-serif truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                  {displayName}
                </h3>
              </div>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 truncate">
                <span className="font-medium text-[var(--color-text-secondary)]">
                  {institutionLabel}
                </span>
                <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                <span>{accountTypeLabel}</span>
                {isInactive && (
                  <>
                    <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-warning)] font-semibold">Inactive</span>
                  </>
                )}
                {isArchived && (
                  <>
                    <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-text-dim)] font-semibold">Closed</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {renderMenu()}
        </div>

        {/* Balance Display */}
        <div className="pt-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
              {isOverdrawn ? 'Overdrawn Liability' : 'Available Balance'}
            </span>
            <span className="font-mono text-[11px] tracking-widest text-[var(--color-text-secondary)] tabular-nums">
              {maskedNumber}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <MoneyDisplay
              amount={account.balance}
              size="xl"
              className={cn(
                'font-serif af-display-num',
                isOverdrawn ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
              )}
            />
            {isOverdrawn && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-negative)]">
                <AlertTriangle className="w-3.5 h-3.5" />
                Overdraft
              </span>
            )}
          </div>
        </div>

        {/* Conditional Compliance / Lien Strip (unboxed, hairline-separated) */}
        {(avgStatus.monitoringEnabled || ipoBlockedAmount > 0) && (
          <div className="space-y-1.5 pt-3 border-t border-[var(--color-divider)] text-xs">
            {avgStatus.monitoringEnabled && avgStatus.status === 'maintained' && (
              <button
                type="button"
                onClick={() => onViewDetails && onViewDetails(account)}
                className="w-full flex items-center justify-between gap-2 text-left text-[var(--color-positive)] hover:opacity-80 transition-opacity cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{avgStatus.period === 'quarterly' ? 'QAB' : 'MAB'} Maintained</span>
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                  {formatRupee(avgStatus.actualAmount)} / {formatRupee(avgStatus.requiredAmount)}
                </span>
              </button>
            )}

            {avgStatus.monitoringEnabled && avgStatus.status === 'deficit' && (
              <button
                type="button"
                onClick={() => onViewDetails && onViewDetails(account)}
                className="w-full flex flex-col gap-0.5 text-left rounded-lg px-2.5 py-2 bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[var(--color-warning)] hover:brightness-105 transition-all cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{avgStatus.period === 'quarterly' ? 'QAB' : 'MAB'} Below Requirement</span>
                  </span>
                  <span className="text-[11px] tabular-nums">
                    -{formatRupee(avgStatus.deficit)}
                  </span>
                </div>
                <span className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                  Req. {formatRupee(avgStatus.requiredAmount)} · Logged {formatRupee(avgStatus.actualAmount)}
                </span>
              </button>
            )}

            {avgStatus.monitoringEnabled &&
              avgStatus.status !== 'maintained' &&
              avgStatus.status !== 'deficit' &&
              avgStatus.requiredAmount === 0 && (
                <button
                  type="button"
                  onClick={() => onViewDetails && onViewDetails(account)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-accent-primary)] hover:opacity-80 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Zero-balance · No minimum balance required</span>
                </button>
              )}

            {ipoBlockedAmount > 0 && (
              <div className="flex items-center justify-between gap-2 text-[var(--color-accent-primary)] pt-0.5">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>IPO ASBA Lien: {formatRupee(ipoBlockedAmount)}</span>
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                  Total {formatRupee(Number(account.balance || 0) + ipoBlockedAmount)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Metadata & Direct Actions Footer */}
        <div className="mt-auto pt-3 border-t border-[var(--color-divider)] space-y-3">
          {(account.ifscCode || account.hasDebitCard || account.closureDate) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
              {account.ifscCode && (
                <span className="font-mono tracking-wide text-[var(--color-text-secondary)]">
                  IFSC {account.ifscCode}
                </span>
              )}
              {account.ifscCode && account.hasDebitCard && (
                <span className="text-[var(--color-text-dim)]">·</span>
              )}
              {account.hasDebitCard && (
                <span className="inline-flex items-center gap-1 text-[var(--color-positive)] font-medium">
                  <CreditCard className="w-3 h-3" />
                  Debit Card
                </span>
              )}
              {account.closureDate && (
                <>
                  <span className="text-[var(--color-text-dim)]">·</span>
                  <span className="text-[var(--color-negative)]">
                    Closed {new Date(account.closureDate).toLocaleDateString('en-IN')}
                  </span>
                </>
              )}
            </div>
          )}

          {account.notes && (
            <p className="text-xs text-[var(--color-text-muted)] italic line-clamp-2">
              {account.notes}
            </p>
          )}

          {/* Differentiated Contextual Actions */}
          <div className="flex items-center gap-2">
            <button
              id={`btn-transfer-${account.id}`}
              type="button"
              onClick={() => onTransfer(account)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-accent-primary)] hover:brightness-110 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              title="Transfer from or to this account"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Transfer</span>
            </button>

            <button
              id={`btn-adjust-${account.id}`}
              type="button"
              onClick={() => onUpdateBalance(account)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              title="Update balance"
            >
              <Edit3 className="w-3.5 h-3.5 shrink-0" />
              <span>Update</span>
            </button>

            {onViewDetails && (
              <button
                id={`btn-details-${account.id}`}
                type="button"
                onClick={() => onViewDetails(account)}
                className="inline-flex items-center justify-center gap-1 px-3 min-h-[40px] rounded-xl text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                title="View details and average balance logs"
              >
                <span>Details</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
