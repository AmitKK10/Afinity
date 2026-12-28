/**
 * ManageSharedGroupModal.tsx — Premium V3 Create & Edit Shared Credit Limit Pools
 * Replaces native window.confirm() with accessible CreditConfirmModal.
 */

import React, { useState, useEffect } from 'react';
import { Check, Trash2, ArrowRight, AlertCircle } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CreditConfirmModal } from '../financial/CreditConfirmModal';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditLimitGroup } from '../../types';
import { POPULAR_ISSUERS } from '../../utils/creditCardThemes';
import { formatRupee } from '../../utils/formatters';

interface ManageSharedGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupToEdit?: CreditLimitGroup | null;
  onSuccess?: (msg: string) => void;
}

export const ManageSharedGroupModal: React.FC<ManageSharedGroupModalProps> = ({
  isOpen,
  onClose,
  groupToEdit,
  onSuccess,
}) => {
  const { creditCards, addCreditLimitGroup, updateCreditLimitGroup, deleteCreditLimitGroup } =
    useFinancialData();

  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('ICICI Bank');
  const [totalLimit, setTotalLimit] = useState('250000');
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (groupToEdit) {
      setName(groupToEdit.name || '');
      setIssuer(groupToEdit.issuer || groupToEdit.bankName || 'ICICI Bank');
      setTotalLimit(String(groupToEdit.totalLimit || groupToEdit.sharedLimit || 250000));
      setSelectedCardIds(groupToEdit.cardIds || []);
      setNotes(groupToEdit.notes || '');
    } else {
      setName('');
      setIssuer('ICICI Bank');
      setTotalLimit('250000');
      setSelectedCardIds([]);
      setNotes('');
    }
    setErrorMessage(null);
    setConfirmDeleteOpen(false);
  }, [groupToEdit, isOpen]);

  const activeCards = creditCards.filter((c) => c.status === 'active');

  const toggleCard = (cardId: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);

    const limit = parseFloat(totalLimit);
    if (isNaN(limit) || limit <= 0) {
      setErrorMessage('Please enter a valid positive merged credit limit');
      return;
    }

    if (!name.trim()) {
      setErrorMessage('Pool name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      if (groupToEdit) {
        await updateCreditLimitGroup(groupToEdit.id, {
          name: name.trim(),
          issuer: issuer.trim(),
          bankName: issuer.trim(),
          totalLimit: limit,
          sharedLimit: limit,
          cardIds: selectedCardIds,
          notes: notes.trim() || undefined,
        });
        onSuccess?.(`Updated shared pool: ${name.trim()}`);
      } else {
        await addCreditLimitGroup({
          name: name.trim(),
          issuer: issuer.trim(),
          bankName: issuer.trim(),
          totalLimit: limit,
          sharedLimit: limit,
          cardIds: selectedCardIds,
          notes: notes.trim() || undefined,
          status: 'active',
        });
        onSuccess?.(`Created shared pool: ${name.trim()}`);
      }

      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save pool');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!groupToEdit || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await deleteCreditLimitGroup(groupToEdit.id);
      setConfirmDeleteOpen(false);
      onSuccess?.(`Removed shared limit pool "${groupToEdit.name}"`);
      onClose();
    } catch (err: unknown) {
      setConfirmDeleteOpen(false);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to delete pool');
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full p-2.5 rounded-xl bg-[var(--color-bg-input,var(--color-bg-subtle))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]';

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={groupToEdit ? 'Edit Shared Limit Pool' : 'Create Shared Limit Pool'}
        subtitle="Group cards sharing one issuer credit limit so capacity is never double-counted"
        id="manage-shared-group-modal"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Pool Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. ICICI Merged Limit Pool"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <SelectField
                label="Bank Issuer *"
                value={issuer}
                onChange={(val) => setIssuer(val)}
                showSearch={true}
                searchPlaceholder="Search bank issuer..."
                options={POPULAR_ISSUERS.map((iss) => ({
                  value: iss,
                  label: iss,
                  icon: <BankBrandBadge bankName={iss} size="sm" showIconOnly={true} />,
                }))}
              />
            </div>
          </div>

          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Merged Total Credit Limit (₹) *</label>
            <input
              type="number"
              required
              min="1"
              placeholder="250000"
              value={totalLimit}
              onChange={(e) => setTotalLimit(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </div>

          {/* Member Cards */}
          <div className="space-y-2">
            <label className="text-[var(--color-text-secondary)] font-semibold block">
              Cards Sharing This Limit ({selectedCardIds.length} selected)
            </label>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {activeCards.length === 0 ? (
                <p className="text-[var(--color-text-dim)] italic">No active cards to assign yet.</p>
              ) : (
                activeCards.map((card) => {
                  const isSelected = selectedCardIds.includes(card.id);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => toggleCard(card.id)}
                      className="w-full p-2.5 min-h-[48px] rounded-xl border flex items-center justify-between cursor-pointer transition-colors text-left"
                      style={{
                        backgroundColor: isSelected ? 'var(--color-bg-card)' : 'var(--color-bg-subtle)',
                        borderColor: isSelected ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
                      }}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                          {card.displayName || card.cardName || card.name}
                        </span>
                        <span className="text-[10px] text-[var(--color-text-muted)] block tabular-nums">
                          •••• {card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••'} · {card.issuer || card.bankName} · Limit {formatRupee(card.creditLimit)}
                        </span>
                      </div>

                      <div
                        className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ml-2"
                        style={
                          isSelected
                            ? {
                                backgroundColor: 'var(--color-accent-primary)',
                                borderColor: 'var(--color-accent-primary)',
                                color: 'var(--color-text-inverse)',
                              }
                            : { borderColor: 'var(--color-border-default)' }
                        }
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Shared across ICICI cards"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={inputClass}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 pt-2">
            {groupToEdit && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-11 min-h-[44px] inline-flex items-center justify-center rounded-xl bg-[var(--color-negative-soft)] text-[var(--color-negative)] border border-[var(--color-negative-border)] cursor-pointer hover:opacity-90"
                title="Delete Shared Pool"
                aria-label="Delete Shared Pool"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="af-btn-primary flex-1 min-h-[44px] px-4 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer font-heading disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Saving Pool...' : groupToEdit ? 'Save Changes' : 'Create Pool'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </Modal>

      <CreditConfirmModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={confirmDelete}
        title="Delete Shared Limit Pool?"
        description={
          groupToEdit
            ? `Remove "${groupToEdit.name}"? Linked credit cards will not be deleted.`
            : ''
        }
        impactNote="Member cards will revert to using their individual standalone credit limits in portfolio calculations."
        confirmLabel="Delete Pool"
        tone="danger"
        isProcessing={isSubmitting}
        id="confirm-delete-pool-modal"
      />
    </>
  );
};
