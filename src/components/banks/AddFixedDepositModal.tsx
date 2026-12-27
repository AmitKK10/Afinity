import React, { useState, useMemo } from 'react';
import { X, RefreshCw, Info, Clock, Sparkles, FileText } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  calculateFDEstimatedMaturity,
  calculateAccruedFDValue,
  getDaysToMaturity,
} from '../../services/calculations';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { FDInterestType } from '../../types';
import { BankSelector } from './BankSelector';
import { cn } from '../../utils/cn';

interface AddFixedDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export const AddFixedDepositModal: React.FC<AddFixedDepositModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { banks, bankAccounts, addFixedDeposit, addBank } = useFinancialData();

  const [fdMode, setFdMode] = useState<'past_existing' | 'new_today'>('past_existing');
  const [bankName, setBankName] = useState<string>(banks[0]?.name || 'State Bank of India');
  const [linkedAccountId, setLinkedAccountId] = useState<string>(bankAccounts[0]?.id || '');
  const [fdName, setFdName] = useState<string>('');
  const [certificateNumber, setCertificateNumber] = useState<string>('');
  const [principal, setPrincipal] = useState<string>('50000');
  const [interestRate, setInterestRate] = useState<string>('7.10');
  const [interestType, setInterestType] = useState<FDInterestType>('compound_quarterly');

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [maturityDate, setMaturityDate] = useState<string>('');
  const [tenorMonths, setTenorMonths] = useState<number>(12);

  const [isCustomMaturity, setIsCustomMaturity] = useState<boolean>(false);
  const [customMaturityAmount, setCustomMaturityAmount] = useState<string>('');

  const [autoRenew, setAutoRenew] = useState<boolean>(false);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (fdMode === 'new_today') {
      const now = new Date();
      setStartDate(now.toISOString().split('T')[0]);
      const mat = new Date(now);
      mat.setMonth(mat.getMonth() + tenorMonths);
      setMaturityDate(mat.toISOString().split('T')[0]);
    } else if (!maturityDate || startDate === todayStr) {
      const oneYearAgo = new Date();
      oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
      setStartDate(oneYearAgo.toISOString().split('T')[0]);

      const twoYearsFuture = new Date();
      twoYearsFuture.setFullYear(twoYearsFuture.getFullYear() + 2);
      setMaturityDate(twoYearsFuture.toISOString().split('T')[0]);
    }
  }, [fdMode, tenorMonths]);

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

  if (!isOpen) return null;

  const handleQuickTenorSelect = (months: number) => {
    setTenorMonths(months);
    const start = new Date(startDate || new Date());
    const mat = new Date(start);
    mat.setMonth(mat.getMonth() + months);
    setMaturityDate(mat.toISOString().split('T')[0]);
  };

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
      setError('Please provide or select a valid maturity date');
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

      const generatedName = fdName.trim() || `${bankName.trim()} ${numRate}% FD`;
      const maskNumber = certificateNumber.trim()
        ? certificateNumber.startsWith('FD')
          ? certificateNumber
          : `FD •••• ${certificateNumber.slice(-4)}`
        : `FD •••• ${Math.floor(1000 + Math.random() * 9000)}`;

      await addFixedDeposit({
        bankId: targetBank?.id,
        bankName: bankName.trim(),
        linkedAccountId: linkedAccountId || undefined,
        name: generatedName,
        displayName: generatedName,
        institutionName: bankName.trim(),
        category: 'fd',
        accountNumberMasked: maskNumber,
        principal: numPrincipal,
        balance: numPrincipal,
        currency: 'INR',
        interestRate: numRate,
        interestType,
        startDate: startDate || undefined,
        maturityDate,
        maturityAmount: effectiveMaturityAmount,
        estimatedCurrentValue: accruedValueToDate,
        autoRenew,
        fdStatus: 'active',
        status: 'active',
        notes: notes.trim() || undefined,
      });

      onSuccess?.(`Added Fixed Deposit (${generatedName})`);
      onClose();
    } catch (err: any) {
      console.error('Failed to create fixed deposit:', err);
      setError(err?.message || 'Failed to create fixed deposit');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-add-fixed-deposit"
      data-ui-v2=""
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm p-0 sm:p-4 flex items-end sm:items-center justify-center"
    >
      <div className="relative w-full max-w-xl max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)]">
              Term Deposit Certificate
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Add Fixed Deposit
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Track existing deposits or record newly opened term deposits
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
          {/* Mode Toggle */}
          <div className="p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] grid grid-cols-2 gap-1 text-xs">
            <button
              type="button"
              onClick={() => setFdMode('past_existing')}
              className={cn(
                'min-h-[38px] px-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap',
                fdMode === 'past_existing'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-positive)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Existing / Past FD</span>
            </button>
            <button
              type="button"
              onClick={() => setFdMode('new_today')}
              className={cn(
                'min-h-[38px] px-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap',
                fdMode === 'new_today'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>New FD (Today)</span>
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <BankSelector
            selectedBankName={bankName}
            onSelectBank={(result) => setBankName(result.name)}
            label="Issuing Bank / Financial Institution"
            maxHeight="max-h-44 sm:max-h-52"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Deposit Nickname / Goal
              </label>
              <input
                type="text"
                value={fdName}
                onChange={(e) => setFdName(e.target.value)}
                placeholder="e.g. 3-Year Safe Reserve"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Certificate #
              </label>
              <input
                type="text"
                value={certificateNumber}
                onChange={(e) => setCertificateNumber(e.target.value)}
                placeholder="e.g. FDR/2026/9842"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
              />
            </div>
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
                  placeholder="50000"
                  className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono font-semibold text-sm tabular-nums focus:outline-none focus:border-[var(--color-positive)]"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                Interest Rate (% p.a.) *
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  placeholder="7.10"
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
                {fdMode === 'past_existing' ? 'Opening Date *' : 'Booking Date *'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-positive)]"
                required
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

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Quick Tenor Helper
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {[
                { label: '6M', months: 6 },
                { label: '1Y', months: 12 },
                { label: '2Y', months: 24 },
                { label: '3Y', months: 36 },
                { label: '5Y', months: 60 },
              ].map((t) => (
                <button
                  type="button"
                  key={t.months}
                  onClick={() => handleQuickTenorSelect(t.months)}
                  className={cn(
                    'min-h-[38px] text-xs rounded-xl font-semibold transition-colors cursor-pointer border',
                    tenorMonths === t.months
                      ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                      : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  +{t.label}
                </button>
              ))}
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

          {/* Custom Certificate Override */}
          <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] space-y-2.5">
            <label className="flex items-start justify-between gap-3 cursor-pointer select-none">
              <div className="flex items-start gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                    Override with exact certificate maturity payout
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                    Use the printed figure on your bank FD receipt
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={isCustomMaturity}
                onChange={(e) => {
                  setIsCustomMaturity(e.target.checked);
                  if (e.target.checked && !customMaturityAmount) {
                    setCustomMaturityAmount(String(Math.round(formulaCalculation.maturityAmount)));
                  }
                }}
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

          {/* Return Preview (editorial hairline certificate summary) */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-positive-border)] space-y-3">
            <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.12em]">
              <span className="text-[var(--color-positive)]">Projected Deposit Summary</span>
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
              {fdMode === 'past_existing' && (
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
              )}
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
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 5-Year 80C Tax Saver, Nominee details"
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
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="px-5 min-h-[42px] rounded-xl bg-[var(--color-positive)] text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSubmitting
              ? 'Saving...'
              : fdMode === 'past_existing'
              ? 'Track Existing FD'
              : 'Confirm & Save FD'}
          </button>
        </div>
      </div>
    </div>
  );
};
