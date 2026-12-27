import React, { useState, useRef, useEffect } from 'react';
import {
  RefreshCw,
  MoreVertical,
  Edit2,
  Archive,
  History,
  AlertCircle,
  EyeOff,
  ArrowLeftRight,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { DigitalWallet } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { WalletDisplayMode } from '../../utils/walletsDisplayPrefs';

interface WalletCardProps {
  wallet: DigitalWallet;
  variant?: WalletDisplayMode;
  onTransfer?: (wallet: DigitalWallet) => void;
  onUpdateBalance: (wallet: DigitalWallet) => void;
  onViewHistory: (wallet: DigitalWallet) => void;
  onEdit: (wallet: DigitalWallet) => void;
  onArchive: (wallet: DigitalWallet) => void;
  onRestore?: (wallet: DigitalWallet) => void;
  onDelete?: (wallet: DigitalWallet) => void;
}

interface ProviderStyle {
  accent: string;
  initials: string;
  brandName: string;
}

function getProviderStyle(
  provider?: string,
  walletType?: string,
  providerName?: string,
  name?: string
): ProviderStyle {
  const combined = `${provider || ''} ${providerName || ''} ${walletType || ''} ${name || ''}`.toLowerCase();

  if (combined.includes('amazon')) {
    return { accent: '#c9851e', initials: 'AP', brandName: 'Amazon Pay' };
  }
  if (combined.includes('paytm')) {
    return { accent: '#0b87c4', initials: 'PT', brandName: 'Paytm' };
  }
  if (combined.includes('phonepe')) {
    return { accent: '#6b4bc4', initials: 'PP', brandName: 'PhonePe' };
  }
  if (combined.includes('gpay') || combined.includes('google')) {
    return { accent: '#2f6fca', initials: 'GP', brandName: 'Google Pay' };
  }
  if (combined.includes('mobikwik')) {
    return { accent: '#2369c7', initials: 'MK', brandName: 'MobiKwik' };
  }
  if (combined.includes('bajaj')) {
    return { accent: '#2759a8', initials: 'BF', brandName: 'Bajaj Finserv' };
  }
  if (combined.includes('sbi')) {
    return { accent: '#1d7fa6', initials: 'SC', brandName: 'SBI' };
  }
  if (combined.includes('freecharge')) {
    return { accent: '#b85a2e', initials: 'FC', brandName: 'Freecharge' };
  }
  if (combined.includes('flipkart')) {
    return { accent: '#3668c4', initials: 'FK', brandName: 'Flipkart' };
  }
  if (combined.includes('airtel')) {
    return { accent: '#b53a3a', initials: 'AM', brandName: 'Airtel Money' };
  }
  if (combined.includes('cashback') || combined.includes('reward')) {
    return { accent: '#2e8a62', initials: 'CB', brandName: 'Rewards' };
  }

  const fallbackName = (providerName || provider || name || 'DW').trim();
  const parts = fallbackName.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : fallbackName.slice(0, 2).toUpperCase();

  return { accent: '#8a6b3e', initials, brandName: providerName || provider || 'Digital Wallet' };
}

function getWalletTypeLabel(type?: string): string {
  const t = (type || '').toLowerCase();
  if (t === 'cashback' || t === 'reward') return 'Rewards';
  if (t === 'upi') return 'UPI Wallet';
  if (t === 'gift_card' || t === 'gift') return 'Gift Card';
  if (t === 'transit' || t === 'fastag') return 'Transit';
  if (t === 'store_credit') return 'Store Credit';
  return 'Stored Value';
}

export const WalletCard: React.FC<WalletCardProps> = ({
  wallet,
  variant = 'passes',
  onTransfer,
  onUpdateBalance,
  onViewHistory,
  onEdit,
  onArchive,
  onRestore,
  onDelete,
}) => {
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showMenu]);

  const balance = Number(wallet.balance || 0);
  const isNegative = balance < 0;
  const isArchived = wallet.status === 'archived' || wallet.status === 'closed';
  const isIncludedInNetWorth = wallet.includeInNetWorth !== false;
  const style = getProviderStyle(
    wallet.provider,
    wallet.walletType,
    wallet.providerName,
    wallet.displayName || wallet.name
  );
  const displayName = wallet.displayName || wallet.name;
  const typeLabel = getWalletTypeLabel(wallet.walletType);

  const renderContextMenu = () => (
    <div ref={menuRef} className="relative shrink-0">
      <button
        id={`wallet-menu-btn-${wallet.id}`}
        type="button"
        aria-label={`Actions for ${displayName}`}
        aria-expanded={showMenu}
        onClick={(e) => {
          e.stopPropagation();
          setShowMenu((prev) => !prev);
        }}
        className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] transition-colors cursor-pointer"
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {showMenu && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-40 w-48 rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] py-1.5 overflow-hidden"
        >
          {!isArchived && onTransfer && (
            <button
              id={`transfer-opt-${wallet.id}`}
              type="button"
              role="menuitem"
              onClick={() => {
                setShowMenu(false);
                onTransfer(wallet);
              }}
              className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
              <span>Transfer / Load</span>
            </button>
          )}

          <button
            id={`edit-opt-${wallet.id}`}
            type="button"
            role="menuitem"
            onClick={() => {
              setShowMenu(false);
              onEdit(wallet);
            }}
            className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
            <span>Edit Details</span>
          </button>

          <button
            id={`history-opt-${wallet.id}`}
            type="button"
            role="menuitem"
            onClick={() => {
              setShowMenu(false);
              onViewHistory(wallet);
            }}
            className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center gap-2.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[var(--color-info)]" />
            <span>Activity History</span>
          </button>

          {isArchived && onRestore ? (
            <button
              id={`restore-opt-${wallet.id}`}
              type="button"
              role="menuitem"
              onClick={() => {
                setShowMenu(false);
                onRestore(wallet);
              }}
              className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[var(--color-positive)] hover:bg-[var(--color-positive-soft)] flex items-center gap-2.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Wallet</span>
            </button>
          ) : (
            <button
              id={`archive-opt-${wallet.id}`}
              type="button"
              role="menuitem"
              onClick={() => {
                setShowMenu(false);
                onArchive(wallet);
              }}
              className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-[var(--color-warning)] hover:bg-[var(--color-warning-soft)] flex items-center gap-2.5 cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Archive Wallet</span>
            </button>
          )}

          {onDelete && (
            <>
              <div className="my-1 border-t border-[var(--color-divider)]" />
              <button
                id={`delete-opt-${wallet.id}`}
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowMenu(false);
                  onDelete(wallet);
                }}
                className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] flex items-center gap-2.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Wallet</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  // VARIANT: COMPACT (Dense 1-row quick glance)
  if (variant === 'compact') {
    return (
      <div
        id={`wallet-card-${wallet.id}`}
        data-ui-v2=""
        className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-[var(--color-bg-subtle)]/60 ${
          isArchived ? 'opacity-65' : ''
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shrink-0 border"
            style={{
              backgroundColor: `${style.accent}1f`,
              borderColor: `${style.accent}52`,
              color: 'var(--color-text-primary)',
            }}
          >
            {style.initials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate flex items-center gap-1.5">
              <span className="truncate">{displayName}</span>
              {!isIncludedInNetWorth && (
                <EyeOff className="w-3 h-3 text-[var(--color-warning)] shrink-0" />
              )}
            </div>
            <div className="text-[10px] text-[var(--color-text-dim)] truncate">
              {style.brandName} · {typeLabel}
              {isArchived ? ' · Archived' : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`font-display text-sm tabular-nums ${
              isNegative ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
            }`}
          >
            {formatRupee(balance)}
          </span>
          {renderContextMenu()}
        </div>
      </div>
    );
  }

  // VARIANT: LEDGER (Editorial Horizontal Row with inline actions)
  if (variant === 'ledger') {
    return (
      <div
        id={`wallet-card-${wallet.id}`}
        data-ui-v2=""
        className={`px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors hover:bg-[var(--color-bg-subtle)]/45 ${
          isArchived ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 border"
            style={{
              backgroundColor: `${style.accent}1f`,
              borderColor: `${style.accent}55`,
              color: 'var(--color-text-primary)',
            }}
          >
            {style.initials}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                {displayName}
              </h3>
              {isArchived && (
                <span className="text-[10px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider">
                  Archived
                </span>
              )}
              {!isIncludedInNetWorth && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-warning)]">
                  <EyeOff className="w-3 h-3" />
                  Excluded
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
              {style.brandName} · {typeLabel}
              {wallet.owner ? ` · ${wallet.owner === 'SELF' ? 'Self' : wallet.owner === 'PARENT' ? 'Family' : wallet.owner}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="sm:text-right">
            <div
              className={`font-display text-lg tabular-nums leading-tight ${
                isNegative ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
              }`}
            >
              {formatRupee(balance)}
            </div>
            {isNegative && (
              <div className="text-[10px] text-[var(--color-negative)] inline-flex items-center gap-1">
                <AlertCircle className="w-3 h-3" />
                Overdraft
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!isArchived && (
              <button
                id={`btn-update-wallet-${wallet.id}`}
                type="button"
                onClick={() => onUpdateBalance(wallet)}
                aria-label={`Update ${displayName} balance`}
                className="min-h-[36px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Update</span>
              </button>
            )}
            {renderContextMenu()}
          </div>
        </div>
      </div>
    );
  }

  // VARIANT: PASSES (Signature Layered Digital Wallet Pass)
  return (
    <article
      id={`wallet-card-${wallet.id}`}
      data-ui-v2=""
      className={`group relative rounded-[1.25rem] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] shadow-[var(--card-shadow)] transition-all overflow-visible ${
        isArchived ? 'opacity-72' : ''
      }`}
    >
      {/* Top clipped pass surface so dropdown menu can escape cleanly */}
      <div className="relative overflow-hidden rounded-t-[1.25rem]">
        {/* Selective provider accent bar */}
        <div
          aria-hidden="true"
          className="h-[3px] w-full"
          style={{
            background: `linear-gradient(90deg, ${style.accent} 0%, ${style.accent}80 55%, transparent 100%)`,
          }}
        />

        {/* Subtle iridescent corner sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full blur-2xl opacity-[0.12] transition-opacity duration-300 group-hover:opacity-[0.20]"
          style={{ backgroundColor: style.accent }}
        />

        <div className="relative p-4 sm:p-5 pb-3">
          {/* Header: Monogram Emblem, Name, Context Menu */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-xs font-bold tracking-wide shrink-0 border shadow-sm"
                style={{
                  background: `linear-gradient(135deg, ${style.accent}2c 0%, ${style.accent}12 100%)`,
                  borderColor: `${style.accent}55`,
                  color: 'var(--color-text-primary)',
                }}
              >
                {style.initials}
              </div>

              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg text-[var(--color-text-primary)] leading-tight truncate">
                  {displayName}
                </h3>
                <div className="mt-0.5 text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5 flex-wrap">
                  <span className="truncate">{style.brandName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{typeLabel}</span>
                </div>
              </div>
            </div>

            {renderContextMenu()}
          </div>

          {/* Dominant Balance */}
          <div className="mt-5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
                Available Balance
              </div>
              <div
                className={`mt-1 font-display text-2xl sm:text-[1.75rem] leading-none tabular-nums tracking-[-0.02em] ${
                  isNegative ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                }`}
              >
                {formatRupee(balance)}
              </div>
            </div>

            {/* Unboxed status label */}
            <div className="text-right shrink-0 space-y-0.5">
              {isNegative ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-negative)] uppercase tracking-wider">
                  <AlertCircle className="w-3 h-3" />
                  Overdraft
                </span>
              ) : isArchived ? (
                <span className="text-[10px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider">
                  Archived
                </span>
              ) : !isIncludedInNetWorth ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--color-warning)]">
                  <EyeOff className="w-3 h-3" />
                  Excluded
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-[var(--color-positive)] uppercase tracking-wider">
                  In Net Worth
                </span>
              )}
              {wallet.owner && (
                <div className="text-[10px] text-[var(--color-text-dim)] truncate max-w-[120px]">
                  {wallet.owner === 'SELF' ? 'Self' : wallet.owner === 'PARENT' ? 'Family' : wallet.owner}
                </div>
              )}
            </div>
          </div>

          {wallet.notes && (
            <p className="mt-2.5 text-[11px] text-[var(--color-text-muted)] line-clamp-1">
              {wallet.notes}
            </p>
          )}
        </div>
      </div>

      {/* Hairline Footer Action Strip */}
      <div className="px-4 sm:px-5 py-2.5 border-t border-[var(--color-divider)] flex items-center justify-between gap-2 flex-wrap">
        {isArchived && onRestore ? (
          <button
            id={`btn-restore-wallet-${wallet.id}`}
            type="button"
            onClick={() => onRestore(wallet)}
            className="min-h-[36px] px-3 rounded-lg bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Wallet</span>
          </button>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            {onTransfer && (
              <button
                id={`btn-transfer-wallet-${wallet.id}`}
                type="button"
                onClick={() => onTransfer(wallet)}
                className="min-h-[36px] px-3 rounded-lg bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-all cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Transfer</span>
              </button>
            )}

            <button
              id={`btn-update-wallet-${wallet.id}`}
              type="button"
              onClick={() => onUpdateBalance(wallet)}
              className="min-h-[36px] px-3 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Update</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-1">
          <button
            id={`btn-history-wallet-${wallet.id}`}
            type="button"
            onClick={() => onViewHistory(wallet)}
            aria-label={`View ${displayName} history`}
            className="min-h-[36px] px-2.5 rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>

          <button
            id={`btn-quick-edit-${wallet.id}`}
            type="button"
            onClick={() => onEdit(wallet)}
            aria-label={`Edit ${displayName}`}
            className="min-w-[36px] min-h-[36px] rounded-lg text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
