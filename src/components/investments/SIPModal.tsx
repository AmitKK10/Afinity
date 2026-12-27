import React, { useState, useEffect } from 'react';
import { X, Calendar, AlertTriangle, Play, Square, Info } from 'lucide-react';
import { SIPRecord, AddSIPInput, UpdateSIPInput } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { BankAccountSelectField } from '../banks/BankAccountSelectField';
import { formatRupee } from '../../utils/formatters';
import { calculateNextSIPDeductionDate, formatDeductionDay } from '../../utils/sipDateUtils';
import { cn } from '../../utils/cn';

interface SIPModalProps {
  isOpen: boolean;
  onClose: () => void;
  sipToEdit?: SIPRecord | null;
  onSuccess?: (msg: string) => void;
}

const COMMON_MF_SUGGESTIONS = [
  'Parag Parikh Flexi Cap Fund Direct Growth',
  'UTI Nifty 50 Index Fund Direct Growth',
  'HDFC Mid-Cap Opportunities Direct Plan Growth',
];

export const SIPModal: React.FC<SIPModalProps> = ({
  isOpen,
  onClose,
  sipToEdit,
  onSuccess,
}) => {
  const { bankAccounts, addSIP, updateSIP } = useFinancialData();
  const isEditing = !!sipToEdit;

  const [fundName, setFundName] = useState('');
  const [amount, setAmount] = useState('5000');
  const [deductionDay, setDeductionDay] = useState('5');
  const [bankAccountId, setBankAccountId] = useState('');
  const [frequency, setFrequency] = useState<'monthly' | 'quarterly' | 'weekly'>('monthly');
  const [status, setStatus] = useState<'active' | 'stopped'>('active');
  const [category, setCategory] = useState('Equity Mutual Fund');
  const [platform, setPlatform] = useState('Groww');
  const [folioNumber, setFolioNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeBankAccounts = bankAccounts.filter(
    (b) => b.status !== 'archived' && b.status !== 'closed'
  );

  useEffect(() => {
    if (!isOpen) return;
    if (sipToEdit) {
      setFundName(sipToEdit.fundName || '');
      setAmount(String(sipToEdit.amount || 5000));
      setDeductionDay(String(sipToEdit.deductionDay || 5));
      setBankAccountId(sipToEdit.bankAccountId || '');
      setFrequency((sipToEdit.frequency as 'monthly' | 'quarterly' | 'weekly') || 'monthly');
      setStatus(sipToEdit.sipStatus || 'active');
      setCategory(sipToEdit.category || 'Equity Mutual Fund');
      setPlatform(sipToEdit.platform || 'Groww');
      setFolioNumber(sipToEdit.folioNumber || '');
      setNotes(sipToEdit.notes || '');
    } else {
      setFundName('');
      setAmount('5000');
      setDeductionDay('5');
      setBankAccountId(activeBankAccounts[0]?.id || '');
      setFrequency('monthly');
      setStatus('active');
      setCategory('Equity Mutual Fund');
      setPlatform('Groww');
      setFolioNumber('');
      setNotes('');
    }
    setError(null);
  }, [sipToEdit, isOpen]);

  if (!isOpen) return null;

  const numAmount = parseFloat(amount) || 0;
  const numDay = parseInt(deductionDay, 10) || 5;

  const calculatedNextDate = calculateNextSIPDeductionDate(
    numDay,
    frequency,
    status,
    new Date()
  );

  const selectedBank = bankAccounts.find((b) => b.id === bankAccountId);
  const isBankSufficient = selectedBank ? Number(selectedBank.balance || 0) >= numAmount : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fundName.trim()) {
      setError('Please enter a mutual fund or scheme name.');
      return;
    }
    if (numAmount <= 0) {
      setError('Installment amount must be greater than zero.');
      return;
    }
    if (numDay < 1 || numDay > 31) {
      setError('Deduction day must be between 1 and 31.');
      return;
    }

    setIsSubmitting(true);
    try {
      const bankMeta = {
        bankAccountId: bankAccountId || undefined,
        bankName:
          selectedBank?.institutionName || selectedBank?.bankName || selectedBank?.displayName,
        accountNumberMasked:
          selectedBank?.accountNumberMasked ||
          (selectedBank?.last4 ? `•••• ${selectedBank.last4}` : undefined),
      };

      if (isEditing && sipToEdit) {
        const updatePayload: UpdateSIPInput = {
          fundName: fundName.trim(),
          amount: numAmount,
          deductionDay: numDay,
          ...bankMeta,
          frequency,
          sipStatus: status,
          category: category.trim() || undefined,
          platform: platform.trim() || undefined,
          folioNumber: folioNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        };
        await updateSIP(sipToEdit.id, updatePayload);
        onSuccess?.(`Updated SIP plan for ${fundName.trim()}`);
      } else {
        const createPayload: AddSIPInput = {
          fundName: fundName.trim(),
          amount: numAmount,
          deductionDay: numDay,
          ...bankMeta,
          frequency,
          sipStatus: status,
          category: category.trim() || undefined,
          platform: platform.trim() || undefined,
          folioNumber: folioNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        };
        await addSIP(createPayload);
        onSuccess?.(`Created SIP plan for ${fundName.trim()}`);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save SIP plan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        id="sip-management-modal"
        role="dialog"
        aria-modal="true"
        aria-label={isEditing ? 'Edit SIP Plan' : 'Add SIP Plan'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 border-b border-[var(--color-divider)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-display font-medium text-[var(--color-text-primary)] truncate">
                {isEditing ? 'Edit SIP Plan' : 'New SIP Plan'}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Local schedule tracker · never alters bank balances on save
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Fund Name */}
          <div className="space-y-1.5">
            <label
              htmlFor="sip-fund-name"
              className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
            >
              Mutual Fund / Scheme Name *
            </label>
            <input
              id="sip-fund-name"
              type="text"
              required
              value={fundName}
              onChange={(e) => setFundName(e.target.value)}
              placeholder="e.g. Parag Parikh Flexi Cap Fund Direct Growth"
              className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
            {!isEditing && !fundName && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {COMMON_MF_SUGGESTIONS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => setFundName(sug)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] truncate max-w-[210px] cursor-pointer"
                  >
                    {sug.split(' ').slice(0, 3).join(' ')}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Amount & Frequency */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sip-amount"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block"
              >
                Installment Amount (₹) *
              </label>
              <input
                id="sip-amount"
                type="number"
                step="any"
                min="100"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="5000"
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                {[1000, 2500, 5000, 10000, 25000].map((quick) => (
                  <button
                    key={quick}
                    type="button"
                    onClick={() => setAmount(String(quick))}
                    className="text-[10px] px-2 py-1 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] tabular-nums cursor-pointer"
                  >
                    {formatRupee(quick, { compact: true })}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Cadence
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]">
                {(['monthly', 'weekly', 'quarterly'] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => setFrequency(freq)}
                    className={cn(
                      'min-h-[38px] px-2 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer',
                      frequency === freq
                        ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] font-semibold'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Deduction Day & Linked Bank */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sip-deduction-day"
                className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] flex items-center justify-between"
              >
                <span>Debit Day (1–31) *</span>
                <span className="text-[var(--color-accent-primary-hover)] normal-case tracking-normal">
                  {formatDeductionDay(numDay)}
                </span>
              </label>
              <input
                id="sip-deduction-day"
                type="number"
                min="1"
                max="31"
                required
                value={deductionDay}
                onChange={(e) => setDeductionDay(e.target.value)}
                className="w-full px-3.5 min-h-[44px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-semibold tabular-nums text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
              <p className="text-[11px] text-[var(--color-text-dim)]">
                Days like 31 clamp to the last day of shorter months.
              </p>
            </div>

            <BankAccountSelectField
              label="Funding Bank Account"
              required
              value={bankAccountId}
              bankAccounts={bankAccounts}
              minRequiredBalance={numAmount}
              onChange={(id) => setBankAccountId(id)}
              placeholder="Select bank account"
              helperText={
                selectedBank
                  ? `Monitored against ${selectedBank.displayName || selectedBank.name}`
                  : 'Select an active bank account'
              }
            />
          </div>

          {/* Status */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Plan Status
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('active')}
                className={cn(
                  'min-h-[44px] rounded-xl border inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer',
                  status === 'active'
                    ? 'bg-[var(--color-positive-soft)] border-[var(--color-positive-border)] text-[var(--color-positive)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Active Schedule</span>
              </button>
              <button
                type="button"
                onClick={() => setStatus('stopped')}
                className={cn(
                  'min-h-[44px] rounded-xl border inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors cursor-pointer',
                  status === 'stopped'
                    ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                <Square className="w-3.5 h-3.5" />
                <span>Paused</span>
              </button>
            </div>
          </div>

          {/* Live Calculation Preview */}
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--color-text-muted)]">Next Scheduled Date</span>
              <span className="font-semibold text-[var(--color-text-primary)] tabular-nums">
                {calculatedNextDate.formattedDate} ({calculatedNextDate.relativeLabel})
              </span>
            </div>
            {selectedBank && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
                <span className="text-[var(--color-text-muted)] truncate">
                  {selectedBank.displayName || selectedBank.name} Available
                </span>
                <span
                  className={cn(
                    'font-semibold tabular-nums shrink-0',
                    isBankSufficient
                      ? 'text-[var(--color-positive)]'
                      : 'text-[var(--color-negative)]'
                  )}
                >
                  {formatRupee(selectedBank.balance || 0)}{' '}
                  {isBankSufficient ? '· Funded' : '· Shortfall'}
                </span>
              </div>
            )}
            <div className="flex items-start gap-1.5 pt-2 border-t border-[var(--color-divider)] text-[11px] text-[var(--color-text-dim)]">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                Saving this plan creates a local schedule only — it does not authorize a bank
                mandate or debit money.
              </span>
            </div>
          </div>

          {/* Optional Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Platform / Broker
              </label>
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Groww, Zerodha Coin, Kuvera…"
                className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
                Folio Number (Optional)
              </label>
              <input
                type="text"
                value={folioNumber}
                onChange={(e) => setFolioNumber(e.target.value)}
                placeholder="e.g. 1048593/90"
                className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs tabular-nums text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Notes / Goal Tag
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Long-term retirement corpus"
              className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 min-h-[44px] rounded-xl border border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="btn-save-sip"
              disabled={isSubmitting}
              className="px-5 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving…' : isEditing ? 'Update SIP Plan' : 'Create SIP Plan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
