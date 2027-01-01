import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Shield,
  Scale,
  AlertTriangle,
  CheckCircle2,
  Archive,
  Info,
} from 'lucide-react';
import {
  BankAccount,
  BankAccountType,
  AverageBalancePeriod,
  AverageBalanceSource,
} from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { BankSelector, BankSelectionResult } from './BankSelector';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { getBankStatusLabel, normalizeBankStatus } from '../../services/bankAccountLifecycleService';

interface EditBankAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount | null;
  onAccountUpdated?: (account: BankAccount) => void;
  onRequestLifecycleChange?: (account: BankAccount) => void;
}

export const EditBankAccountModal: React.FC<EditBankAccountModalProps> = ({
  isOpen,
  onClose,
  account,
  onAccountUpdated,
  onRequestLifecycleChange,
}) => {
  const { banks, updateBankAccount, addBank } = useFinancialData();

  const [bankName, setBankName] = useState<string>('');
  const [accountName, setAccountName] = useState<string>('');
  const [accountType, setAccountType] = useState<BankAccountType>('savings');
  const [balance, setBalance] = useState<string>('0');
  const [last4, setLast4] = useState<string>('');
  const [ifscCode, setIfscCode] = useState<string>('');
  const [hasDebitCard, setHasDebitCard] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const [avgMonitoringEnabled, setAvgMonitoringEnabled] = useState<boolean>(false);
  const [requiredAvgBalance, setRequiredAvgBalance] = useState<string>('0');
  const [minBalanceReq, setMinBalanceReq] = useState<string>('0');
  const [avgPeriod, setAvgPeriod] = useState<AverageBalancePeriod>('monthly');
  const [actualAvgBalance, setActualAvgBalance] = useState<string>('');
  const [avgSource, setAvgSource] = useState<AverageBalanceSource>('manual');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'general' | 'average_balance'>('general');

  useEffect(() => {
    if (account) {
      setBankName(account.bankName || account.institutionName || 'HDFC Bank');
      setAccountName(account.displayName || account.name || '');
      setAccountType((account.accountType as BankAccountType) || 'savings');
      setBalance(String(account.balance ?? 0));
      setLast4(
        account.last4 ||
          (account.accountNumberMasked ? account.accountNumberMasked.replace(/\D/g, '') : '')
      );
      setIfscCode(account.ifscCode || '');
      setHasDebitCard(account.hasDebitCard ?? true);
      setNotes(account.notes || '');

      const reqAmount = account.averageBalanceRequirement ?? account.requiredAverageBalance ?? 0;
      const minAmount = account.minimumBalanceRequirement ?? 0;
      setAvgMonitoringEnabled(Boolean(account.averageBalanceMonitoringEnabled || reqAmount > 0));
      setRequiredAvgBalance(String(reqAmount));
      setMinBalanceReq(String(minAmount));
      setAvgPeriod(account.averageBalancePeriod || 'monthly');
      setActualAvgBalance(
        account.actualAverageBalance !== undefined ? String(account.actualAverageBalance) : ''
      );
      setAvgSource(account.averageBalanceSource || 'manual');
      setError(null);
    }
  }, [account, isOpen]);

  if (!isOpen || !account) return null;

  const handleSelectBank = (result: BankSelectionResult) => {
    setBankName(result.name);
    if (result.defaultIfsc && !ifscCode) {
      setIfscCode(result.defaultIfsc);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const rawBal = balance.trim();
    const numBalance = rawBal === '' || rawBal === '-' ? 0 : parseFloat(rawBal);
    if (isNaN(numBalance)) {
      setError('Please enter a valid numeric balance');
      return;
    }

    if (!bankName.trim()) {
      setError('Please provide a bank or institution name');
      return;
    }

    const numReqAvg = parseFloat(requiredAvgBalance) || 0;
    const numMinReq = parseFloat(minBalanceReq) || 0;
    const numActualAvg = actualAvgBalance.trim() !== '' ? parseFloat(actualAvgBalance) : undefined;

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
          colorTheme: account.colorTheme || 'from-blue-700 to-indigo-900',
        });
      }

      const cleanLast4 = last4.replace(/\D/g, '').slice(-4);
      const masked = cleanLast4 ? `•••• ${cleanLast4}` : account.accountNumberMasked || '•••• ••••';

      const updates: Partial<BankAccount> = {
        bankId: targetBank.id,
        bankName: targetBank.name,
        institutionName: targetBank.name,
        name: accountName.trim() || `${targetBank.name} ${accountType.toUpperCase()} Account`,
        displayName: accountName.trim() || account.displayName || `${accountType.toUpperCase()} Account`,
        accountType,
        accountNumberMasked: masked,
        last4: cleanLast4 || undefined,
        balance: numBalance,
        ifscCode: ifscCode.trim().toUpperCase() || undefined,
        hasDebitCard,
        notes: notes.trim() || undefined,

        averageBalanceMonitoringEnabled: avgMonitoringEnabled,
        averageBalanceRequirement: numReqAvg,
        requiredAverageBalance: numReqAvg,
        minimumBalanceRequirement: numMinReq,
        averageBalancePeriod: avgPeriod,
        actualAverageBalance:
          numActualAvg !== undefined
            ? numActualAvg
            : avgMonitoringEnabled
            ? numBalance
            : undefined,
        averageBalanceSource: avgSource,
        lastAverageBalanceUpdate: new Date().toISOString(),
      };

      const updated = await updateBankAccount(account.id, updates);
      if (onAccountUpdated) onAccountUpdated(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to update bank account:', err);
      setError(err?.message || 'Failed to update bank account details');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-edit-bank-account"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] max-h-[92vh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              Account Configuration
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Edit Bank Account
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Update identity, balance, and MAB/QAB monitoring rules
            </p>
          </div>
          <button
            id="btn-close-edit-bank"
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Bar */}
        <div className="px-5 sm:px-6 pt-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className={cn(
                'flex-1 min-h-[38px] px-3 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap',
                activeTab === 'general'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              General Info
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('average_balance')}
              className={cn(
                'flex-1 min-h-[38px] px-3 rounded-lg font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap',
                activeTab === 'average_balance'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Scale className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Average Balance (MAB/QAB)</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-5 sm:mx-6 mt-3 p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] shrink-0">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {activeTab === 'general' && (
            <>
              <BankSelector
                selectedBankName={bankName}
                onSelectBank={handleSelectBank}
                label="Select Bank / Institution"
                maxHeight="max-h-40 sm:max-h-48"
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
                    Current Balance (₹)
                  </label>
                  <span
                    className={`text-[10px] ${
                      accountType === 'overdraft'
                        ? 'text-[var(--color-warning)]'
                        : 'text-[var(--color-text-dim)]'
                    }`}
                  >
                    {accountType === 'overdraft'
                      ? 'Negative balance = Overdraft Liability'
                      : 'Updates ledger balance directly'}
                  </span>
                </div>
                <FinancialAmountInput
                  id="input-edit-bank-balance"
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
                    IFSC Code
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] cursor-pointer select-none">
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[var(--color-positive)]" />
                    <span className="text-xs font-medium text-[var(--color-text-primary)]">
                      Debit Card Active
                    </span>
                  </div>
                  <input
                    id="checkbox-edit-has-debit-card"
                    type="checkbox"
                    checked={hasDebitCard}
                    onChange={(e) => setHasDebitCard(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--color-accent-primary)] cursor-pointer"
                  />
                </label>

                <button
                  id="btn-edit-toggle-status"
                  type="button"
                  onClick={() => {
                    if (onRequestLifecycleChange) {
                      onClose();
                      onRequestLifecycleChange(account);
                    }
                  }}
                  disabled={!onRequestLifecycleChange}
                  className="flex items-center justify-between p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer disabled:cursor-default text-left"
                >
                  <div className="flex items-center gap-2">
                    {normalizeBankStatus(account.status) === 'active' ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)]" />
                    ) : (
                      <Archive className="w-4 h-4 text-[var(--color-warning)]" />
                    )}
                    <span className="text-xs font-medium text-[var(--color-text-primary)]">
                      {getBankStatusLabel(account.status)}
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-[var(--color-accent-primary)]">
                    {onRequestLifecycleChange ? 'Manage →' : 'Use menu to change'}
                  </span>
                </button>
              </div>

              <div className="py-3 border-y border-[var(--color-divider)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[var(--color-text-primary)] block tabular-nums">
                    Avg. Balance Rule:{' '}
                    {parseFloat(requiredAvgBalance) > 0
                      ? `${formatRupee(parseFloat(requiredAvgBalance))} (${avgPeriod.toUpperCase()})`
                      : 'Zero Balance (No MAB)'}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    {avgMonitoringEnabled ? 'Monitoring enabled' : 'Monitoring disabled'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('average_balance')}
                  className="text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer whitespace-nowrap"
                >
                  Configure →
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                  Notes / Purpose
                </label>
                <input
                  id="input-edit-bank-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Primary salary account and emergency buffer"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
            </>
          )}

          {activeTab === 'average_balance' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Scale className="w-5 h-5 text-[var(--color-accent-primary)] shrink-0" />
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
                      Average Balance Monitoring
                    </h4>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      Track Monthly (MAB) or Quarterly (QAB) requirements
                    </p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={avgMonitoringEnabled}
                    onChange={(e) => setAvgMonitoringEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[var(--color-border-strong)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--color-accent-primary)]" />
                </label>
              </div>

              {avgMonitoringEnabled ? (
                <>
                  <div className="p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-divider)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                          Zero-Balance Account
                        </span>
                        <span className="text-[11px] text-[var(--color-text-muted)]">
                          No minimum balance required
                        </span>
                      </div>
                      <button
                        id="btn-toggle-zero-balance"
                        type="button"
                        onClick={() =>
                          setRequiredAvgBalance(parseFloat(requiredAvgBalance) === 0 ? '10000' : '0')
                        }
                        className={cn(
                          'px-3 min-h-[34px] rounded-lg text-xs font-semibold transition-colors cursor-pointer border',
                          parseFloat(requiredAvgBalance) === 0
                            ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                            : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]'
                        )}
                      >
                        {parseFloat(requiredAvgBalance) === 0 ? 'Zero-Balance On' : 'Set Zero-Balance'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: '₹0', value: '0' },
                        { label: '₹2,000', value: '2000' },
                        { label: '₹5,000', value: '5000' },
                        { label: '₹10,000', value: '10000' },
                        { label: '₹25,000', value: '25000' },
                      ].map((chip) => (
                        <button
                          key={chip.value}
                          type="button"
                          onClick={() => setRequiredAvgBalance(chip.value)}
                          className={cn(
                            'px-2.5 min-h-[32px] rounded-lg text-xs font-medium cursor-pointer border tabular-nums',
                            requiredAvgBalance === chip.value
                              ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                              : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]'
                          )}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <SelectField
                      label="Average Balance Period"
                      value={avgPeriod}
                      onChange={(val) => setAvgPeriod(val as AverageBalancePeriod)}
                      options={[
                        { value: 'monthly', label: 'Monthly Average (MAB)', sublabel: 'Calendar month basis', badge: 'MAB', badgeColor: 'blue' },
                        { value: 'quarterly', label: 'Quarterly Average (QAB)', sublabel: 'Calendar quarter basis', badge: 'QAB', badgeColor: 'purple' },
                      ]}
                    />

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                        Required Average (₹)
                      </label>
                      <input
                        id="input-edit-required-avg-balance"
                        type="number"
                        min="0"
                        step="100"
                        value={requiredAvgBalance}
                        onChange={(e) => setRequiredAvgBalance(e.target.value)}
                        placeholder="0 for zero-balance"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                        Minimum Threshold (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        value={minBalanceReq}
                        onChange={(e) => setMinBalanceReq(e.target.value)}
                        placeholder="e.g. 5000"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                        Actual Average (₹)
                      </label>
                      <input
                        type="number"
                        step="100"
                        value={actualAvgBalance}
                        onChange={(e) => {
                          setActualAvgBalance(e.target.value);
                          setAvgSource('manual');
                        }}
                        placeholder={`Current: ${formatRupee(Number(balance || 0))}`}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                      />
                    </div>
                  </div>

                  <div className="py-2.5 border-y border-[var(--color-divider)] text-xs flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                      <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                      Source:{' '}
                      <strong className="text-[var(--color-text-primary)]">
                        {avgSource === 'manual' ? 'Manual Statement' : 'Calculated'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAvgSource(avgSource === 'manual' ? 'calculated' : 'manual')}
                      className="text-[var(--color-accent-primary)] font-semibold hover:underline cursor-pointer"
                    >
                      Switch to {avgSource === 'manual' ? 'Calculated' : 'Manual'}
                    </button>
                  </div>

                  {parseFloat(requiredAvgBalance) > 0 && (
                    <div
                      className={cn(
                        'p-3.5 rounded-xl border text-xs',
                        (parseFloat(actualAvgBalance) || parseFloat(balance) || 0) >=
                          parseFloat(requiredAvgBalance)
                          ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                          : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                      )}
                    >
                      <div className="flex items-center gap-2 font-semibold mb-1">
                        {(parseFloat(actualAvgBalance) || parseFloat(balance) || 0) >=
                        parseFloat(requiredAvgBalance) ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        )}
                        <span>
                          {(parseFloat(actualAvgBalance) || parseFloat(balance) || 0) >=
                          parseFloat(requiredAvgBalance)
                            ? 'Compliance Maintained'
                            : 'Below configured requirement'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-text-secondary)] tabular-nums">
                        {avgPeriod.toUpperCase()} Req. {formatRupee(parseFloat(requiredAvgBalance))} ·
                        Tracked {formatRupee(parseFloat(actualAvgBalance) || parseFloat(balance) || 0)}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-6 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] text-center text-xs text-[var(--color-text-muted)]">
                  Average balance monitoring is currently disabled for this account.
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="btn-save-edit-bank"
              type="submit"
              disabled={isSubmitting}
              className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
