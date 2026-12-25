import React from 'react';
import { Landmark, ArrowUpRight, ArrowDownRight, ShieldCheck, Percent, Layers, PiggyBank, FileText } from 'lucide-react';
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
  return (
    <div
      id="afinity-bank-dashboard-hero"
      className="af-hero relative overflow-hidden rounded-2xl p-5 sm:p-6 lg:p-7"
    >
      <div className="relative z-10 space-y-5">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-accent-primary)]">
              <Landmark className="w-4 h-4" />
              <span>Banking &amp; Term Deposits</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-text-primary)] tracking-tight font-heading">
              Bank Position &amp; Liquidity
            </h1>
            <p className="text-xs sm:text-sm text-[var(--color-text-muted)]">
              Aggregated savings, salary, overdrafts, and fixed deposits across all institutions
            </p>
          </div>

          {/* Quick Action CTAs */}
          <div className="flex flex-wrap items-center gap-2">
            {onExportPdfClick && (
              <button
                id="btn-bank-export-pdf"
                type="button"
                onClick={onExportPdfClick}
                className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
                title="Export Bank Statements PDF"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Export PDF</span>
              </button>
            )}
            <button
              id="btn-bank-transfer"
              type="button"
              onClick={onNewTransferClick}
              className="af-btn-primary inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
            >
              <ArrowUpRight className="w-4 h-4" />
              <span>Transfer Funds</span>
            </button>
            <button
              id="btn-add-fd"
              type="button"
              onClick={onNewFDClick}
              className="af-btn-secondary inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
            >
              <PiggyBank className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              <span>Add FD</span>
            </button>
            <button
              id="btn-add-account"
              type="button"
              onClick={onNewAccountClick}
              className="af-btn-secondary inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer font-heading whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Add Account</span>
            </button>
          </div>
        </div>

        {/* Primary Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-1">
          <div className="af-card-subtle p-4 rounded-xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">Net Bank Balance</span>
              <Landmark className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            </div>
            <MoneyDisplay
              amount={bankPosition?.netBankBalance ?? 0}
              size="lg"
              className={(bankPosition?.netBankBalance ?? 0) < 0 ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'}
            />
            <div className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              {bankPosition?.activeAccountCount ?? 0} active account{(bankPosition?.activeAccountCount ?? 0) === 1 ? '' : 's'}
            </div>
          </div>

          <div className="af-card-subtle p-4 rounded-xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">Fixed Deposits</span>
              <PiggyBank className="w-3.5 h-3.5 text-[var(--color-positive)]" />
            </div>
            <MoneyDisplay
              amount={bankPosition?.totalFDBalance ?? 0}
              size="lg"
              className="text-[var(--color-positive)]"
            />
            <div className="text-[11px] text-[var(--color-text-dim)] flex items-center gap-1 tabular-nums">
              <span>{bankPosition?.activeFDCount ?? 0} deposit{(bankPosition?.activeFDCount ?? 0) === 1 ? '' : 's'}</span>
              <span>· Avg {(bankPosition?.weightedAvgFDRate ?? 0).toFixed(2)}% p.a.</span>
            </div>
          </div>

          <div className="af-card-subtle p-4 rounded-xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-text-muted)]">Overdrafts</span>
              <ArrowDownRight className="w-3.5 h-3.5 text-[var(--color-negative)]" />
            </div>
            <MoneyDisplay
              amount={bankPosition?.totalOverdraftLiabilities ?? 0}
              size="lg"
              className={(bankPosition?.totalOverdraftLiabilities ?? 0) > 0 ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-muted)]'}
            />
            <div className="text-[11px] text-[var(--color-text-dim)]">
              {(bankPosition?.totalOverdraftLiabilities ?? 0) > 0 ? 'Treated as liability' : 'No active overdraft'}
            </div>
          </div>

          <div className="af-card-subtle p-4 rounded-xl space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--color-accent-primary)]">Total Bank Position</span>
              <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            </div>
            <MoneyDisplay
              amount={bankPosition?.totalBankNetPosition ?? 0}
              size="lg"
              className="text-[var(--color-text-primary)] font-bold"
            />
            <div className="text-[11px] text-[var(--color-text-dim)]">
              Included in Net Worth
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
