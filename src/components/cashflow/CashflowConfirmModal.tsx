import React from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface CashflowConfirmModalProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  description: string;
  detailLines?: string[];
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'accent';
  isBusy?: boolean;
  confirmId?: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Accessible Premium V3 confirmation dialog for Cashflow destructive or reversible actions
 * (batch undo, tracking-only delete, etc.). Replaces native browser confirmation dialogs.
 */
export const CashflowConfirmModal: React.FC<CashflowConfirmModalProps> = ({
  isOpen,
  title,
  subtitle,
  description,
  detailLines,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  isBusy = false,
  confirmId,
  onConfirm,
  onCancel,
}) => {
  const toneColor =
    tone === 'danger'
      ? 'var(--color-negative)'
      : tone === 'warning'
      ? 'var(--color-warning)'
      : 'var(--color-accent-primary)';

  const toneSoft =
    tone === 'danger'
      ? 'var(--color-negative-soft)'
      : tone === 'warning'
      ? 'var(--color-warning-soft)'
      : 'var(--color-accent-primary-soft)';

  const toneBorder =
    tone === 'danger'
      ? 'var(--color-negative-border)'
      : tone === 'warning'
      ? 'var(--color-warning-border)'
      : 'var(--color-border-strong)';

  return (
    <Modal isOpen={isOpen} onClose={() => !isBusy && onCancel()} title={title} subtitle={subtitle} size="sm">
      <div className="space-y-4 py-1" data-ui-v2="true">
        <div
          className="p-3.5 rounded-xl border flex items-start gap-3 text-xs leading-relaxed"
          style={{
            backgroundColor: toneSoft,
            borderColor: toneBorder,
            color: 'var(--color-text-primary)',
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: toneColor }} />
          <div className="space-y-1.5">
            <p className="font-medium">{description}</p>
            {detailLines && detailLines.length > 0 && (
              <ul className="space-y-1 text-[11px] text-[var(--color-text-secondary)] af-tabular-num list-disc pl-4">
                {detailLines.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            disabled={isBusy}
            onClick={onCancel}
            className="af-btn-secondary flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            id={confirmId}
            disabled={isBusy}
            onClick={() => void onConfirm()}
            className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
            style={{
              backgroundColor: toneColor,
              color: tone === 'danger' || tone === 'warning' ? 'var(--color-text-inverse)' : 'var(--color-accent-contrast)',
            }}
          >
            {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isBusy ? 'Processing...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
