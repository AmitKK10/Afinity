import React, { useState } from 'react';
import { X, ArrowRightLeft, RefreshCw, XCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import { FixedDepositAccount } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface FDActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  fd: FixedDepositAccount | null;
  initialAction?: 'withdraw' | 'renew' | 'close';
}

export const FDActionModal: React.FC<FDActionModalProps> = ({
  isOpen,
  onClose,
  fd,
  initialAction = 'withdraw',
}) => {
  const { bankAccounts, matureOrWithdrawFD, renewFD } = useFinancialData();

  const [action, setAction] = useState<'withdraw' | 'renew' | 'close'>(initialAction);
  const [destinationBankId, setDestinationBankId] = useState<string>('');
  const [payoutAmount, setPayoutAmount] = useState<string>('');
  const [newPrincipal, setNewPrincipal] = useState<string>('');
  const [newInterestRate, setNewInterestRate] = useState<string>('');
  const [newTenorMonths, setNewTenorMonths] = useState<number>(12);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const activeBanks = bankAccounts.filter((b) => b.status === 'active');

  React.useEffect(() => {
    if (fd) {
      setAction(initialAction);
      const defaultBank = fd.linkedAccountId
        ? activeBanks.find((b) => b.id === fd.linkedAccountId)?.id
        : activeBanks[0]?.id || '';
      setDestinationBankId(defaultBank || '');
      const expectedPayout = fd.maturityAmount || fd.principal || fd.balance;
      setPayoutAmount(expectedPayout.toString());
      setNewPrincipal(expectedPayout.toString());
      setNewInterestRate((fd.interestRate || 7.1).toString());
    }
  }, [fd, initialAction]);

  if (!isOpen || !fd) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (action === 'withdraw') {
        const numPayout = parseFloat(payoutAmount);
        if (isNaN(numPayout) || numPayout <= 0) {
          setError('Please specify a valid payout amount');
          setIsSubmitting(false);
          return;
        }
        await matureOrWithdrawFD(fd.id, destinationBankId || undefined, numPayout, 'withdraw', notes);
      } else if (action === 'renew') {
        const numNewPrinc = parseFloat(newPrincipal);
        const numNewRate = parseFloat(newInterestRate);
        if (isNaN(numNewPrinc) || numNewPrinc <= 0 || isNaN(numNewRate) || numNewRate <= 0) {
          setError('Please specify valid new principal and interest rate');
          setIsSubmitting(false);
          return;
        }

        const maturity = new Date();
        maturity.setMonth(maturity.getMonth() + newTenorMonths);
        await renewFD(fd.id, numNewPrinc, numNewRate, maturity.toISOString().split('T')[0], notes);
      } else {
        await matureOrWithdrawFD(fd.id, undefined, 0, 'close', notes);
      }
      onClose();
    } catch (err: any) {
      console.error('FD Action failed:', err);
      setError(err?.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      id="modal-fd-action"
      data-ui-v2=""
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 backdrop-blur-sm p-0 sm:p-4 flex items-end sm:items-center justify-center"
    >
      <div className="relative w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-positive)]">
              Certificate Lifecycle
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5 truncate">
              Manage Fixed Deposit
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
              {fd.displayName || fd.name} · {Number(fd.interestRate || 0).toFixed(2)}% p.a.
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
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Select Workflow
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)]">
              <button
                type="button"
                onClick={() => setAction('withdraw')}
                className={cn(
                  'py-2.5 px-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center gap-1 cursor-pointer border',
                  action === 'withdraw'
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-positive)] border-[var(--color-positive-border)] shadow-sm'
                    : 'text-[var(--color-text-muted)] border-transparent hover:text-[var(--color-text-primary)]'
                )}
              >
                <ArrowRightLeft className="w-4 h-4" />
                <span>Liquidate</span>
              </button>
              <button
                type="button"
                onClick={() => setAction('renew')}
                className={cn(
                  'py-2.5 px-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center gap-1 cursor-pointer border',
                  action === 'renew'
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)] shadow-sm'
                    : 'text-[var(--color-text-muted)] border-transparent hover:text-[var(--color-text-primary)]'
                )}
              >
                <RefreshCw className="w-4 h-4" />
                <span>Renew</span>
              </button>
              <button
                type="button"
                onClick={() => setAction('close')}
                className={cn(
                  'py-2.5 px-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center gap-1 cursor-pointer border',
                  action === 'close'
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-negative)] border-[var(--color-negative-border)] shadow-sm'
                    : 'text-[var(--color-text-muted)] border-transparent hover:text-[var(--color-text-primary)]'
                )}
              >
                <XCircle className="w-4 h-4" />
                <span>Close FD</span>
              </button>
            </div>
          </div>

          {action === 'withdraw' && (
            <div className="space-y-4">
              <SelectField
                label="Destination Bank Account (Payout)"
                required
                value={destinationBankId}
                onChange={(val) => setDestinationBankId(val)}
                showSearch={true}
                searchPlaceholder="Search bank account..."
                options={activeBanks.map((b) => ({
                  value: b.id,
                  label: b.institutionName || b.bankName || b.name,
                  sublabel: b.displayName || b.name,
                  badge: formatRupee(b.balance),
                  badgeColor: 'emerald' as const,
                  icon: (
                    <BankBrandBadge
                      bankName={b.institutionName || b.bankName || b.name}
                      size="sm"
                      showIconOnly={true}
                    />
                  ),
                }))}
              />

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                  Final Payout Amount (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] font-serif text-base">
                    ₹
                  </span>
                  <input
                    type="number"
                    step="any"
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-base font-semibold tabular-nums focus:outline-none focus:border-[var(--color-positive)]"
                    required
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-text-secondary)] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
                <span>
                  Proceeds are credited to the selected bank account and this certificate is archived cleanly.
                </span>
              </div>
            </div>
          )}

          {action === 'renew' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    Renewal Principal (₹) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={newPrincipal}
                    onChange={(e) => setNewPrincipal(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--color-accent-primary)]"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    New Rate (% p.a.) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={newInterestRate}
                    onChange={(e) => setNewInterestRate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--color-accent-primary)]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                  New Tenor
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {[6, 12, 24, 36, 60].map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setNewTenorMonths(m)}
                      className={cn(
                        'min-h-[38px] text-xs rounded-xl font-semibold transition-colors cursor-pointer border',
                        newTenorMonths === m
                          ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                          : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-default)]'
                      )}
                    >
                      {m < 12 ? `${m}M` : `${m / 12}Y`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-xs text-[var(--color-text-secondary)] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
                <span>
                  Current deposit is archived as matured and a renewed term deposit opens immediately.
                </span>
              </div>
            </div>
          )}

          {action === 'close' && (
            <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-text-secondary)] flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-[var(--color-negative)] shrink-0 mt-0.5" />
              <span>
                Marks this Fixed Deposit as closed and removes it from active net worth asset calculations.
              </span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
              Note (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Matured upon term completion"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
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
            className={cn(
              'px-5 min-h-[42px] rounded-xl text-white text-xs font-semibold hover:brightness-110 transition-all cursor-pointer disabled:opacity-50',
              action === 'withdraw'
                ? 'bg-[var(--color-positive)]'
                : action === 'renew'
                ? 'bg-[var(--color-accent-primary)]'
                : 'bg-[var(--color-negative)]'
            )}
          >
            {isSubmitting
              ? 'Processing...'
              : action === 'withdraw'
              ? 'Confirm Liquidation'
              : action === 'renew'
              ? 'Confirm Renewal'
              : 'Confirm Closure'}
          </button>
        </div>
      </div>
    </div>
  );
};
