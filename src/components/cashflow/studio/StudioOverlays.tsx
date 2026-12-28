import React from 'react';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';

interface StudioDiscardBannerProps {
  visible: boolean;
  onKeepEditing: () => void;
  onDiscard: () => void;
}

/**
 * Inline V3 discard confirmation replacing native browser dialogs.
 */
export const StudioDiscardBanner: React.FC<StudioDiscardBannerProps> = ({
  visible,
  onKeepEditing,
  onDiscard,
}) => {
  if (!visible) return null;

  return (
    <div
      id="studio-discard-confirm-banner"
      role="alertdialog"
      aria-label="Discard unsaved changes"
      className="p-3.5 rounded-xl border space-y-2.5"
      style={{
        backgroundColor: 'var(--color-warning-soft)',
        borderColor: 'var(--color-warning-border)',
      }}
      data-ui-v2="true"
    >
      <div className="flex items-start gap-2.5 text-xs">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-warning)' }} />
        <div>
          <p className="font-semibold text-[var(--color-text-primary)]">Discard unsaved changes?</p>
          <p className="text-[var(--color-text-secondary)] mt-0.5">
            Your entered transaction details have not been saved yet.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onKeepEditing}
          className="af-btn-secondary min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
        >
          Keep Editing
        </button>
        <button
          type="button"
          id="studio-confirm-discard-btn"
          onClick={onDiscard}
          className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--color-negative)',
            color: 'var(--color-text-inverse)',
          }}
        >
          Discard
        </button>
      </div>
    </div>
  );
};

export interface StudioSuccessReceipt {
  title: string;
  typeLabel: string;
  amount: number;
  tone: 'positive' | 'negative' | 'neutral';
  categoryLabel?: string;
  accountLabel: string;
  modeLabel: string;
  date: string;
  referenceNote?: string;
}

interface StudioSuccessStateProps {
  receipt: StudioSuccessReceipt;
  onDone: () => void;
  onAddAnother?: () => void;
  addAnotherLabel?: string;
}

/**
 * Editorial confirmation receipt rendered after a transaction persists successfully.
 */
export const StudioSuccessState: React.FC<StudioSuccessStateProps> = ({
  receipt,
  onDone,
  onAddAnother,
  addAnotherLabel = 'Add Another',
}) => {
  const toneColor =
    receipt.tone === 'positive'
      ? 'var(--color-positive)'
      : receipt.tone === 'negative'
      ? 'var(--color-negative)'
      : 'var(--color-accent-primary)';

  return (
    <div className="py-4 space-y-5 text-center" id="studio-success-state" data-ui-v2="true">
      <div className="flex flex-col items-center gap-2.5">
        <div
          className="w-12 h-12 rounded-2xl border flex items-center justify-center"
          style={{
            backgroundColor: 'var(--color-positive-soft)',
            borderColor: 'var(--color-positive-border)',
            color: 'var(--color-positive)',
          }}
        >
          <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
        </div>
        <div>
          <div className="af-editorial-eyebrow text-[var(--color-text-dim)]">{receipt.typeLabel}</div>
          <h4 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] mt-0.5">
            {receipt.title}
          </h4>
        </div>
        <div className="font-display text-4xl font-medium af-tabular-num" style={{ color: toneColor }}>
          {receipt.tone === 'negative' ? '−' : receipt.tone === 'positive' ? '+' : ''}
          {formatRupee(receipt.amount)}
        </div>
      </div>

      <dl className="text-left p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2 text-xs divide-y divide-[var(--color-divider)]">
        {receipt.categoryLabel && (
          <div className="flex items-center justify-between gap-3 pt-2 first:pt-0">
            <dt className="text-[var(--color-text-muted)]">Category</dt>
            <dd className="font-semibold text-[var(--color-text-primary)] text-right truncate">
              {receipt.categoryLabel}
            </dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-3 pt-2 first:pt-0">
          <dt className="text-[var(--color-text-muted)]">Account</dt>
          <dd className="font-semibold text-[var(--color-text-primary)] text-right truncate">
            {receipt.accountLabel}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3 pt-2 first:pt-0">
          <dt className="text-[var(--color-text-muted)]">Mode</dt>
          <dd className="font-semibold text-[var(--color-text-primary)]">{receipt.modeLabel}</dd>
        </div>
        <div className="flex items-center justify-between gap-3 pt-2 first:pt-0">
          <dt className="text-[var(--color-text-muted)]">Date</dt>
          <dd className="font-semibold text-[var(--color-text-primary)] af-tabular-num">{receipt.date}</dd>
        </div>
        {receipt.referenceNote && (
          <div className="flex items-center justify-between gap-3 pt-2 first:pt-0">
            <dt className="text-[var(--color-text-muted)]">Note</dt>
            <dd className="text-[var(--color-text-secondary)] text-right truncate max-w-[60%]">
              {receipt.referenceNote}
            </dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col-reverse sm:flex-row gap-2.5">
        {onAddAnother && (
          <button
            type="button"
            id="studio-add-another-btn"
            onClick={onAddAnother}
            className="af-btn-secondary flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{addAnotherLabel}</span>
          </button>
        )}
        <button
          type="button"
          id="studio-done-btn"
          onClick={onDone}
          className="af-btn-primary flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
        >
          Done
        </button>
      </div>
    </div>
  );
};
