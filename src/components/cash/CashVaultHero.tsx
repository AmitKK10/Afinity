import React from 'react';
import {
  Banknote,
  Plus,
  ArrowRightLeft,
  Landmark,
  Coins,
  Clock,
  Edit3,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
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
  lastUpdatedDateString = '19 Aug 2026 • 11:42 PM',
}) => {
  const currentVault = selectedVaultId === 'all'
    ? null
    : vaults.find((v) => v.id === selectedVaultId);

  const displayBalance = currentVault ? Number(currentVault.balance || 0) : totalCash;

  return (
    <div
      id="afinity-cash-vault-hero"
      className="af-hero rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      <div className="relative z-10 space-y-4">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] flex items-center justify-center text-[var(--color-warning)]">
              <Banknote className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] font-heading block">
                Physical Cash Vault
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)]">
                {currentVault ? currentVault.location || currentVault.name : `Combined across ${vaults.length} vault locations`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-muted)] text-[11px] tabular-nums">
            <Clock className="w-3.5 h-3.5 text-[var(--color-warning)]" />
            <span>{lastUpdatedDateString}</span>
          </div>
        </div>

        {/* Big Balance Display */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-1">
          <div>
            <span className="text-xs text-[var(--color-text-muted)] font-medium block mb-0.5">
              {currentVault ? currentVault.name : 'Total physical in-hand cash'}
            </span>
            <MoneyDisplay amount={displayBalance} size="2xl" className="text-[var(--color-text-primary)]" />
          </div>

          <button
            type="button"
            onClick={onOpenDenominationEditor}
            className="af-btn-primary inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl font-semibold text-xs cursor-pointer font-heading whitespace-nowrap"
          >
            <Edit3 className="w-4 h-4" />
            <span>Count &amp; Adjust Notes</span>
          </button>
        </div>

        {/* Vault Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-[var(--color-border-subtle)]">
          <div className="af-card-subtle p-3 rounded-xl">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Paper Banknotes</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Banknote className="w-3.5 h-3.5 text-[var(--color-warning)]" />
              <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums">
                {totalNotes} Notes
              </span>
            </div>
          </div>

          <div className="af-card-subtle p-3 rounded-xl">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Coins in Vault</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <Coins className="w-3.5 h-3.5 text-[var(--color-warning)]" />
              <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums">
                {totalCoins} Coins
              </span>
            </div>
          </div>

          <div className="af-card-subtle p-3 rounded-xl">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Active Locations</span>
            <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] block mt-0.5 tabular-nums">
              {vaults.length} Vaults
            </span>
          </div>

          <div className="af-card-subtle p-3 rounded-xl">
            <span className="text-[11px] text-[var(--color-text-muted)] block">Denominations</span>
            <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] block mt-0.5">
              10 INR Series
            </span>
          </div>
        </div>

        {/* Vault Switcher & Quick Actions */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none">
            <button
              type="button"
              onClick={() => onSelectVault('all')}
              className={`px-3 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer font-heading ${
                selectedVaultId === 'all'
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-subtle)]'
              }`}
            >
              All Vaults ({formatRupee(totalCash)})
            </button>

            {vaults.map((vault) => (
              <button
                key={vault.id}
                type="button"
                onClick={() => onSelectVault(vault.id)}
                className={`px-3 min-h-[38px] rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer font-heading ${
                  selectedVaultId === vault.id
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-subtle)]'
                }`}
              >
                {vault.name} ({formatRupee(vault.balance)})
              </button>
            ))}

            <button
              type="button"
              onClick={onOpenAddVault}
              className="px-3 min-h-[38px] rounded-xl text-xs font-semibold af-btn-secondary flex items-center gap-1 cursor-pointer font-heading whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Vault</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenTransfer}
              className="af-btn-secondary px-3 min-h-[38px] rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Transfer</span>
            </button>

            <button
              type="button"
              onClick={onOpenAtmWithdrawal}
              className="af-btn-secondary px-3 min-h-[38px] rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer font-heading whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              <span>ATM Withdrawal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
