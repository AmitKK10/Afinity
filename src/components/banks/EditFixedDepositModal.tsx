import React, { useState, useEffect, useMemo } from 'react';
import { X, RefreshCw, Info, FileText } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FixedDepositAccount, FDInterestType, FDStatus } from '../../types';
import {
  calculateFDEstimatedMaturity,
  calculateAccruedFDValue,
  getDaysToMaturity,
} from '../../services/calculations';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { BankSelector } from './BankSelector';

interface EditFixedDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  fd: FixedDepositAccount | null;
  onSuccess?: (message: string) => void;
}

export const EditFixedDepositModal: React.FC<EditFixedDepositModalProps> = ({
  isOpen,
  onClose,
  fd,
  onSuccess,
}) => {
  const { banks, bankAccounts, updateFixedDeposit, addBank } = useFinancialData();

  const [bankName, setBankName] = useState<string>('');
  const [linkedAccountId, setLinkedAccountId] = useState<string>('');
  const [fdName, setFdName] = useState<string>('');
  const [certificateNumber, setCertificateNumber] = useState<string>('');
  const [principal, setPrincipal] = useState<string>('');
  const [interestRate, setInterestRate] = useState<string>('');
  const [interestType, setInterestType] = useState<FDInterestType>('compound_quarterly');
  const [startDate, setStartDate] = useState<string>('');
  const [maturityDate, setMaturityDate] = useState<string>('');
  const [autoRenew, setAutoRenew] = useState<boolean>(false);
  const [fdStatus, setFdStatus] = useState<FDStatus>('active');
  const [isCustomMaturity, setIsCustomMaturity] = useState<boolean>(false);
  const [customMaturityAmount, setCustomMaturityAmount] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!fd || !isOpen) return;

    setBankName(fd.institutionName || fd.bankName || 'State Bank of India');
    setLinkedAccountId(fd.linkedAccountId || '');
    setFdName(fd.displayName || fd.name || '');
    setCertificateNumber(fd.accountNumberMasked || '');
    setPrincipal(String(fd.principal || fd.balance || ''));
    setInterestRate(String(fd.interestRate || '7.10'));
    setInterestType(fd.interestType || 'compound_quarterly');
    setStartDate(fd.startDate || new Date().toISOString().split('T')[0]);
    setMaturityDate(fd.maturityDate || '');
    setAutoRenew(!!fd.autoRenew);
    setFdStatus(fd.fdStatus || 'active');
    setNotes(fd.notes || '');

    if (fd.maturityAmount) {
      setCustomMaturityAmount(String(fd.maturityAmount));
      setIsCustomMaturity(true);
    } else {
      setIsCustomMaturity(false);
      setCustomMaturityAmount('');
    }
  }, [fd, isOpen]);

  const tenureInfo = useMemo(() => {
    if (!startDate || !maturityDate) return { totalDays: 0, totalYears: 1, label: '1 Year' };
    const start = new Date(startDate).getTime();
    const end = new Date(maturityDate).getTime();
    if (isNaN(start) || isNaN(end) || end <= start) {
      return { totalDays: 0, totalYears: 1, label: 'Invalid Date Range' };
    }
    const diffDays = Math.round((end - start) / (1000 * 60 * 60 * 24));
    const years = diffDays / 365.25;
    const months = Math.round(diffDays / 30.4);
    let label = `${diffDays} Days`;
    if (months >= 12) {
      label = `${(months / 12).toFixed(1).replace(/\.0$/, '')} Years (${diffDays}d)`;
    } else if (months > 0) {
      label = `${months} Months (${diffDays}d)`;
    }
    return { totalDays: diffDays, totalYears: years, label };
  }, [startDate, maturityDate]);

  const formulaCalculation = useMemo(
    () =>
      calculateFDEstimatedMaturity(
        parseFloat(principal) || 0,
        parseFloat(interestRate) || 0,
        tenureInfo.totalYears,
        interestType
      ),
    [principal, interestRate, tenureInfo.totalYears, interestType]
  );

  const effectiveMaturityAmount =
    isCustomMaturity && parseFloat(customMaturityAmount) > 0
      ? parseFloat(customMaturityAmount)
      : formulaCalculation.maturityAmount;

  const effectiveInterestEarned = Math.max(
    0,
    effectiveMaturityAmount - (parseFloat(principal) || 0)
  );

  const accruedValueToDate = useMemo(
    () =>
      calculateAccruedFDValue(
        parseFloat(principal) || 0,
        parseFloat(interestRate) || 0,
        startDate,
        maturityDate,
        interestType
      ),
    [principal, interestRate, startDate, maturityDate, interestType]
  );

  const maturityCountdown = useMemo(() => getDaysToMaturity(maturityDate), [maturityDate]);

  if (!isOpen || !fd) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numPrincipal = parseFloat(principal);
    const numRate = parseFloat(interestRate);

    if (isNaN(numPrincipal) || numPrincipal <= 0) {
      setError('Please enter a valid positive principal deposit amount');
      return;
    }
    if (isNaN(numRate) || numRate <= 0) {
      setError('Please enter a valid positive annual interest rate');
      return;
    }
    if (!maturityDate) {
      setError('Please select a valid maturity date');
      return;
    }

    setIsSubmitting(true);
    try {
      let targetBank = banks.find((b) => b.name.toLowerCase() === bankName.trim().toLowerCase());
      if (!targetBank && bankName.trim()) {
        targetBank = await addBank({
          name: bankName.trim(),
          displayName: bankName.trim(),
          status: 'active',
        });
      }

      await updateFixedDeposit(fd.id, {
        bankId: targetBank?.id || fd.bankId,
        bankName: bankName.trim() || fd.bankName,
        institutionName: bankName.trim() || fd.institutionName,
        linkedAccountId: linkedAccountId || undefined,
        name: fdName.trim() || `${bankName.trim()} FD`,
        displayName: fdName.trim() || `${bankName.trim()} FD`,
        accountNumberMasked:
          certificateNumber.trim() ||
          fd.accountNumberMasked ||
          `FD •••• ${Math.floor(1000 + Math.random() * 9000)}`,
        principal: numPrincipal,
        balance: numPrincipal,
        interestRate: numRate,
        interestType,
        startDate: startDate || undefined,
        maturityDate,
        maturityAmount: effectiveMaturityAmount,
        estimatedCurrentValue: accruedValueToDate,
        autoRenew,
        fdStatus,
        notes: notes.trim() || undefined,
      });

      onSuccess?.(`Updated Fixed Deposit (${fdName || bankName})`);
      onClose();
    } catch (err: any) {
      console.error('Failed to update fixed deposit:', err);
      setError(err?.message || 'Failed to update fixed deposit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-edit-fixed-deposit"
      data-ui-v2=""
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm p-0 sm:p-4 flex items-end sm:items-center justify-center"
    >
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)]">
              Certificate Maintenance
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Edit Fixed Deposit
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Modify terms, maturity dates, interest rates, and receipt payouts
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <BankSelector
            selectedBankName={bankName}
            onSelectBank={(res) => setBankName(res.name)}
            label="Bank / Financial Institution"
            maxHeight="max-h-40 sm:max-h-48"
          />

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Deposit Nickname / Goal
            </label>
            <input
              type="text"
              value={fdName}
              onChange={(e) => setFdName(e.target.value)}
              placeholder="e.g. 3-Year Emergency Lock-in"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Certificate #
              </label>
              <input
                type="text"
                value={certificateNumber}
                onChange={(e) => setCertificateNumber(e.target.value)}
                placeholder="e.g. FDR/2024/98421"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
              />
            </div>

            <SelectField
              label="Linked Payout Account"
              value={linkedAccountId}
              onChange={(val) => setLinkedAccountId(val)}
              showSearch={true}
              searchPlaceholder="Search bank account..."
              options={[
                { value: '', label: 'None / External Account', sublabel: 'No linked local account' },
                ...bankAccounts.map((acc) => ({
                  value: acc.id,
                  label: acc.institutionName || acc.bankName || acc.name,
                  sublabel: acc.displayName || acc.name,
                  badge: acc.accountNumberMasked || '••••',
                  badgeColor: 'blue' as const,
                  icon: (
                    <BankBrandBadge
                      bankName={acc.institutionName || acc.bankName || acc.name}
                      size="sm"
                      showIconOnly={true}
                    />
                  ),
                })),
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Principal Amount (₹) *
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-serif">
                  ₹
                </span>
                <input
                  type="number"
                  step="any"
                  value={principal}
                  onChange={(e) => setPrincipal(e.target.value)}
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-[var(--color-positive)]"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Annual Interest Rate (% p.a.) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  className="w-full pl-3.5 pr-8 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-[var(--color-positive)]"
                  required
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-semibold text-sm">
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Opening Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Maturity Date *
              </label>
              <input
                type="date"
                value={maturityDate}
                onChange={(e) => setMaturityDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
                required
              />
              <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] tabular-nums">
                <span className="truncate">{tenureInfo.label}</span>
                <span className="text-[var(--color-positive)] font-medium truncate ml-2">
                  {maturityCountdown.label}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <SelectField
              label="Compounding Frequency"
              value={interestType}
              onChange={(val) => setInterestType(val as FDInterestType)}
              options={[
                { value: 'compound_quarterly', label: 'Quarterly Compounded', sublabel: 'Standard Indian bank cumulative', badge: 'Standard', badgeColor: 'emerald' },
                { value: 'compound_monthly', label: 'Monthly Compounded', sublabel: 'Compounded every month', badge: 'Monthly', badgeColor: 'cyan' },
                { value: 'compound_annually', label: 'Annually Compounded', sublabel: 'Compounded once per year', badge: 'Annual', badgeColor: 'blue' },
                { value: 'payout', label: 'Regular Interest Payout', sublabel: 'Non-cumulative periodic payout', badge: 'Payout', badgeColor: 'amber' },
                { value: 'simple', label: 'Simple Interest', sublabel: 'Calculated without compounding', badge: 'Simple', badgeColor: 'slate' },
              ]}
            />

            <SelectField
              label="FD Status"
              value={fdStatus}
              onChange={(val) => setFdStatus(val as FDStatus)}
              options={[
                { value: 'active', label: 'Active & Compounding', sublabel: 'Currently accruing interest', badge: 'Active', badgeColor: 'emerald' },
                { value: 'matured', label: 'Matured', sublabel: 'Tenor completed', badge: 'Matured', badgeColor: 'cyan' },
                { value: 'closed', label: 'Closed / Liquidated', sublabel: 'Proceeds settled', badge: 'Closed', badgeColor: 'slate' },
                { value: 'premature_closed', label: 'Prematurely Broken', sublabel: 'Withdrawn before maturity', badge: 'Broken', badgeColor: 'rose' },
              ]}
            />
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] space-y-2.5">
            <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
              <div className="flex items-start gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                    Override with exact certificate maturity payout
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                    Match the exact payout printed on your deposit receipt
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isCustomMaturity}
                onChange={(e) => setIsCustomMaturity(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--color-accent-primary)] shrink-0 mt-0.5 cursor-pointer"
              />
            </label>

            {isCustomMaturity && (
              <div className="pt-2 border-t border-[var(--color-divider)]">
                <input
                  type="number"
                  step="any"
                  value={customMaturityAmount}
                  onChange={(e) => setCustomMaturityAmount(e.target.value)}
                  placeholder={String(Math.round(formulaCalculation.maturityAmount))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-positive-border)] space-y-3">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em]">
              <span className="text-[var(--color-positive)]">Performance Summary</span>
              <span className="text-[var(--color-text-muted)]">
                {isCustomMaturity ? 'Certificate Override' : 'Authoritative Formula'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 divide-x divide-[var(--color-divider)]">
              <div className="pr-2">
                <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block">
                  Interest
                </span>
                <MoneyDisplay
                  amount={effectiveInterestEarned}
                  size="md"
                  className="text-[var(--color-positive)] af-tabular-num"
                />
              </div>
              <div className="pl-3 sm:px-3">
                <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block">
                  At Maturity
                </span>
                <MoneyDisplay
                  amount={effectiveMaturityAmount}
                  size="lg"
                  className="text-[var(--color-text-primary)] font-serif af-tabular-num"
                />
              </div>
              <div className="col-span-2 sm:col-span-1 pt-2 sm:pt-0 sm:pl-3 border-t sm:border-t-0 border-[var(--color-divider)]">
                <span className="text-[10px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] block">
                  Accrued Today
                </span>
                <MoneyDisplay
                  amount={accruedValueToDate}
                  size="md"
                  className="text-[var(--color-accent-primary)] af-tabular-num"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] cursor-pointer select-none">
            <div className="flex items-center gap-2.5 min-w-0">
              <RefreshCw className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Auto-Renew on Maturity
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)]">
                  Flag certificate as auto-renewing
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={autoRenew}
              onChange={(e) => setAutoRenew(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--color-accent-primary)] shrink-0 ml-2 cursor-pointer"
            />
          </label>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Nominee details or tax-saver lock-in"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
            />
          </div>
        </form>

        <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0 bg-[var(--color-bg-modal)]">
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 min-h-[42px] rounded-xl bg-[var(--color-positive)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Fixed Deposit'}
          </button>
        </div>
      </div>
    </div>
  );
};
