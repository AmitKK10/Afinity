/**
 * CardHistoryModal.tsx — Premium V3 Chronological Payments & Balance History
 * Replaces native window.confirm() with accessible CreditConfirmModal and masks all amounts.
 */

import React, { useState, useMemo } from 'react';
import { History, Calendar, CreditCard as CreditCardIcon, Trash2, ArrowRight } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CreditConfirmModal } from '../financial/CreditConfirmModal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditCard, CreditCardPayment } from '../../types';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';

interface CardHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard | null;
}

export const CardHistoryModal: React.FC<CardHistoryModalProps> = ({
  isOpen,
  onClose,
  card,
}) => {
  const { balanceHistory, creditCardPayments, deleteCreditCardPayment } = useFinancialData();
  const [activeTab, setActiveTab] = useState<'payments' | 'balances'>('payments');
  const [paymentToDelete, setPaymentToDelete] = useState<CreditCardPayment | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const cardPayments = useMemo(() => {
    if (!card) return [];
    return (creditCardPayments || [])
      .filter((p) => p.cardId === card.id)
      .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
  }, [creditCardPayments, card]);

  const cardRecords = useMemo(() => {
    if (!card) return [];
    return balanceHistory
      .filter((rec) => rec.entityId === card.id || (rec.entityType === 'credit_card' && rec.entityName === card.displayName))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [balanceHistory, card]);

  const confirmDeletePayment = async () => {
    if (!paymentToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteCreditCardPayment(paymentToDelete.id);
      setPaymentToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!card) return null;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title="Card History & Activity"
        subtitle={`${card.issuer || card.bankName} · ${card.displayName || card.cardName} (•••• ${card.lastFourDigits ? String(card.lastFourDigits).slice(-4) : '••••'})`}
        id="card-history-modal"
      >
        <div className="space-y-4 text-xs">
          {/* Tab Switcher */}
          <div className="flex items-center gap-1 p-1 bg-[var(--color-bg-subtle)] rounded-xl border border-[var(--color-border-subtle)]">
            <button
              type="button"
              onClick={() => setActiveTab('payments')}
              className={`flex-1 min-h-[38px] px-3 rounded-lg font-semibold transition-colors text-xs font-heading cursor-pointer ${
                activeTab === 'payments'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
              }`}
            >
              Payments ({cardPayments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('balances')}
              className={`flex-1 min-h-[38px] px-3 rounded-lg font-semibold transition-colors text-xs font-heading cursor-pointer ${
                activeTab === 'balances'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
              }`}
            >
              Balance Updates ({cardRecords.length})
            </button>
          </div>

          {/* Payments Tab */}
          {activeTab === 'payments' && (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {cardPayments.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-center space-y-2">
                  <CreditCardIcon className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
                  <p className="text-[var(--color-text-primary)] font-semibold">No payments recorded yet</p>
                  <p className="text-[var(--color-text-muted)] text-[11px]">
                    Bill settlements recorded with Pay Bill will appear here chronologically.
                  </p>
                </div>
              ) : (
                cardPayments.map((payment) => {
                  const isOverpaid = payment.newOutstanding < 0;
                  return (
                    <div
                      key={payment.id}
                      className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)] min-w-0">
                          <Calendar className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
                          <span>{formatFinancialDate(payment.paymentDate)}</span>
                          <span>·</span>
                          <span className="capitalize text-[var(--color-text-secondary)] font-medium truncate">
                            {payment.paymentMethod === 'bank_account'
                              ? 'Bank Transfer'
                              : payment.paymentMethod === 'cash'
                              ? 'Cash'
                              : payment.paymentMethod === 'wallet'
                              ? 'Wallet'
                              : 'External'}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs font-semibold tabular-nums font-heading px-2 py-0.5 rounded-md bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)]">
                            -{formatRupee(payment.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPaymentToDelete(payment)}
                            className="text-[var(--color-text-dim)] hover:text-[var(--color-negative)] w-8 h-8 inline-flex items-center justify-center rounded-lg hover:bg-[var(--color-negative-soft)] transition-colors cursor-pointer"
                            title="Delete payment record"
                            aria-label="Delete payment record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        <span>
                          Before: <strong className="text-[var(--color-text-primary)]">{formatRupee(payment.previousOutstanding)}</strong>
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                        <span>
                          After:{' '}
                          <strong style={{ color: isOverpaid ? 'var(--color-positive)' : 'var(--color-text-primary)' }}>
                            {isOverpaid
                              ? `${formatRupee(Math.abs(payment.newOutstanding))} Cr`
                              : formatRupee(payment.newOutstanding)}
                          </strong>
                        </span>
                      </div>

                      {payment.notes && (
                        <div className="text-[11px] text-[var(--color-text-secondary)] pt-1 border-t border-[var(--color-border-subtle)]">
                          {payment.notes}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Balance Updates Tab */}
          {activeTab === 'balances' && (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {cardRecords.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-center space-y-2">
                  <History className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
                  <p className="text-[var(--color-text-primary)] font-semibold">No balance updates recorded yet</p>
                  <p className="text-[var(--color-text-muted)] text-[11px]">
                    Every adjustment to this card&apos;s outstanding balance creates a timestamped audit entry here.
                  </p>
                </div>
              ) : (
                cardRecords.map((record) => {
                  const diff = record.changeAmount || (record.newBalance - record.previousBalance);
                  const isReduction = diff < 0;

                  return (
                    <div
                      key={record.id}
                      className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)]">
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatFinancialDate(record.timestamp)}</span>
                        </div>

                        <span
                          className="text-xs font-semibold tabular-nums font-heading px-2 py-0.5 rounded-md border"
                          style={
                            isReduction
                              ? {
                                  backgroundColor: 'var(--color-positive-soft)',
                                  color: 'var(--color-positive)',
                                  borderColor: 'var(--color-positive-border)',
                                }
                              : {
                                  backgroundColor: 'var(--color-negative-soft)',
                                  color: 'var(--color-negative)',
                                  borderColor: 'var(--color-negative-border)',
                                }
                          }
                        >
                          {isReduction ? `-${formatRupee(Math.abs(diff))}` : `+${formatRupee(diff)}`}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[11px] text-[var(--color-text-muted)] tabular-nums">
                        <span>
                          Previous: <strong className="text-[var(--color-text-primary)]">{formatRupee(record.previousBalance)}</strong>
                        </span>
                        <ArrowRight className="w-3 h-3 text-[var(--color-text-dim)]" />
                        <span>
                          New: <strong className="text-[var(--color-text-primary)]">{formatRupee(record.newBalance)}</strong>
                        </span>
                      </div>

                      {record.notes && (
                        <div className="text-[11px] text-[var(--color-text-secondary)] pt-0.5">
                          {record.notes}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary w-full min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer font-heading mt-1"
          >
            Close Activity
          </button>
        </div>
      </Modal>

      <CreditConfirmModal
        isOpen={Boolean(paymentToDelete)}
        onClose={() => setPaymentToDelete(null)}
        onConfirm={confirmDeletePayment}
        title="Delete Payment Record?"
        description={
          paymentToDelete
            ? `Remove the payment history entry of ${formatRupee(paymentToDelete.amount)} recorded on ${formatFinancialDate(paymentToDelete.paymentDate)}?`
            : ''
        }
        impactNote="This removes the payment history record. Verify your current card and bank balances remain accurate."
        confirmLabel="Delete Record"
        tone="danger"
        isProcessing={isDeleting}
        id="confirm-delete-payment-modal"
      />
    </>
  );
};
