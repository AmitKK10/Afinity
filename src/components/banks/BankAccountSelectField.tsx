import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Landmark, Search, X, Check, ChevronDown, AlertCircle } from 'lucide-react';
import { BankAccount } from '../../types';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export interface BankAccountSelectFieldProps {
  id?: string;
  label?: string;
  required?: boolean;
  error?: string;
  placeholder?: string;
  value?: string;
  bankAccounts: BankAccount[];
  onChange: (bankAccountId: string, selectedAccount?: BankAccount) => void;
  minRequiredBalance?: number;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  helperText?: string;
}

const TYPE_LABELS: Record<string, string> = {
  salary: 'Salary',
  current: 'Current',
  overdraft: 'Overdraft',
  savings: 'Savings',
};

export const BankAccountSelectField: React.FC<BankAccountSelectFieldProps> = ({
  id,
  label = 'Deduction Bank Account',
  required = false,
  error,
  placeholder = 'Select Bank Account',
  value,
  bankAccounts,
  onChange,
  minRequiredBalance,
  disabled = false,
  className,
  triggerClassName,
  helperText,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('all');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeAccounts = useMemo(
    () => bankAccounts.filter((b) => (b.status || 'active').toLowerCase() === 'active'),
    [bankAccounts]
  );

  const selectedAccount = useMemo(
    () => activeAccounts.find((b) => b.id === value) || bankAccounts.find((b) => b.id === value),
    [activeAccounts, bankAccounts, value]
  );

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
      setSelectedTypeFilter('all');
      setTimeout(() => searchInputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const filteredAccounts = useMemo(() => {
    let list = activeAccounts;
    if (selectedTypeFilter !== 'all') {
      list = list.filter((b) => (b.accountType || 'savings').toLowerCase() === selectedTypeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter((b) => {
        const name = (b.displayName || b.name || '').toLowerCase();
        const bank = (b.institutionName || b.bankName || '').toLowerCase();
        const masked = (b.accountNumberMasked || b.last4 || '').toLowerCase();
        const type = (b.accountType || '').toLowerCase();
        return name.includes(q) || bank.includes(q) || masked.includes(q) || type.includes(q);
      });
    }
    return list;
  }, [activeAccounts, selectedTypeFilter, searchQuery]);

  const availableTypes = useMemo(() => {
    const types = new Set<string>();
    activeAccounts.forEach((b) => {
      if (b.accountType) types.add(b.accountType.toLowerCase());
    });
    return Array.from(types);
  }, [activeAccounts]);

  const isSelectedSufficient =
    selectedAccount && minRequiredBalance && minRequiredBalance > 0
      ? Number(selectedAccount.balance || 0) >= minRequiredBalance
      : true;

  return (
    <div className={cn('space-y-1.5', className)} data-ui-v2="">
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={id}
            className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]"
          >
            {label} {required && <span className="text-[var(--color-negative)]">*</span>}
          </label>
          {selectedAccount && (
            <span className="text-[11px] font-mono text-[var(--color-text-muted)] tabular-nums">
              Bal:{' '}
              <strong
                className={
                  Number(selectedAccount.balance || 0) < 0
                    ? 'text-[var(--color-negative)]'
                    : 'text-[var(--color-positive)]'
                }
              >
                {formatRupee(selectedAccount.balance || 0)}
              </strong>
            </span>
          )}
        </div>
      )}

      <button
        id={id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen(true)}
        className={cn(
          'w-full text-left p-2.5 sm:p-3 rounded-xl border transition-colors flex items-center justify-between gap-3 cursor-pointer focus:outline-none',
          disabled
            ? 'opacity-50 cursor-not-allowed bg-[var(--color-bg-subtle)] border-[var(--color-border-default)]'
            : error
            ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)] text-[var(--color-text-primary)]'
            : 'bg-[var(--color-bg-input)] hover:border-[var(--color-border-strong)] border-[var(--color-border-default)] text-[var(--color-text-primary)] focus:border-[var(--color-accent-primary)]',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {selectedAccount ? (
            <>
              <BankBrandBadge
                bankName={selectedAccount.bankName}
                institutionName={
                  selectedAccount.institutionName || selectedAccount.displayName || selectedAccount.name
                }
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                  {selectedAccount.displayName || selectedAccount.name}
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                  {selectedAccount.institutionName || selectedAccount.bankName || 'Bank'}
                  <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                  <span>
                    {TYPE_LABELS[(selectedAccount.accountType || 'savings').toLowerCase()] || 'Savings'}
                  </span>
                  <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                  <span className="font-mono tabular-nums">
                    {selectedAccount.accountNumberMasked ||
                      (selectedAccount.last4 ? `•••• ${selectedAccount.last4}` : '••••')}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-text-muted)] shrink-0">
                <Landmark className="w-4 h-4" />
              </div>
              <span className="text-xs sm:text-sm text-[var(--color-text-muted)]">{placeholder}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedAccount && minRequiredBalance && minRequiredBalance > 0 && !isSelectedSufficient && (
            <span className="text-[10px] font-semibold text-[var(--color-warning)] hidden sm:inline">
              Low balance
            </span>
          )}
          <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)]" />
        </div>
      </button>

      {error && <p className="text-[11px] text-[var(--color-negative)]">{error}</p>}
      {helperText && !error && <p className="text-[10px] text-[var(--color-text-dim)]">{helperText}</p>}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            />

            <motion.div
              data-ui-v2=""
              initial={{ opacity: 0, y: 32, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 32, scale: 0.97 }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="relative w-full max-w-lg bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] rounded-t-2xl sm:rounded-2xl shadow-[var(--card-shadow-elevated)] overflow-hidden z-10 max-h-[85vh] flex flex-col"
            >
              <div className="p-4 sm:p-5 border-b border-[var(--color-divider)] flex items-center justify-between gap-3 shrink-0">
                <div>
                  <h3 className="text-lg font-semibold text-[var(--color-text-primary)] font-serif">
                    Select Bank Account
                  </h3>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Choose an active institution account
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 border-b border-[var(--color-divider)] space-y-2.5 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)]" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search bank name, nickname, or last 4 digits..."
                    className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {availableTypes.length > 1 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setSelectedTypeFilter('all')}
                      className={cn(
                        'px-2.5 min-h-[32px] rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap border',
                        selectedTypeFilter === 'all'
                          ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]'
                      )}
                    >
                      All ({activeAccounts.length})
                    </button>
                    {availableTypes.map((t) => {
                      const count = activeAccounts.filter(
                        (b) => (b.accountType || 'savings').toLowerCase() === t
                      ).length;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setSelectedTypeFilter(t)}
                          className={cn(
                            'px-2.5 min-h-[32px] rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap border',
                            selectedTypeFilter === t
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                              : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]'
                          )}
                        >
                          {TYPE_LABELS[t] || t} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="overflow-y-auto divide-y divide-[var(--color-divider)] flex-1 max-h-[50vh] overscroll-contain px-2 py-1">
                {filteredAccounts.length === 0 ? (
                  <div className="py-10 px-4 text-center">
                    <Landmark className="w-6 h-6 text-[var(--color-text-dim)] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                      No bank accounts found
                    </p>
                    <p className="text-xs text-[var(--color-text-muted)] mt-1">
                      {searchQuery
                        ? `No account matches "${searchQuery}".`
                        : 'No active bank accounts available.'}
                    </p>
                  </div>
                ) : (
                  filteredAccounts.map((account) => {
                    const isSelected = account.id === value;
                    const isSufficient =
                      minRequiredBalance && minRequiredBalance > 0
                        ? Number(account.balance || 0) >= minRequiredBalance
                        : true;

                    return (
                      <button
                        key={account.id}
                        type="button"
                        onClick={() => {
                          onChange(account.id, account);
                          setIsOpen(false);
                        }}
                        className={cn(
                          'w-full text-left p-3.5 rounded-xl transition-colors flex items-center justify-between gap-3 cursor-pointer',
                          isSelected
                            ? 'bg-[var(--color-accent-primary-soft)]'
                            : 'hover:bg-[var(--color-bg-subtle)]'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <BankBrandBadge
                            bankName={account.bankName}
                            institutionName={
                              account.institutionName || account.displayName || account.name
                            }
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                              {account.displayName || account.name}
                            </div>
                            <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                              {account.institutionName || account.bankName || 'Bank'}
                              <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                              <span>{TYPE_LABELS[(account.accountType || 'savings').toLowerCase()] || 'Savings'}</span>
                              <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                              <span className="font-mono tabular-nums">
                                {account.accountNumberMasked ||
                                  (account.last4 ? `•••• ${account.last4}` : '••••')}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs">
                              <span className="text-[var(--color-text-dim)]">Balance</span>
                              <span
                                className={cn(
                                  'font-mono font-semibold tabular-nums',
                                  Number(account.balance || 0) < 0
                                    ? 'text-[var(--color-negative)]'
                                    : 'text-[var(--color-positive)]'
                                )}
                              >
                                {formatRupee(account.balance || 0)}
                              </span>
                              {minRequiredBalance && minRequiredBalance > 0 && !isSufficient && (
                                <span className="text-[10px] text-[var(--color-warning)] inline-flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3" />
                                  Below {formatRupee(minRequiredBalance)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isSelected ? (
                            <div className="w-5 h-5 rounded-full bg-[var(--color-accent-primary)] text-white flex items-center justify-center">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </div>
                          ) : (
                            <div className="w-5 h-5 rounded-full border border-[var(--color-border-strong)]" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="px-5 py-3 border-t border-[var(--color-divider)] flex items-center justify-between gap-3 shrink-0">
                <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                  {activeAccounts.length} active account{activeAccounts.length === 1 ? '' : 's'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="af-btn-secondary px-4 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
