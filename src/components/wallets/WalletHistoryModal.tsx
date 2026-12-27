import React from 'react';
import {
  X,
  History,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
} from 'lucide-react';
import {
  DigitalWallet,
  BalanceHistoryRecord,
  AuditEvent,
  InternalTransferRecord,
  WalletTransaction,
} from '../../types';
import { formatRupee } from '../../utils/formatters';

interface WalletHistoryModalProps {
  isOpen: boolean;
  wallet: DigitalWallet | null;
  balanceHistory: BalanceHistoryRecord[];
  walletTransactions?: WalletTransaction[];
  auditEvents?: AuditEvent[];
  transfers?: InternalTransferRecord[];
  onClose: () => void;
}

export const WalletHistoryModal: React.FC<WalletHistoryModalProps> = ({
  isOpen,
  wallet,
  balanceHistory,
  walletTransactions = [],
  transfers = [],
  onClose,
}) => {
  if (!isOpen || !wallet) return null;

  const historyForWallet = balanceHistory.filter(
    (h) => h.entityType === 'wallet' && h.entityId === wallet.id
  );
  const transactionsForWallet = walletTransactions.filter((tx) => tx.walletId === wallet.id);
  const transfersForWallet = transfers.filter(
    (t) =>
      (t.fromEntityType === 'wallet' && t.fromEntityId === wallet.id) ||
      (t.toEntityType === 'wallet' && t.toEntityId === wallet.id)
  );

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const formatTxLabel = (type?: string, reason?: string) => {
    const t = (type || '').toUpperCase();
    const r = (reason || '').toLowerCase();
    if (t.includes('OPENING') || r.includes('opening')) return 'Opening';
    if (t.includes('CASHBACK') || r.includes('cashback')) return 'Cashback';
    if (t.includes('SPEND') || r.includes('spend')) return 'Spend';
    if (t.includes('TRANSFER') || r.includes('transfer')) return 'Transfer';
    return 'Adjustment';
  };

  const totalRecords =
    historyForWallet.length + transactionsForWallet.length + transfersForWallet.length;

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id={`wallet-history-modal-${wallet.id}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] border border-[var(--color-info-border)] flex items-center justify-center shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                {wallet.displayName || wallet.name}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Activity ledger & balance audit trail
              </p>
            </div>
          </div>
          <button
            id="close-wallet-history-btn"
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance Strip */}
        <div className="px-5 py-3.5 border-b border-[var(--color-divider)] flex items-center justify-between shrink-0 bg-[var(--color-bg-card-secondary)]/50">
          <div>
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[var(--color-text-dim)] block">
              Current Stored Balance
            </span>
            <p
              className={`font-display text-2xl tabular-nums mt-0.5 leading-tight ${
                Number(wallet.balance) < 0
                  ? 'text-[var(--color-negative)]'
                  : 'text-[var(--color-text-primary)]'
              }`}
            >
              {formatRupee(Number(wallet.balance))}
            </p>
          </div>
          <span
            className={`text-[11px] font-semibold uppercase tracking-wider ${
              wallet.status === 'active'
                ? 'text-[var(--color-positive)]'
                : 'text-[var(--color-text-dim)]'
            }`}
          >
            {wallet.status === 'active' ? 'Active' : 'Archived'}
          </span>
        </div>

        {/* Scrollable Hairline Timeline */}
        <div className="px-5 py-3 flex-1 overflow-y-auto min-h-0">
          <div className="flex items-center justify-between pb-2 mb-1 border-b border-[var(--color-divider)]">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
              Activity Timeline
            </h3>
            <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              {totalRecords} {totalRecords === 1 ? 'record' : 'records'}
            </span>
          </div>

          {totalRecords === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--color-text-dim)]">
              No historical balance events recorded yet for this wallet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-divider)]">
              {transactionsForWallet.map((tx) => {
                const isCredit = tx.direction === 'in';
                const label = formatTxLabel(tx.type, tx.reason);
                return (
                  <div key={`tx-${tx.id}`} className="py-3 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                            isCredit
                              ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                              : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                          }`}
                        >
                          {isCredit ? (
                            <TrendingUp className="w-4 h-4" />
                          ) : (
                            <TrendingDown className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                            {tx.reason || (isCredit ? 'Balance Credited' : 'Balance Debited')}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                            {label} · {formatDate(tx.date || tx.createdAt)}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-display text-sm tabular-nums shrink-0 ${
                          isCredit ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                        }`}
                      >
                        {formatRupee(isCredit ? Math.abs(tx.amount) : -Math.abs(tx.amount), {
                          showSign: true,
                        })}
                      </span>
                    </div>
                    <div className="pl-10 flex items-center gap-2 text-[11px] text-[var(--color-text-dim)] tabular-nums">
                      <span>Prev {formatRupee(tx.previousBalance ?? 0)}</span>
                      <span>→</span>
                      <span className="text-[var(--color-text-secondary)] font-semibold">
                        New {formatRupee(tx.newBalance ?? 0)}
                      </span>
                    </div>
                  </div>
                );
              })}

              {historyForWallet
                .filter(
                  (h) =>
                    !transactionsForWallet.some(
                      (t) =>
                        Math.abs(t.amount) === Math.abs(h.changeAmount) &&
                        Math.abs(
                          new Date(t.date || t.createdAt).getTime() -
                            new Date(h.timestamp).getTime()
                        ) < 3000
                    )
                )
                .map((record) => {
                  const delta = record.changeAmount;
                  const isCredit = delta > 0;
                  const label = formatTxLabel(undefined, record.notes);
                  return (
                    <div key={`h-${record.id}`} className="py-3 space-y-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div
                            className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${
                              isCredit
                                ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                                : 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                            }`}
                          >
                            {isCredit ? (
                              <TrendingUp className="w-4 h-4" />
                            ) : (
                              <TrendingDown className="w-4 h-4" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                              {record.notes || (isCredit ? 'Balance Credited' : 'Balance Debited')}
                            </div>
                            <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
                              {label} · {formatDate(record.timestamp)}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`font-display text-sm tabular-nums shrink-0 ${
                            isCredit ? 'text-[var(--color-positive)]' : 'text-[var(--color-negative)]'
                          }`}
                        >
                          {formatRupee(delta, { showSign: true })}
                        </span>
                      </div>
                      <div className="pl-10 flex items-center gap-2 text-[11px] text-[var(--color-text-dim)] tabular-nums">
                        <span>Prev {formatRupee(record.previousBalance ?? 0)}</span>
                        <span>→</span>
                        <span className="text-[var(--color-text-secondary)] font-semibold">
                          New {formatRupee(record.newBalance ?? 0)}
                        </span>
                      </div>
                    </div>
                  );
                })}

              {transfersForWallet.map((trf) => {
                const isOutbound =
                  trf.fromEntityType === 'wallet' && trf.fromEntityId === wallet.id;
                return (
                  <div key={`trf-${trf.id}`} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border border-[var(--color-border-highlight)] flex items-center justify-center shrink-0">
                        <ArrowLeftRight className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                          {isOutbound
                            ? `To ${trf.toEntityName}`
                            : `From ${trf.fromEntityName}`}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-dim)] mt-0.5 truncate">
                          Internal transfer · {formatDate(trf.timestamp)}
                          {trf.notes ? ` · ${trf.notes}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-display text-sm tabular-nums shrink-0 ${
                        isOutbound ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
                      }`}
                    >
                      {formatRupee(isOutbound ? -Math.abs(trf.amount) : Math.abs(trf.amount), {
                        showSign: true,
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end shrink-0 bg-[var(--color-bg-modal)]">
          <button
            id="close-wallet-history-footer-btn"
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
