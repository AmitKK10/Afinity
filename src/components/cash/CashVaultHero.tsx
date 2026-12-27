import React from 'react';
import {
  Banknote,
  Plus,
  ArrowRightLeft,
  Landmark,
  Coins,
  Clock,
  SlidersHorizontal,
  MapPin,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';
import { CashHoldingAccount } from '../../types';

interface CashVaultHeroProps {
  totalCash: number;
  totalNotes: number;
  totalCoins: number;
  vaults: CashHoldingAccount[];
  selectedVaultId: string | 'all';
  onSelectVault: (vaultId: string | 'all') => void;
  onOpenDenominationEditor: () => void;
  onOpenAddVault: () => void;
  onOpenTransfer: () => void;
  onOpenAtmWithdrawal: () => void;
  lastUpdatedDateString?: string;
}

export const CashVaultHero: React.FC<CashVaultHeroProps> = ({
  totalCash,
  totalNotes,
  totalCoins,
  vaults,
  selectedVaultId,
  onSelectVault,
  onOpenDenominationEditor,
  onOpenAddVault,
  onOpenTransfer,
  onOpenAtmWithdrawal,
  lastUpdatedDateString,
}) => {
  const isPrivate = getGlobalDisplayPreferences().privacyMode;
  const currentVault =
    selectedVaultId === 'all'
      ? null
      : vaults.find((v) => v.id === selectedVaultId);

  const displayBalance = currentVault ? Number(currentVault.balance || 0) : totalCash;
  const totalPieces = totalNotes + totalCoins;

  const maskCount = (n: number) => (isPrivate ? '••' : n.toLocaleString('en-IN'));

  return (
    <section
      id="afinity-cash-vault-hero"
      data-ui-v2=""
      className="relative overflow-hidden rounded-[var(--radius-2xl,1.5rem)] bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-[var(--card-shadow-elevated)]"
    >
      {/* Metallic treasury hairline crown */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, var(--color-accent-primary-hover) 28%, var(--color-warning) 55%, var(--color-accent-primary-hover) 82%, transparent 100%)',
          opacity: 0.72,
        }}
      />

      {/* Subtle warm editorial sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full blur-3xl opacity-[0.14]"
        style={{
          background:
            'radial-gradient(circle, var(--color-warning) 0%, var(--color-accent-primary) 50%, transparent 72%)',
        }}
      />

      <div className="relative z-10 p-5 sm:p-6 space-y-5">
        {/* Top Row: Identity & Timestamp */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <Banknote className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-dim)]">
                Physical Treasury
              </div>
              <h2 className="font-display text-lg sm:text-xl text-[var(--color-text-primary)] leading-tight truncate">
                {currentVault ? currentVault.displayName || currentVault.name : 'Cash on Hand'}
              </h2>
              {currentVault?.location && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--color-text-muted)]">
                  <MapPin className="w-3 h-3 shrink-0 text-[var(--color-accent-primary-hover)]" />
                  <span className="truncate">{currentVault.location}</span>
                </p>
              )}
            </div>
          </div>

          {lastUpdatedDateString && (
            <div className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-text-dim)] tabular-nums shrink-0 pt-0.5">
              <Clock className="w-3 h-3" />
              <span>{lastUpdatedDateString}</span>
            </div>
          )}
        </div>

        {/* Dominant Balance Block */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] mb-1">
              {currentVault ? 'Counted Vault Balance' : 'Total Physical Cash'}
            </div>
            <MoneyDisplay
              amount={displayBalance}
              size="hero"
              className="font-display font-normal text-[var(--color-text-primary)] leading-[1.04] tracking-[-0.025em]"
            />
            <p className="mt-1.5 text-xs text-[var(--color-text-muted)] tabular-nums">
              {currentVault
                ? `${maskCount(totalPieces)} pieces tracked · 12 INR Series`
                : `Across ${vaults.length} active ${vaults.length === 1 ? 'vault' : 'vaults'} · 12 INR Series`}
            </p>
          </div>

          {/* Differentiated Action Hierarchy */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="btn-cash-count-adjust"
              onClick={onOpenDenominationEditor}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Count & Adjust Notes</span>
            </button>

            <button
              type="button"
              id="btn-cash-atm"
              onClick={onOpenAtmWithdrawal}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-elevated)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
              <span>ATM Withdrawal</span>
            </button>

            <button
              type="button"
              id="btn-cash-transfer"
              onClick={onOpenTransfer}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Transfer</span>
            </button>

            <button
              type="button"
              id="btn-cash-new-vault"
              onClick={onOpenAddVault}
              className="min-h-[42px] px-3.5 rounded-xl bg-transparent hover:bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Vault</span>
            </button>
          </div>
        </div>

        {/* Hairline 3-Column Treasury Strip (No Nested Card Boxes) */}
        <div className="pt-4 border-t border-[var(--color-divider)] grid grid-cols-3 gap-4 sm:gap-6">
          <div className="min-w-0">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] flex items-center gap-1">
              <Banknote className="w-3 h-3 text-[var(--color-positive)] shrink-0" />
              <span className="truncate">Notes</span>
            </div>
            <div className="mt-1 font-display text-xl sm:text-2xl text-[var(--color-text-primary)] tabular-nums leading-none">
              {maskCount(totalNotes)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)] truncate">
              paper bills
            </div>
          </div>

          <div className="min-w-0 pl-3 sm:pl-4 border-l border-[var(--color-divider)]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] flex items-center gap-1">
              <Coins className="w-3 h-3 text-[var(--color-warning)] shrink-0" />
              <span className="truncate">Coins</span>
            </div>
            <div className="mt-1 font-display text-xl sm:text-2xl text-[var(--color-text-primary)] tabular-nums leading-none">
              {maskCount(totalCoins)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)] truncate">
              ₹1 to ₹20
            </div>
          </div>

          <div className="min-w-0 pl-3 sm:pl-4 border-l border-[var(--color-divider)]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] truncate">
              Vaults
            </div>
            <div className="mt-1 font-display text-xl sm:text-2xl text-[var(--color-text-primary)] tabular-nums leading-none">
              {vaults.length}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-muted)] truncate">
              12 series
            </div>
          </div>
        </div>

        {/* Vault Selector Strip (Only shown when multiple vaults exist) */}
        {vaults.length > 0 && (
          <div className="pt-3 border-t border-[var(--color-divider)] flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              id="btn-select-vault-all"
              onClick={() => onSelectVault('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                selectedVaultId === 'all'
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                  : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
              }`}
            >
              All Vaults ({formatRupee(totalCash)})
            </button>

            {vaults.map((v) => {
              const active = selectedVaultId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  id={`btn-select-vault-${v.id}`}
                  onClick={() => onSelectVault(v.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all shrink-0 cursor-pointer border ${
                    active
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                      : 'bg-transparent text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                  }`}
                >
                  {v.displayName || v.name} ({formatRupee(Number(v.balance || 0))})
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
