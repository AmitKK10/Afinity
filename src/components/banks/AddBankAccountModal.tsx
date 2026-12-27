import React, { useState } from 'react';
import { X, CreditCard, Shield } from 'lucide-react';
import { BankAccount, BankAccountType } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { BankSelector, BankSelectionResult } from './BankSelector';

interface AddBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultBankId?: string;
  onAccountCreated?: (account: BankAccount) => void;
}

export const AddBankAccountModal: React.FC<AddBankAccountModalProps> = ({
  isOpen,
  onClose,
  onAccountCreated,
}) => {
  const { banks, addBankAccount, addBank } = useFinancialData();

  const [bankName, setBankName] = useState<string>('HDFC Bank');
  const [accountName, setAccountName] = useState<string>('');
  const [accountType, setAccountType] = useState<BankAccountType>('savings');
  const [balance, setBalance] = useState<string>('0');
  const [last4, setLast4] = useState<string>('');
  const [ifscCode, setIfscCode] = useState<string>('HDFC0000001');
  const [hasDebitCard, setHasDebitCard] = useState<boolean>(true);
  const [colorTheme] = useState<string>('from-blue-700 to-indigo-900');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectBank = (result: BankSelectionResult) => {
    setBankName(result.name);
    if (result.defaultIfsc) {
      setIfscCode(result.defaultIfsc);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawBal = balance.trim();
    const numBalance = rawBal === '' || rawBal === '-' ? 0 : parseFloat(rawBal);
    if (isNaN(numBalance)) {
      setError('Please enter a valid numeric opening balance');
      return;
    }

    if (!bankName.trim()) {
      setError('Please provide a bank or institution name');
      return;
    }

    setIsSubmitting(true);
    try {
      let targetBank = banks.find(
        (b) => b.name.toLowerCase() === bankName.trim().toLowerCase()
      );

      if (!targetBank) {
        targetBank = await addBank({
          name: bankName.trim(),
          displayName: bankName.trim(),
          status: 'active',
          colorTheme,
        });
      }

      const cleanLast4 = last4.replace(/\D/g, '').slice(-4);
      const masked = cleanLast4 ? `•••• ${cleanLast4}` : '•••• ••••';

      const newAccount = await addBankAccount({
        bankId: targetBank.id,
        bankName: targetBank.name,
        name: accountName.trim() || `${bankName} ${accountType.toUpperCase()} Account`,
        displayName:
          accountName.trim() ||
          `${accountType.charAt(0).toUpperCase() + accountType.slice(1)} Account`,
        institutionName: targetBank.name,
        category: 'bank',
        accountType,
        accountNumberMasked: masked,
        last4: cleanLast4 || undefined,
        balance: numBalance,
        openingBalance: numBalance,
        openingDate: new Date().toISOString().split('T')[0],
        currency: 'INR',
        status: 'active',
        ifscCode: ifscCode.trim().toUpperCase() || undefined,
        hasDebitCard,
        colorTheme,
        notes: notes.trim() || undefined,
      });

      if (onAccountCreated) onAccountCreated(newAccount);
      onClose();
    } catch (err: any) {
      console.error('Failed to create bank account:', err);
      setError(err?.message || 'Failed to create bank account');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-add-bank-account"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] max-h-[92vh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              New Banking Instrument
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Add Bank Account
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Savings, salary, current, or overdraft facility
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1"
        >
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)]">
              {error}
            </div>
          )}

          <BankSelector
            selectedBankName={bankName}
            onSelectBank={handleSelectBank}
            label="Select Bank / Financial Institution"
            maxHeight="max-h-48 sm:max-h-56"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Account Nickname
              </label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="e.g. Primary Salary"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>

            <div>
              <SelectField
                label="Account Type"
                value={accountType}
                onChange={(val) => setAccountType(val as BankAccountType)}
                options={[
                  { value: 'savings', label: 'Savings Account', sublabel: 'Standard personal savings', badge: 'Savings', badgeColor: 'blue' },
                  { value: 'salary', label: 'Salary Account', sublabel: 'Corporate salary credits', badge: 'Salary', badgeColor: 'emerald' },
                  { value: 'current', label: 'Current Account', sublabel: 'Business / High-frequency', badge: 'Current', badgeColor: 'purple' },
                  { value: 'overdraft', label: 'Overdraft Account', sublabel: 'OD limit / Credit line', badge: 'OD/Line', badgeColor: 'amber' },
                ]}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Current / Opening Balance (₹)
              </label>
              <span
                className={`text-[10px] ${
                  accountType === 'overdraft'
                    ? 'text-[var(--color-warning)]'
                    : 'text-[var(--color-text-dim)]'
                }`}
              >
                {accountType === 'overdraft'
                  ? 'Negative = overdraft liability'
                  : 'Negative values supported'}
              </span>
            </div>
            <FinancialAmountInput
              id="input-bank-opening-balance"
              value={balance}
              onChange={setBalance}
              allowNegative={true}
              placeholder="0"
              currencySymbol="₹"
              inputClassName="text-base font-semibold border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                  Last 4 Digits
                </label>
                <span className="text-[10px] text-[var(--color-positive)] inline-flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Masked
                </span>
              </div>
              <input
                type="text"
                maxLength={4}
                value={last4}
                onChange={(e) => setLast4(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                IFSC Code (Optional)
              </label>
              <input
                type="text"
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                placeholder="e.g. HDFC0001234"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono uppercase placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] cursor-pointer select-none">
            <div className="flex items-center gap-2.5">
              <CreditCard className="w-4 h-4 text-[var(--color-positive)]" />
              <span className="text-xs font-medium text-[var(--color-text-primary)]">
                Active debit card attached
              </span>
            </div>
            <input
              type="checkbox"
              checked={hasDebitCard}
              onChange={(e) => setHasDebitCard(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer"
            />
          </label>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Notes / Purpose (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Utility bills and EMI mandates"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          <div className="pt-4 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Save Bank Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
