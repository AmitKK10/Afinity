import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { DigitalWallet } from '../../types';
import { formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';
import { Layers, EyeOff } from 'lucide-react';

interface WalletDistributionChartProps {
  wallets: DigitalWallet[];
}

const PALETTE = [
  '#c9851e', // Warm Amber / Gold
  '#2f6fca', // Cobalt Blue
  '#1d7fa6', // Cerulean
  '#2e8a62', // Emerald
  '#6b4bc4', // Plum Violet
  '#0b87c4', // Sky Cyan
  '#b54c7a', // Rose
  '#7b6b57', // Warm Taupe
];

const WalletTooltip: React.FC<any> = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    return (
      <div
        data-ui-v2=""
        className="border p-2.5 rounded-xl shadow-[var(--card-shadow-elevated)] text-xs"
        style={{
          backgroundColor: 'var(--chart-tooltip-bg)',
          borderColor: 'var(--chart-tooltip-border)',
          color: 'var(--chart-tooltip-text)',
        }}
      >
        <p className="font-semibold text-[var(--color-text-primary)]">{item.name}</p>
        <p className="mt-0.5 tabular-nums font-semibold text-[var(--color-accent-primary-hover)]">
          {formatRupee(item.balance)} ({item.percentage}%)
        </p>
      </div>
    );
  }
  return null;
};

export const WalletDistributionChart: React.FC<WalletDistributionChartProps> = ({ wallets }) => {
  const isPrivate = getGlobalDisplayPreferences().privacyMode;
  const activeWallets = wallets.filter((w) => w.status !== 'archived' && w.status !== 'closed');
  const positiveWallets = activeWallets.filter((w) => Number(w.balance || 0) > 0);
  const totalPositive = positiveWallets.reduce((acc, w) => acc + Number(w.balance || 0), 0);

  if (activeWallets.length === 0) return null;

  const data = positiveWallets.map((w, idx) => {
    const bal = Number(w.balance || 0);
    const pct = totalPositive > 0 ? (bal / totalPositive) * 100 : 0;
    return {
      id: w.id,
      name: w.displayName || w.name,
      balance: bal,
      percentage: pct.toFixed(1),
      color: PALETTE[idx % PALETTE.length],
      includeInNetWorth: w.includeInNetWorth !== false,
    };
  });

  return (
    <div
      id="wallet-distribution-section"
      data-ui-v2=""
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-5 shadow-[var(--card-shadow)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--color-info)]" />
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)]">
            Wallet Allocation
          </h3>
        </div>
        <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
          Positive total:{' '}
          <strong className="text-[var(--color-text-primary)]">
            {formatRupee(totalPositive)}
          </strong>
        </span>
      </div>

      {totalPositive === 0 ? (
        <div className="py-6 text-center text-xs text-[var(--color-text-dim)]">
          No positive wallet balances to chart yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Donut Chart */}
          <div className="md:col-span-4 h-44 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={3}
                  dataKey="balance"
                  stroke="none"
                >
                  {data.map((entry) => (
                    <Cell key={entry.id} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<WalletTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-[0.12em] font-semibold">
                Active
              </span>
              <span className="font-display text-lg text-[var(--color-text-primary)] tabular-nums leading-tight mt-0.5">
                {positiveWallets.length}
              </span>
            </div>
          </div>

          {/* Hairline Allocation Bars */}
          <div className="md:col-span-8 space-y-3">
            {data.map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="font-medium text-[var(--color-text-primary)] truncate">
                      {item.name}
                    </span>
                    {!item.includeInNetWorth && (
                      <span className="text-[10px] font-semibold text-[var(--color-warning)] inline-flex items-center gap-0.5 shrink-0">
                        <EyeOff className="w-3 h-3" />
                        Excluded
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 tabular-nums shrink-0">
                    <span className="text-[11px] text-[var(--color-text-dim)]">
                      {isPrivate ? '••%' : `${item.percentage}%`}
                    </span>
                    <strong className="text-[var(--color-text-primary)]">
                      {formatRupee(item.balance)}
                    </strong>
                  </div>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
