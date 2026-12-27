import React from 'react';
import { X, ArrowRightLeft, ShieldCheck, Clock } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface BankTransferHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BankTransferHistoryModal: React.FC<BankTransferHistoryModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { transfers } = useFinancialData();

  if (!isOpen) return null;

  return (
    <div
      id="modal-bank-transfer-history"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-xl rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] max-h-[85vh] flex flex-col overflow-hidden">
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              Audit Ledger
            </span>
            <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5">
              Internal Transfer Logs
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              Recorded movements across banks, cash vaults, and digital wallets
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

        <div className="overflow-y-auto divide-y divide-[var(--color-divider)] flex-1 px-5 sm:px-6">
          {transfers.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <ArrowRightLeft className="w-6 h-6 text-[var(--color-text-dim)] mx-auto" />
              <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                No transfers recorded yet
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">
                Double-entry movements between your accounts will appear here.
              </p>
            </div>
          ) : (
            transfers.map((trf) => (
              <div
                key={trf.id}
                className="py-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0 mt-0.5">
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] flex flex-wrap items-center gap-x-1.5">
                      <span className="truncate">{trf.fromEntityName}</span>
                      <span className="text-[var(--color-text-dim)] font-normal">→</span>
                      <span className="text-[var(--color-positive)] truncate">{trf.toEntityName}</span>
                    </div>
                    <div className="text-[11px] text-[var(--color-text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[var(--color-text-dim)]" />
                        {new Date(trf.timestamp).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {trf.notes && <span className="italic">· {trf.notes}</span>}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <MoneyDisplay
                    amount={trf.amount}
                    size="md"
                    className="text-[var(--color-text-primary)] af-tabular-num"
                  />
                  <span className="text-[10px] text-[var(--color-accent-primary)] block font-mono">
                    Net Worth ±₹0
                  </span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-between gap-3 shrink-0">
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)]" />
            Double-entry balanced
          </span>
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary px-4 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
