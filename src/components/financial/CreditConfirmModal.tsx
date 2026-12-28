/**
 * CreditConfirmModal.tsx — Accessible Premium V3 Confirmation Dialog
 * Replaces native window.confirm() for archive, restore, delete card, delete payment,
 * and delete shared pool actions with explicit consequence copy.
 */

import React from 'react';
import { AlertTriangle, Archive, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';

export interface CreditConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  impactNote?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'neutral';
  isProcessing?: boolean;
  id?: string;
}

export const CreditConfirmModal: React.FC<CreditConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  impactNote,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  isProcessing = false,
  id = 'credit-confirm-modal',
}) => {
  const Icon = tone === 'danger' ? Trash2 : tone === 'warning' ? AlertTriangle : Archive;
  const iconColor =
    tone === 'danger'
      ? 'var(--color-negative)'
      : tone === 'warning'
      ? 'var(--color-warning)'
      : 'var(--color-accent-primary)';
  const iconBg =
    tone === 'danger'
      ? 'var(--color-negative-soft)'
      : tone === 'warning'
      ? 'var(--color-warning-soft)'
      : 'var(--color-bg-subtle)';
  const iconBorder =
    tone === 'danger'
      ? 'var(--color-negative-border)'
      : tone === 'warning'
      ? 'var(--color-warning-border)'
      : 'var(--color-border-subtle)';

  const footer = (
    <div className="flex items-center justify-end gap-2.5">
      <button
        type="button"
        onClick={onClose}
        disabled={isProcessing}
        className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={isProcessing}
        className="px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
        style={
          tone === 'danger'
            ? {
                backgroundColor: 'var(--color-negative)',
                color: '#ffffff',
              }
            : {
                backgroundColor: 'var(--color-accent-primary)',
                color: 'var(--color-text-inverse)',
              }
        }
      >
        {isProcessing ? 'Working...' : confirmLabel}
      </button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="max-w-sm"
      footer={footer}
      disableClose={isProcessing}
      id={id}
    >
      <div className="space-y-3 text-xs">
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
            style={{ backgroundColor: iconBg, borderColor: iconBorder, color: iconColor }}
          >
            <Icon className="w-4 h-4" />
          </div>
          <p className="text-[var(--color-text-secondary)] leading-relaxed pt-0.5">
            {description}
          </p>
        </div>

        {impactNote && (
          <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)] leading-relaxed">
            {impactNote}
          </div>
        )}
      </div>
    </Modal>
  );
};
