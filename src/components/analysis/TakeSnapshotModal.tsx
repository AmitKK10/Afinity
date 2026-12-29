import React, { useState } from 'react';
import { Camera } from 'lucide-react';
import { SnapshotLabel, SnapshotType } from '../../types';
import { Modal } from '../ui/Modal';
import { formatRupee } from '../../utils/formatters';

interface TakeSnapshotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (options: { label: SnapshotLabel; note?: string; snapshotType: SnapshotType }) => Promise<void>;
  currentNetWorth: number;
  totalAssets: number;
  totalLiabilities: number;
}

export const TakeSnapshotModal: React.FC<TakeSnapshotModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  currentNetWorth,
  totalAssets,
  totalLiabilities,
}) => {
  const [snapshotType, setSnapshotType] = useState<SnapshotType>('manual');
  const [label, setLabel] = useState<string>('Manual Checkpoint');
  const [note, setNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const labelPresets: { label: string; type: SnapshotType }[] = [
    { label: 'Manual Checkpoint', type: 'manual' },
    { label: 'Milestone', type: 'milestone' },
    { label: 'Month-End Review', type: 'monthly' },
    { label: 'Salary Inflow Check', type: 'manual' },
    { label: 'Market High Peak', type: 'milestone' },
    { label: 'Year-End Review', type: 'milestone' },
  ];

  const handleSelectPreset = (presetLabel: string, presetType: SnapshotType) => {
    setLabel(presetLabel);
    setSnapshotType(presetType);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onConfirm({
        label: (label.trim() || 'Manual') as SnapshotLabel,
        note: note.trim() || undefined,
        snapshotType,
      });
      setNote('');
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Record Valuation Snapshot" maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="space-y-4 text-xs" data-ui-v2="true">
        <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
            Current Net Worth Checkpoint
          </span>
          <div className="font-display text-2xl font-medium text-[var(--color-text-primary)] af-tabular-num">
            {formatRupee(currentNetWorth)}
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-text-secondary)] pt-1 af-tabular-num">
            <span>Assets: <strong className="text-[var(--color-positive)]">{formatRupee(totalAssets)}</strong></span>
            <span>·</span>
            <span>Liabilities: <strong className="text-[var(--color-negative)]">{formatRupee(totalLiabilities)}</strong></span>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider font-heading block">
            Checkpoint Type
          </label>
          <div className="flex flex-wrap gap-1.5">
            {labelPresets.map((p) => {
              const active = label === p.label;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleSelectPreset(p.label, p.type)}
                  className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="snapshot-custom-label" className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider font-heading block">
            Label
          </label>
          <input
            id="snapshot-custom-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
            className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] text-[var(--color-text-primary)] text-xs focus:outline-none"
            placeholder="e.g. Q3 Portfolio Rebalance"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="snapshot-note" className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider font-heading block">
            Event Context (Optional)
          </label>
          <textarea
            id="snapshot-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            className="w-full px-3 py-2 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] text-[var(--color-text-primary)] text-xs resize-none focus:outline-none"
            placeholder="e.g. Bonus credited; credit card bill settled"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="af-btn-secondary min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="af-btn-primary min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSubmitting ? 'Saving…' : 'Save Snapshot'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
