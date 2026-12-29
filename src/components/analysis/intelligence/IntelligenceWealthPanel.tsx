import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import { formatRupee } from '../../../utils/formatters';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceWealthPanel: React.FC<Props> = ({ data }) => {
  const { wealthSection } = data;

  const assetRows = [
    { label: 'Bank Available Balance', value: wealthSection.bankAvailableBalance, note: 'Spendable liquid funds' },
    { label: 'ASBA Blocked Capital (IPO Lien)', value: wealthSection.ipoBlockedFunds, note: 'Added back once; still your asset' },
    { label: 'Fixed Deposits', value: wealthSection.fixedDepositsTotal, note: 'Current estimated / principal' },
    { label: 'Cash Vaults', value: wealthSection.cashVaultTotal, note: 'Physical cash holdings' },
    { label: 'Digital Wallets', value: wealthSection.walletTotal, note: 'Included in net worth' },
    { label: 'Investment Portfolio', value: wealthSection.investmentsTotal, note: 'Equities, MFs, Gold, SGB' },
    { label: 'Card Overpayment Credits', value: wealthSection.creditCardOverpaymentCredits, note: 'Negative card balances' },
    { label: 'Pending Receivables', value: wealthSection.receivablesTotal, note: 'Owed by others (non-cash)' },
  ];

  const liabilityRows = [
    { label: 'Credit Card Outstanding Dues', value: wealthSection.creditCardDues, note: 'Active statement & unbilled' },
    { label: 'Pending Payables', value: wealthSection.payablesTotal, note: 'Owed to others (no auto-offset)' },
    { label: 'Bank / Wallet Overdrafts', value: wealthSection.overdraftsTotal, note: 'Negative liquid balances' },
  ];

  return (
    <div className="space-y-5" id="intel-panel-wealth">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 af-tabular-num">
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Assets</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-positive)] block mt-0.5">
            {formatRupee(wealthSection.totalAssets)}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Liabilities</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-negative)] block mt-0.5">
            {formatRupee(wealthSection.totalLiabilities)}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Liquid Share</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] block mt-0.5">
            {wealthSection.liquidSharePct !== null ? `${wealthSection.liquidSharePct.toFixed(1)}%` : 'N/A'}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">Invested Share</span>
          <span className="font-heading text-lg font-semibold text-[var(--color-info)] block mt-0.5">
            {wealthSection.investedSharePct !== null ? `${wealthSection.investedSharePct.toFixed(1)}%` : 'N/A'}
          </span>
        </div>
      </div>

      {/* Balance Sheet Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--color-divider)] flex items-center justify-between text-xs">
            <span className="font-heading font-semibold text-[var(--color-text-primary)]">Asset Classes</span>
            <span className="font-semibold text-[var(--color-positive)] af-tabular-num">
              {formatRupee(wealthSection.totalAssets)}
            </span>
          </div>
          <div className="divide-y divide-[var(--color-divider)] af-tabular-num">
            {assetRows.map((row) => (
              <div key={row.label} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--color-text-primary)] truncate">{row.label}</p>
                  <p className="text-[10px] text-[var(--color-text-muted)] truncate">{row.note}</p>
                </div>
                <span className="font-semibold text-[var(--color-text-primary)] whitespace-nowrap">
                  {formatRupee(row.value)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden self-start">
          <div className="px-4 py-2.5 border-b border-[var(--color-divider)] flex items-center justify-between text-xs">
            <span className="font-heading font-semibold text-[var(--color-text-primary)]">Liabilities</span>
            <span className="font-semibold text-[var(--color-negative)] af-tabular-num">
              {formatRupee(wealthSection.totalLiabilities)}
            </span>
          </div>
          <div className="divide-y divide-[var(--color-divider)] af-tabular-num">
            {liabilityRows.map((row) => (
              <div key={row.label} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[var(--color-text-primary)] truncate">{row.label}</p>
                  <p className="text-[10px] text-[var(--color-text-muted)] truncate">{row.note}</p>
                </div>
                <span className="font-semibold text-[var(--color-negative)] whitespace-nowrap">
                  {formatRupee(row.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ASBA Blocked Capital Reconciliation */}
      <div className="rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {wealthSection.asbaReconciled ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[var(--color-warning)] shrink-0" aria-hidden="true" />
            )}
            <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
              ASBA Blocked Capital Reconciliation
            </h3>
          </div>
          <span
            className="text-xs font-semibold af-tabular-num"
            style={{ color: wealthSection.asbaReconciled ? 'var(--color-positive)' : 'var(--color-warning)' }}
          >
            {wealthSection.asbaReconciled
              ? 'Reconciled · ₹0 double-count'
              : `Variance: ${formatRupee(wealthSection.asbaReconciliationDiff)}`}
          </span>
        </div>

        <p className="text-[11px] text-[var(--color-text-secondary)] af-tabular-num">
          Bank Available ({formatRupee(wealthSection.bankAvailableBalance)}) + Active ASBA Lien ({formatRupee(wealthSection.ipoBlockedFunds)}) = Total Bank Wealth ({formatRupee(wealthSection.bankTotalIncludingAsba)}).
        </p>

        {wealthSection.asbaRows.length === 0 ? (
          <p className="text-xs text-[var(--color-text-muted)]">
            No active IPO applications recorded.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
            <table className="w-full text-xs text-left min-w-[520px]">
              <thead className="border-b border-[var(--color-divider)] text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-semibold">IPO</th>
                  <th className="px-3 py-2 font-semibold">Bank</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold text-right">Applied</th>
                  <th className="px-3 py-2 font-semibold text-right">ASBA Blocked</th>
                  <th className="px-3 py-2 font-semibold text-right">Allotted</th>
                  <th className="px-3 py-2 font-semibold text-right">Refunded</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)] af-tabular-num">
                {wealthSection.asbaRows.map((row) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2 font-medium text-[var(--color-text-primary)]">{row.companyName}</td>
                    <td className="px-3 py-2 text-[var(--color-text-secondary)]">{row.bankName}</td>
                    <td className="px-3 py-2 uppercase text-[10px] text-[var(--color-text-muted)]">{row.ipoStatus}</td>
                    <td className="px-3 py-2 text-right">{formatRupee(row.applicationAmount)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--color-info)]">
                      {formatRupee(row.blockedAmount)}
                    </td>
                    <td className="px-3 py-2 text-right">{formatRupee(row.allottedAmount)}</td>
                    <td className="px-3 py-2 text-right text-[var(--color-positive)]">{formatRupee(row.refundAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
