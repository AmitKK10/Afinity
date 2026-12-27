import React, { useState, useMemo } from 'react';
import {
  X,
  History,
  RotateCcw,
  Search,
  CreditCard as CardIcon,
  ShoppingBag,
  Building2,
  Wallet as WalletIcon,
  Tag,
  ArrowUpRight,
  ArrowDownLeft,
  Gift,
} from 'lucide-react';
import { DigitalWallet, WalletTransaction } from '../../types';
import { SelectField } from '../ui/SelectionSheet';
import { formatRupee } from '../../utils/formatters';

interface CashbackHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  wallets: DigitalWallet[];
  transactions: WalletTransaction[];
}

const getSourceIcon = (source?: string) => {
  const s = (source || '').toLowerCase();
  if (s.includes('card')) return <CardIcon className="w-3.5 h-3.5 text-[var(--color-info)]" />;
  if (s.includes('shop') || s.includes('amazon') || s.includes('flipkart'))
    return <ShoppingBag className="w-3.5 h-3.5 text-[var(--color-warning)]" />;
  if (s.includes('bank') || s.includes('sbi') || s.includes('hdfc'))
    return <Building2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />;
  if (s.includes('wallet') || s.includes('paytm') || s.includes('phonepe') || s.includes('gpay'))
    return <WalletIcon className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />;
  return <Tag className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />;
};

export const CashbackHistoryModal: React.FC<CashbackHistoryModalProps> = ({
  isOpen,
  onClose,
  wallets,
  transactions,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'earned' | 'used' | 'adjustment'>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [selectedWalletId, setSelectedWalletId] = useState<string>('all');

  const walletMap = useMemo(() => {
    const map = new Map<string, DigitalWallet>();
    wallets.forEach((w) => map.set(w.id, w));
    return map;
  }, [wallets]);

  const cashbackTransactions = useMemo(() => {
    return transactions.filter((t) => {
      const isCbType =
        t.type === 'CASHBACK_EARNED' ||
        t.type === 'CASHBACK_USED' ||
        t.type === 'CASHBACK_ADJUSTMENT' ||
        t.type === 'CASHBACK' ||
        t.type === 'cashback' ||
        t.type === 'cashback_earned' ||
        t.type === 'cashback_used' ||
        t.type === 'cashback_adjustment';
      if (isCbType) return true;
      const wallet = walletMap.get(t.walletId);
      return !!(wallet && (wallet.walletType === 'CASHBACK' || wallet.walletType === 'cashback'));
    });
  }, [transactions, walletMap]);

  const filteredList = useMemo(() => {
    return cashbackTransactions.filter((tx) => {
      if (selectedWalletId !== 'all' && tx.walletId !== selectedWalletId) return false;

      if (typeFilter === 'earned') {
        const isEarned =
          tx.type === 'CASHBACK_EARNED' ||
          tx.type === 'cashback_earned' ||
          ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'in');
        if (!isEarned) return false;
      } else if (typeFilter === 'used') {
        const isUsed =
          tx.type === 'CASHBACK_USED' ||
          tx.type === 'cashback_used' ||
          ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'out');
        if (!isUsed) return false;
      } else if (typeFilter === 'adjustment') {
        const isAdj = tx.type === 'CASHBACK_ADJUSTMENT' || tx.type === 'cashback_adjustment';
        if (!isAdj) return false;
      }

      if (sourceFilter !== 'all') {
        const s = (tx.source || '').toLowerCase();
        if (!s.includes(sourceFilter.toLowerCase())) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const reason = (tx.reason || '').toLowerCase();
        const source = (tx.source || '').toLowerCase();
        const wallet = (
          walletMap.get(tx.walletId)?.displayName ||
          walletMap.get(tx.walletId)?.name ||
          ''
        ).toLowerCase();
        return reason.includes(q) || source.includes(q) || wallet.includes(q);
      }

      return true;
    });
  }, [cashbackTransactions, selectedWalletId, typeFilter, sourceFilter, searchQuery, walletMap]);

  const { totalEarned, totalUsed } = useMemo(() => {
    let earned = 0;
    let used = 0;
    filteredList.forEach((tx) => {
      if (
        tx.type === 'CASHBACK_EARNED' ||
        tx.type === 'cashback_earned' ||
        ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'in')
      ) {
        earned += Number(tx.amount || 0);
      } else if (
        tx.type === 'CASHBACK_USED' ||
        tx.type === 'cashback_used' ||
        ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'out')
      ) {
        used += Number(tx.amount || 0);
      }
    });
    return { totalEarned: earned, totalUsed: used };
  }, [filteredList]);

  if (!isOpen) return null;

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="cashback-history-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Cashback History Ledger
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Earned, redeemed & adjusted reward audit trail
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

        {/* Hairline 3-Col Summary */}
        <div className="px-5 py-3.5 border-b border-[var(--color-divider)] grid grid-cols-3 divide-x divide-[var(--color-divider)] shrink-0 bg-[var(--color-bg-card-secondary)]/50">
          <div className="pr-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-positive)] block">
              Earned
            </span>
            <span className="font-display text-base sm:text-lg tabular-nums text-[var(--color-positive)]">
              {formatRupee(totalEarned, { showSign: totalEarned > 0 })}
            </span>
          </div>
          <div className="px-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-negative)] block">
              Used
            </span>
            <span className="font-display text-base sm:text-lg tabular-nums text-[var(--color-negative)]">
              {totalUsed > 0 ? formatRupee(-totalUsed) : formatRupee(0)}
            </span>
          </div>
          <div className="pl-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)] block">
              Net Gain
            </span>
            <span className="font-display text-base sm:text-lg tabular-nums text-[var(--color-text-primary)]">
              {formatRupee(totalEarned - totalUsed)}
            </span>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="px-5 py-3 space-y-2.5 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search description, card, source..."
                className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
              />
            </div>

            <div className="w-full sm:w-48">
              <SelectField
                value={selectedWalletId}
                onChange={(val) => setSelectedWalletId(val)}
                options={[
                  { value: 'all', label: `All Wallets (${wallets.length})` },
                  ...wallets.map((w) => ({
                    value: w.id,
                    label: w.displayName || w.name,
                    sublabel: w.providerName || w.provider || 'Digital Wallet',
                    badge: formatRupee(Number(w.balance || 0)),
                    badgeColor: 'purple' as const,
                  })),
                ]}
                triggerClassName="min-h-[38px] py-1.5 px-3 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 shrink-0">
              {[
                { key: 'all', label: 'All' },
                { key: 'earned', label: 'Earned' },
                { key: 'used', label: 'Used' },
                { key: 'adjustment', label: 'Adjusted' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTypeFilter(t.key as any)}
                  className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                    typeFilter === t.key
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                      : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="w-36 shrink-0">
              <SelectField
                value={sourceFilter}
                onChange={(val) => setSourceFilter(val)}
                options={[
                  { value: 'all', label: 'All Sources' },
                  { value: 'credit card', label: 'Credit Card' },
                  { value: 'shopping', label: 'Shopping' },
                  { value: 'bank', label: 'Bank' },
                  { value: 'wallet', label: 'Wallet' },
                  { value: 'other', label: 'Other' },
                ]}
                triggerClassName="min-h-[32px] py-1 px-2.5 rounded-lg text-xs"
              />
            </div>
          </div>
        </div>

        {/* Hairline Activity Ledger */}
        <div className="flex-1 overflow-y-auto px-5 divide-y divide-[var(--color-divider)] min-h-0">
          {filteredList.length === 0 ? (
            <div className="py-12 text-center text-[var(--color-text-dim)]">
              <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-semibold text-[var(--color-text-secondary)]">
                No cashback transactions found
              </p>
              <p className="text-xs mt-1">
                Log cashbacks from credit cards, shopping, or banks using Earn.
              </p>
            </div>
          ) : (
            filteredList.map((tx) => {
              const isEarned =
                tx.type === 'CASHBACK_EARNED' ||
                tx.type === 'cashback_earned' ||
                ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'in');
              const isUsed =
                tx.type === 'CASHBACK_USED' ||
                tx.type === 'cashback_used' ||
                ((tx.type === 'CASHBACK' || tx.type === 'cashback') && tx.direction === 'out');
              const wallet = walletMap.get(tx.walletId);

              return (
                <div
                  key={tx.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        isEarned
                          ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                          : isUsed
                          ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                          : 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]'
                      }`}
                    >
                      {isEarned ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : isUsed ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <RotateCcw className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                        {tx.reason ||
                          (isEarned
                            ? 'Cashback Earned'
                            : isUsed
                            ? 'Cashback Used'
                            : 'Balance Adjusted')}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)] mt-0.5 flex-wrap">
                        <span>{tx.date || tx.createdAt?.split('T')[0]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--color-text-secondary)] truncate">
                          {wallet?.displayName || wallet?.name || 'Wallet'}
                        </span>
                        {tx.source && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[var(--color-text-muted)]">
                              {getSourceIcon(tx.source)}
                              {tx.source}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <span
                      className={`font-display text-sm block ${
                        isEarned
                          ? 'text-[var(--color-positive)]'
                          : isUsed
                          ? 'text-[var(--color-negative)]'
                          : 'text-[var(--color-info)]'
                      }`}
                    >
                      {isEarned
                        ? formatRupee(Math.abs(Number(tx.amount || 0)), { showSign: true })
                        : isUsed
                        ? formatRupee(-Math.abs(Number(tx.amount || 0)))
                        : formatRupee(Number(tx.amount || 0))}
                    </span>
                    {tx.newBalance !== undefined && (
                      <span className="text-[10px] text-[var(--color-text-dim)]">
                        Bal: {formatRupee(Number(tx.newBalance))}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-between shrink-0 bg-[var(--color-bg-modal)]">
          <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
            Showing {filteredList.length} of {cashbackTransactions.length} records
          </span>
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
