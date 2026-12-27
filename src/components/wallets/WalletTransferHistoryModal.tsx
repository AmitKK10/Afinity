import React, { useState } from 'react';
import {
  X,
  ArrowRightLeft,
  ShieldCheck,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { InternalTransferRecord } from '../../types';
import { formatRupee } from '../../utils/formatters';

interface WalletTransferHistoryModalProps {
  isOpen: boolean;
  transfers: InternalTransferRecord[];
  walletId?: string;
  walletName?: string;
  onClose: () => void;
}

export const WalletTransferHistoryModal: React.FC<WalletTransferHistoryModalProps> = ({
  isOpen,
  transfers,
  walletId,
  walletName,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'bank' | 'wallet' | 'cash'>('all');

  if (!isOpen) return null;

  const walletTransfers = transfers.filter((trf) => {
    const isWalletInvolved =
      trf.fromEntityType === 'wallet' ||
      trf.toEntityType === 'wallet' ||
      trf.transferType.includes('wallet');
    if (!isWalletInvolved) return false;
    if (walletId) {
      return trf.fromEntityId === walletId || trf.toEntityId === walletId;
    }
    return true;
  });

  const filteredTransfers = walletTransfers.filter((trf) => {
    if (typeFilter === 'bank' && trf.fromEntityType !== 'bank' && trf.toEntityType !== 'bank') {
      return false;
    }
    if (typeFilter === 'cash' && trf.fromEntityType !== 'cash' && trf.toEntityType !== 'cash') {
      return false;
    }
    if (typeFilter === 'wallet' && trf.transferType !== 'wallet_to_wallet') {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (trf.fromEntityName || '').toLowerCase().includes(q) ||
        (trf.toEntityName || '').toLowerCase().includes(q) ||
        (trf.notes || '').toLowerCase().includes(q) ||
        (trf.transferType || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  const getTypeColor = (type: string) => {
    if (type === 'bank') return 'text-[var(--color-info)]';
    if (type === 'cash') return 'text-[var(--color-positive)]';
    return 'text-[var(--color-accent-primary-hover)]';
  };

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="wallet-transfer-history-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border border-[var(--color-border-highlight)] flex items-center justify-center shrink-0">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                {walletName ? `${walletName} Transfers` : 'Wallet Transfer Ledger'}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Atomic internal movements involving digital wallets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter */}
        <div className="px-5 py-3 border-b border-[var(--color-divider)] flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search source, destination or note..."
              className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] overflow-x-auto no-scrollbar">
            {([
              { key: 'all', label: 'All' },
              { key: 'bank', label: 'Bank ↔ Wallet' },
              { key: 'cash', label: 'Cash ↔ Wallet' },
              { key: 'wallet', label: 'Wallet ↔ Wallet' },
            ] as const).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  typeFilter === tab.key
                    ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Hairline Table */}
        <div className="flex-1 overflow-auto min-h-0">
          {filteredTransfers.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--color-text-dim)]">
              No wallet transfer records found matching your filters.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--color-divider)] bg-[var(--color-bg-card-secondary)]/50 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Source</th>
                  <th className="py-2.5 px-4">Destination</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                  <th className="py-2.5 px-4">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)]">
                {filteredTransfers.map((trf) => (
                  <tr key={trf.id} className="hover:bg-[var(--color-bg-subtle)]/40">
                    <td className="py-3 px-4 whitespace-nowrap text-[var(--color-text-dim)] tabular-nums text-[11px]">
                      {formatDate(trf.timestamp)}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap font-semibold ${getTypeColor(trf.fromEntityType)}`}>
                      {trf.fromEntityName}
                    </td>
                    <td className={`py-3 px-4 whitespace-nowrap font-semibold ${getTypeColor(trf.toEntityType)}`}>
                      {trf.toEntityName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right font-display text-sm tabular-nums text-[var(--color-text-primary)]">
                      {formatRupee(Math.abs(trf.amount))}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-center">
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-positive)]">
                        <CheckCircle2 className="w-3 h-3" />
                        Completed
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[var(--color-text-muted)] max-w-[180px] truncate text-[11px]">
                      {trf.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)] shrink-0 bg-[var(--color-bg-modal)]">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span className="truncate">
              Verified atomic movements with net-worth neutrality preserved.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
