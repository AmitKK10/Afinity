import React, { useState } from 'react';
import { X, Archive, AlertTriangle, Info } from 'lucide-react';
import { DigitalWallet } from '../../types';
import { formatRupee } from '../../utils/formatters';

interface ArchiveWalletModalProps {
  isOpen: boolean;
  wallet: DigitalWallet | null;
  onClose: () => void;
  onArchive: (
    id: string,
    closureDate?: string,
    finalBalance?: number,
    closureNote?: string
  ) => Promise<void>;
}

export const ArchiveWalletModal: React.FC<ArchiveWalletModalProps> = ({
  isOpen,
  wallet,
  onClose,
  onArchive,
}) => {
  const [settleToZero, setSettleToZero] = useState(false);
  const [closureNote, setClosureNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !wallet) return null;

  const balance = Number(wallet.balance || 0);
  const hasNonZeroBalance = balance !== 0;

  const handleConfirm = async () => {
    try {
      setIsSubmitting(true);
      setError(null);
      const finalBal = settleToZero ? 0 : balance;
      await onArchive(wallet.id, new Date().toISOString(), finalBal, closureNote.trim() || undefined);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to archive wallet');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id={`archive-wallet-modal-${wallet.id}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-border)] flex items-center justify-center shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Archive Digital Wallet
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                {wallet.displayName || wallet.name}
              </p>
            </div>
          </div>
          <button
            id="close-archive-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {hasNonZeroBalance ? (
            <div className="p-4 rounded-2xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-warning)]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Non-Zero Balance Notice</span>
              </div>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                This wallet currently holds{' '}
                <strong className="font-display text-[var(--color-text-primary)] tabular-nums">
                  {formatRupee(balance)}
                </strong>
                . Archiving removes it from active totals while preserving full transaction history.
              </p>

              <label className="pt-2 border-t border-[var(--color-warning-border)]/60 flex items-center gap-2.5 cursor-pointer">
                <input
                  id="checkbox-settle-zero"
                  type="checkbox"
                  checked={settleToZero}
                  onChange={(e) => setSettleToZero(e.target.checked)}
                  className="w-4 h-4 accent-[var(--color-accent-primary)] rounded cursor-pointer"
                />
                <span className="text-xs text-[var(--color-text-primary)] font-medium">
                  Settle final balance to {formatRupee(0)} on archive
                </span>
              </label>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-[var(--color-info-soft)] border border-[var(--color-info-border)] text-[var(--color-info)] text-xs flex items-start gap-2.5">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This wallet has a zero balance. All historical audit events will remain safely preserved.
              </span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] mb-1.5">
              Closure Note (Optional)
            </label>
            <input
              type="text"
              value={closureNote}
              onChange={(e) => setClosureNote(e.target.value)}
              placeholder="e.g. Discontinued promo wallet"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0 bg-[var(--color-bg-modal)]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="confirm-archive-wallet-btn"
            onClick={handleConfirm}
            disabled={isSubmitting}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--color-warning)] hover:opacity-90 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold transition-all cursor-pointer"
          >
            {isSubmitting ? 'Archiving...' : 'Archive Wallet'}
          </button>
        </div>
      </div>
    </div>
  );
};
