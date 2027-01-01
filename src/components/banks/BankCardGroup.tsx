import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { Bank, BankAccount, FixedDepositAccount } from '../../types';
import { BankAccountCard, BankAccountCardVariant } from './BankAccountCard';
import { FixedDepositCard } from './FixedDepositCard';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { BankBrandBadge } from '../brand/BankBrandBadge';

interface BankCardGroupProps {
  bank?: Bank;
  accounts: BankAccount[];
  fixedDeposits: FixedDepositAccount[];
  accountVariant?: BankAccountCardVariant;
  onUpdateBalance: (account: BankAccount) => void;
  onTransfer: (account: BankAccount) => void;
  onCloseAccount: (account: BankAccount) => void;
  onArchiveAccountToggle: (account: BankAccount) => void;
  onDeactivateAccount?: (account: BankAccount) => void;
  onReactivateAccount?: (account: BankAccount) => void;
  onReopenAccount?: (account: BankAccount) => void;
  onDeleteAccount?: (account: BankAccount) => void;
  onPurgeAccount?: (account: BankAccount) => void;
  onEditAccount?: (account: BankAccount) => void;
  onViewDetails?: (account: BankAccount) => void;
  onFDActionClick: (fd: FixedDepositAccount, action: 'withdraw' | 'renew' | 'close') => void;
  onFDEdit: (fd: FixedDepositAccount) => void;
  onFDArchiveToggle: (fd: FixedDepositAccount) => void;
  onDeleteFD?: (fd: FixedDepositAccount) => void;
  onAddAccountToBank: (bankId?: string) => void;
}

export const BankCardGroup: React.FC<BankCardGroupProps> = ({
  bank,
  accounts,
  fixedDeposits,
  accountVariant = 'card',
  onUpdateBalance,
  onTransfer,
  onCloseAccount,
  onArchiveAccountToggle,
  onDeactivateAccount,
  onReactivateAccount,
  onReopenAccount,
  onDeleteAccount,
  onPurgeAccount,
  onEditAccount,
  onViewDetails,
  onFDActionClick,
  onFDEdit,
  onFDArchiveToggle,
  onDeleteFD,
  onAddAccountToBank,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const bankName =
    bank?.name || accounts[0]?.institutionName || accounts[0]?.bankName || 'Other Institutions';
  const totalAccountBalance = accounts.reduce((sum, a) => sum + Number(a.balance || 0), 0);
  const totalFDBalance = fixedDeposits.reduce(
    (sum, f) =>
      sum +
      Number(
        typeof f.estimatedCurrentValue === 'number'
          ? f.estimatedCurrentValue
          : f.principal || f.balance || 0
      ),
    0
  );
  const totalBankPosition = totalAccountBalance + totalFDBalance;

  return (
    <section
      id={`bank-group-${bank?.id || 'other'}`}
      data-ui-v2=""
      className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-elevated)] shadow-[var(--card-shadow)] overflow-hidden"
    >
      {/* Editorial Institution Group Header */}
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsExpanded((prev) => !prev);
          }
        }}
        className="w-full px-3.5 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-3 cursor-pointer select-none hover:bg-[var(--color-bg-subtle)] transition-colors border-b border-[var(--color-divider)]"
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <BankBrandBadge bankName={bankName} institutionName={bankName} size="lg" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-base sm:text-xl font-semibold text-[var(--color-text-primary)] font-serif tracking-tight truncate">
                {bankName}
              </h2>
              {bank?.shortCode && (
                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.12em] text-[var(--color-text-dim)] shrink-0">
                  {bank.shortCode}
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-xs text-[var(--color-text-muted)] tabular-nums mt-0.5 truncate">
              {accounts.length} acct{accounts.length === 1 ? '' : 's'}
              {fixedDeposits.length > 0 && (
                <>
                  <span className="mx-1 text-[var(--color-text-dim)]">·</span>
                  <span className="text-[var(--color-positive)] font-medium">
                    {fixedDeposits.length} FD{fixedDeposits.length === 1 ? '' : 's'}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <div className="text-right">
            <span className="hidden sm:block text-[10px] uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
              Combined Position
            </span>
            <MoneyDisplay
              amount={totalBankPosition}
              size="lg"
              className={
                totalBankPosition < 0
                  ? 'text-[var(--color-negative)] font-serif af-tabular-num text-base sm:text-lg'
                  : 'text-[var(--color-text-primary)] font-serif af-tabular-num text-base sm:text-lg'
              }
            />
          </div>
          <span className="w-9 h-9 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] flex items-center justify-center text-[var(--color-text-secondary)]">
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div className="p-4 sm:p-6 space-y-6 bg-[var(--color-bg-card)]/40">
          {accounts.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                  Banking Instruments
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddAccountToBank(bank?.id);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap min-h-[36px] px-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Account</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {accounts.map((acc) => (
                  <BankAccountCard
                    key={acc.id}
                    account={acc}
                    variant={accountVariant}
                    onUpdateBalance={onUpdateBalance}
                    onTransfer={onTransfer}
                    onCloseAccount={onCloseAccount}
                    onArchiveToggle={onArchiveAccountToggle}
                    onDeactivateAccount={onDeactivateAccount}
                    onReactivateAccount={onReactivateAccount}
                    onReopenAccount={onReopenAccount}
                    onDeleteAccount={onDeleteAccount}
                    onPurgeAccount={onPurgeAccount}
                    onEditAccount={onEditAccount}
                    onViewDetails={onViewDetails}
                  />
                ))}
              </div>
            </div>
          )}

          {fixedDeposits.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[var(--color-divider)]">
              <div className="flex items-center justify-between gap-2 pt-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)]">
                  Fixed &amp; Term Deposit Certificates
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fixedDeposits.map((fd) => (
                  <FixedDepositCard
                    key={fd.id}
                    fd={fd}
                    onActionClick={onFDActionClick}
                    onEdit={onFDEdit}
                    onArchiveToggle={onFDArchiveToggle}
                    onDeleteFD={onDeleteFD}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
