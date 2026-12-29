import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import type { ComprehensiveFinancialIntelligence } from '../../../utils/financialIntelligence';
import {
  formatRupee,
  formatSignedRupee,
  getGlobalDisplayPreferences,
  PRIVACY_MASK,
} from '../../../utils/formatters';
import { ChartTooltipCard, useChartTheme } from '../../ui/ChartTheme';

interface Props {
  data: ComprehensiveFinancialIntelligence;
}

export const IntelligenceCashflowPanel: React.FC<Props> = ({ data }) => {
  const chart = useChartTheme();
  const isPrivate = getGlobalDisplayPreferences().privacyMode;
  const { cashflowSection } = data;
  const axisFmt = (val: number) =>
    isPrivate ? PRIVACY_MASK : formatRupee(val, { compact: true, maskIfPrivate: false });

  const flowBreakdown = [
    {
      code: 'A',
      label: 'Consumption Income & Net Spending',
      value: formatSignedRupee(cashflowSection.operatingSurplus),
      sub: `${formatRupee(cashflowSection.consumptionIncome)} in − ${formatRupee(cashflowSection.consumptionNetExpense)} net out`,
      tone:
        cashflowSection.operatingSurplus >= 0
          ? 'var(--color-positive)'
          : 'var(--color-negative)',
      badge: 'Operating Surplus',
    },
    {
      code: 'B',
      label: 'Internal Account Transfers',
      value: formatRupee(cashflowSection.internalTransfers),
      sub: `${cashflowSection.counts.transfers} self-transfers`,
      tone: 'var(--color-text-secondary)',
      badge: 'Balance-Neutral',
    },
    {
      code: 'C',
      label: 'Credit Card Repayments',
      value: formatRupee(cashflowSection.creditCardRepayments),
      sub: `${cashflowSection.counts.cardPayments} debt settlements`,
      tone: 'var(--color-warning)',
      badge: 'NW-Neutral',
    },
    {
      code: 'D',
      label: 'Investment Contributions',
      value: formatRupee(cashflowSection.investmentContributions),
      sub: `${cashflowSection.counts.investments} capital allocations`,
      tone: 'var(--color-accent-primary)',
      badge: 'Not Consumption',
    },
    {
      code: 'E',
      label: 'Receivable / Payable Settlements',
      value: formatRupee(
        cashflowSection.relationshipSettlementsIn + cashflowSection.relationshipSettlementsOut
      ),
      sub: `Received ${formatRupee(cashflowSection.relationshipSettlementsIn)} · Paid ${formatRupee(cashflowSection.relationshipSettlementsOut)}`,
      tone: 'var(--color-text-secondary)',
      badge: 'Balance Sheet',
    },
    {
      code: 'F',
      label: 'Refunds & Cashback Adjustments',
      value: formatRupee(cashflowSection.refundsIn + cashflowSection.cashbackIn),
      sub: `Refunds ${formatRupee(cashflowSection.refundsIn)} · Cashback ${formatRupee(cashflowSection.cashbackIn)}`,
      tone: 'var(--color-positive)',
      badge: 'Adjustments',
    },
  ];

  return (
    <div className="space-y-5" id="intel-panel-cashflow">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 af-tabular-num">
        <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">
            Operating Surplus (Income − Net Spending)
          </span>
          <span
            className="font-display text-2xl font-medium block mt-1"
            style={{
              color:
                cashflowSection.operatingSurplus >= 0
                  ? 'var(--color-positive)'
                  : 'var(--color-negative)',
            }}
          >
            {formatSignedRupee(cashflowSection.operatingSurplus)}
          </span>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            Excludes transfers, card repayments, investments &amp; settlements
          </span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <span className="text-[11px] text-[var(--color-text-muted)] block">
            Net External Cash Movement (After Investments)
          </span>
          <span
            className="font-display text-2xl font-medium block mt-1"
            style={{
              color:
                cashflowSection.netExternalCashMovement >= 0
                  ? 'var(--color-accent-primary)'
                  : 'var(--color-negative)',
            }}
          >
            {formatSignedRupee(cashflowSection.netExternalCashMovement)}
          </span>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            Operating Surplus minus {formatRupee(cashflowSection.investmentContributions)} capital invested
          </span>
        </div>
      </div>

      {/* Separated A–F Accounting Ledger */}
      <div className="divide-y divide-[var(--color-divider)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] af-tabular-num">
        {flowBreakdown.map((item) => (
          <div
            key={item.code}
            className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="font-heading text-xs font-semibold text-[var(--color-info)] w-5 shrink-0 pt-0.5">
                {item.code}.
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-[var(--color-text-primary)]">{item.label}</p>
                <p className="text-[11px] text-[var(--color-text-muted)]">{item.sub}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-heading text-sm font-semibold" style={{ color: item.tone }}>
                {item.value}
              </div>
              <div className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wider">
                {item.badge}
              </div>
            </div>
          </div>
        ))}
      </div>

      {cashflowSection.monthlyBuckets.length > 0 && (
        <div className="h-[240px] w-full rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] p-3">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={cashflowSection.monthlyBuckets.slice(-12)} margin={{ top: 8, right: 10, left: -4, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={chart.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={axisFmt} tick={{ fill: chart.axis, fontSize: 10 }} axisLine={false} tickLine={false} width={58} />
              <Tooltip
                cursor={{ fill: chart.cursorFill, radius: 6 }}
                content={(props) => (
                  <ChartTooltipCard
                    active={props.active}
                    label={props.label}
                    payload={props.payload as never}
                    formatValue={(v) => formatRupee(Number(v))}
                  />
                )}
              />
              <Bar dataKey="income" name="Income" fill={chart.positive} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="netExpense" name="Net Spend" fill={chart.negative} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Bar dataKey="investments" name="Investments" fill={chart.primary} radius={[4, 4, 0, 0]} maxBarSize={22} />
              <Line type="monotone" dataKey="operatingSurplus" name="Surplus" stroke={chart.warning} strokeWidth={2} dot={{ r: 3 }} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
