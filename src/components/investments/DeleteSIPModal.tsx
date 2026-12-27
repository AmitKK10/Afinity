import React, { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { SIPRecord } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { formatDeductionDay } from '../../utils/sipDateUtils';

interface DeleteSIPModalProps {
  isOpen: boolean;
  onClose: () => void;
  sip: SIPRecord | null;
  onConfirmDelete: (sip: SIPRecord) => Promise<void>;
}

export const DeleteSIPModal: React.FC<DeleteSIPModalProps> = ({
  isOpen,
  onClose,
  sip,
  onConfirmDelete,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !sip) return null;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onConfirmDelete(sip);
      onClose();
    } catch (err) {
      console.error('Failed to delete SIP', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm"
      onClick={() => !isDeleting && onClose()}
    >
      <div
        id="modal-delete-sip"
        role="dialog"
        aria-modal="true"
        aria-label="Delete SIP plan"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-2xl p-6 space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-lg font-display font-medium text-[var(--color-text-primary)]">
            Remove SIP Plan?
          </h3>
          <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
            Permanently remove the recurring SIP tracking entry for{' '}
            <strong className="text-[var(--color-text-primary)]">{sip.fundName}</strong> from
            Afinity.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2 text-xs tabular-nums">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--color-text-dim)]">Scheduled Installment</span>
            <span className="text-[var(--color-text-primary)] font-semibold">
              {formatRupee(sip.amount)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--color-text-dim)]">Linked Bank</span>
            <span className="text-[var(--color-text-secondary)] truncate max-w-[200px]">
              {sip.bankName || 'No bank linked'}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--color-text-dim)]">Cadence</span>
            <span className="text-[var(--color-text-secondary)]">
              {formatDeductionDay(sip.deductionDay)}
            </span>
          </div>
        </div>

        <p className="text-[11px] text-[var(--color-text-dim)] leading-relaxed">
          Removing this local tracking plan stops balance safety monitoring only. Past executed
          contributions, investment holdings, and external bank mandates remain untouched.
        </p>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 min-h-[44px] rounded-xl border border-[var(--color-border-default)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="btn-confirm-delete-sip"
            disabled={isDeleting}
            onClick={handleDelete}
            className="px-4 min-h-[44px] rounded-xl bg-[var(--color-negative-soft)] hover:opacity-90 border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isDeleting ? 'Deleting…' : 'Delete Plan'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
