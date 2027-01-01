import React from 'react';
import {
  ArrowRightLeft,
  Plus,
  PiggyBank,
  FileDown,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { BankPositionSummary } from '../../services/calculations';

interface BankDashboardHeroProps {
  bankPosition: BankPositionSummary;
  onNewTransferClick: () => void;
  onNewAccountClick: () => void;
  onNewFDClick: () => void;
  onExportPdfClick?: () => void;
}

export const BankDashboardHero: React.FC<BankDashboardHeroProps> = ({
  bankPosition,
  onNewTransferClick,
  onNewAccountClick,
  onNewFDClick,
  onExportPdfClick,
}) => {
  const netBankBalance = bankPosition?.netBankBalance ?? 0;
  const totalPositiveAssets = Math.max(0, bankPosition?.totalPositiveAssets ?? 0);
  const totalFDBalance = Math.max(0, bankPosition?.totalFDBalance ?? 0);
  const totalOverdraft = Math.max(0, bankPosition?.totalOverdraftLiabilities ?? 0);
  const totalBankNetPosition = bankPosition?.totalBankNetPosition ?? 0;
  const activeAccountCount = bankPosition?.activeAccountCount ?? 0;
  const inactiveAccountCount = bankPosition?.inactiveAccountsCount ?? 0;
  const closedAccountCount = bankPosition?.closedAccountsCount ?? 0;
  const availableLiquidBalance = bankPosition?.availableLiquidBalance ?? netBankBalance;
  const activeFDCount = bankPosition?.activeFDCount ?? 0;
  const weightedAvgFDRate = bankPosition?.weightedAvgFDRate ?? 0;

  const totalMagnitude = totalPositiveAssets + totalFDBalance + totalOverdraft;
  const liquidPct = totalMagnitude > 0 ? Math.round((totalPositiveAssets / totalMagnitude) * 100) : 0;
  const fdPct = totalMagnitude > 0 ? Math.round((totalFDBalance / totalMagnitude) * 100) : 0;
  const overdraftPct = totalMagnitude > 0 ? Math.max(0, 100 - liquidPct - fdPct) : 0;
  const hasOverdraft = totalOverdraft > 0;

  return (
    <section
      id="afinity-bank-dashboard-hero"
      data-ui-v2=""
      className="relative rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] shadow-[var(--card-shadow)] overflow-hidden"
    >
      {/* Delicate top editorial accent rule */}
      <div
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, var(--color-accent-primary) 30%, var(--color-positive) 72%, transparent 100%)',
        }}
      />

      <div className="p-5 sm:p-7 lg:p-8 space-y-6">
        {/* Asymmetric Editorial Top Row: Total Position vs Differentiated Actions */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-primary)]">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Private Banking Ledger</span>
              <span className="text-[var(--color-text-dim)]">·</span>
              <span className="text-[var(--color-text-muted)] tabular-nums">
                {activeAccountCount} active
                {inactiveAccountCount > 0 ? ` · ${inactiveAccountCount} inactive` : ''}
                {closedAccountCount > 0 ? ` · ${closedAccountCount} closed` : ''}
                {activeFDCount > 0 ? ` · ${activeFDCount} FD${activeFDCount === 1 ? '' : 's'}` : ''}
              </span>
            </div>

            <h1 className="text-[1.65rem] sm:text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] font-serif leading-[1.15]">
              Total Bank Position
            </h1>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-0.5">
              <MoneyDisplay
                amount={totalBankNetPosition}
                size="2xl"
                className={
                  totalBankNetPosition < 0
                    ? 'text-[var(--color-negative)] font-serif af-display-num'
                    : 'text-[var(--color-text-primary)] font-serif af-display-num'
                }
              />
              <span className="text-xs text-[var(--color-text-muted)]">
                Included in Net Worth
                {inactiveAccountCount > 0 && ' · Includes inactive'}
                {hasOverdraft && (
                  <span className="text-[var(--color-negative)] font-medium">
                    {' '}
                    · Overdraft deducted
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Differentiated Action Hierarchy */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              id="btn-bank-transfer"
              type="button"
              onClick={onNewTransferClick}
              className="af-btn-primary inline-flex items-center justify-center gap-2 px-4 sm:px-5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]"
            >
              <ArrowRightLeft className="w-4 h-4 shrink-0" />
              <span>Transfer Funds</span>
            </button>

            <button
              id="btn-add-account"
              type="button"
              onClick={onNewAccountClick}
              className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0" />
              <span>Add Account</span>
            </button>

            <button
              id="btn-add-fd"
              type="button"
              onClick={onNewFDClick}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] hover:brightness-110 cursor-pointer whitespace-nowrap shrink-0 transition-all"
            >
              <PiggyBank className="w-4 h-4 shrink-0" />
              <span>New FD</span>
            </button>

            {onExportPdfClick && (
              <button
                id="btn-bank-export-pdf"
                type="button"
                onClick={onExportPdfClick}
                className="inline-flex items-center justify-center gap-1.5 px-3 min-h-[44px] rounded-xl text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] border border-transparent hover:border-[var(--color-border-default)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                title="Export Bank Statements PDF"
              >
                <FileDown className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Hairline Balance-Sheet Composition Strip (NO nested 4-box grid!) */}
        <div className="pt-5 border-t border-[var(--color-divider)] grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 sm:divide-x sm:divide-[var(--color-divider)]">
          {/* Liquid Bank Balance */}
          <div className="sm:pr-6 space-y-1">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] font-medium">
              <span>{inactiveAccountCount > 0 ? 'Available Funds (Active)' : 'Net Liquid Balance'}</span>
              {totalMagnitude > 0 && (
                <span className="tabular-nums text-[var(--color-text-dim)]">{liquidPct}%</span>
              )}
            </div>
            <MoneyDisplay
              amount={inactiveAccountCount > 0 ? availableLiquidBalance : netBankBalance}
              size="lg"
              className={
                (inactiveAccountCount > 0 ? availableLiquidBalance : netBankBalance) < 0
                  ? 'text-[var(--color-negative)] af-tabular-num'
                  : 'text-[var(--color-text-primary)] af-tabular-num'
              }
            />
            <p className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              {activeAccountCount} active bank account{activeAccountCount === 1 ? '' : 's'}
              {inactiveAccountCount > 0
                ? ` · ${inactiveAccountCount} inactive held separately`
                : ''}
            </p>
          </div>

          {/* Fixed Deposits */}
          <div className="sm:px-6 space-y-1">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] font-medium">
              <span>Fixed Deposits</span>
              {totalMagnitude > 0 && (
                <span className="tabular-nums text-[var(--color-text-dim)]">{fdPct}%</span>
              )}
            </div>
            <MoneyDisplay
              amount={totalFDBalance}
              size="lg"
              className="text-[var(--color-positive)] af-tabular-num"
            />
            <p className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              {activeFDCount} active deposit{activeFDCount === 1 ? '' : 's'}
              {weightedAvgFDRate > 0 ? ` · ${weightedAvgFDRate.toFixed(2)}% avg p.a.` : ''}
            </p>
          </div>

          {/* Overdraft Liabilities */}
          <div className="sm:pl-6 space-y-1">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-muted)] font-medium">
              <span className="inline-flex items-center gap-1.5">
                {hasOverdraft && <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-negative)]" />}
                <span>Overdraft Exposure</span>
              </span>
              {hasOverdraft && totalMagnitude > 0 && (
                <span className="tabular-nums text-[var(--color-negative)]">{overdraftPct}%</span>
              )}
            </div>
            <MoneyDisplay
              amount={totalOverdraft}
              size="lg"
              className={
                hasOverdraft
                  ? 'text-[var(--color-negative)] af-tabular-num'
                  : 'text-[var(--color-text-muted)] af-tabular-num'
              }
            />
            <p className="text-[11px] text-[var(--color-text-dim)]">
              {hasOverdraft ? 'Classified as bank liability' : 'No drawn overdraft balance'}
            </p>
          </div>
        </div>

        {/* Integrated Asset vs Liability Distribution Bar */}
        {totalMagnitude > 0 && (
          <div className="space-y-2 pt-1">
            <div
              className="h-2 w-full rounded-full overflow-hidden flex bg-[var(--color-bg-subtle)]"
              role="img"
              aria-label={`Distribution: Liquid ${liquidPct}%, Fixed Deposits ${fdPct}%, Overdraft ${overdraftPct}%`}
            >
              {totalPositiveAssets > 0 && (
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${(totalPositiveAssets / totalMagnitude) * 100}%`,
                    backgroundColor: 'var(--color-accent-primary)',
                  }}
                />
              )}
              {totalFDBalance > 0 && (
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${(totalFDBalance / totalMagnitude) * 100}%`,
                    backgroundColor: 'var(--color-positive)',
                  }}
                />
              )}
              {totalOverdraft > 0 && (
                <div
                  className="h-full transition-all duration-500"
                  style={{
                    width: `${(totalOverdraft / totalMagnitude) * 100}%`,
                    backgroundColor: 'var(--color-negative)',
                  }}
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-[var(--color-text-muted)]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: 'var(--color-accent-primary)' }}
                  />
                  <span>Liquid Balances</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-sm shrink-0"
                    style={{ backgroundColor: 'var(--color-positive)' }}
                  />
                  <span>Fixed Deposits</span>
                </span>
                {hasOverdraft && (
                  <span className="inline-flex items-center gap-1.5 text-[var(--color-negative)]">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: 'var(--color-negative)' }}
                    />
                    <span>Overdraft Liability</span>
                  </span>
                )}
              </div>
              <span className="tabular-nums text-[var(--color-text-dim)]">
                Asset / Liability mix
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
