import React from 'react';
import { Layers } from 'lucide-react';
import { CashDenomination } from '../../types';
import { formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';

interface CashVaultAnalyticsProps {
  denominations: CashDenomination[];
  totalCash: number;
}

export const CashVaultAnalytics: React.FC<CashVaultAnalyticsProps> = ({
  denominations,
  totalCash,
}) => {
  const isPrivate = getGlobalDisplayPreferences().privacyMode;

  let highValue = 0; // ₹2000, ₹500, ₹200
  let highUnits = 0;
  let midValue = 0; // ₹100, ₹50
  let midUnits = 0;
  let smallValue = 0; // ₹20, ₹10, ₹5, ₹2, ₹1
  let smallUnits = 0;

  denominations.forEach((d) => {
    const explicitSum = Number(d.oldCount || 0) + Number(d.newCount || 0);
    const count = Math.max(0, explicitSum > 0 ? explicitSum : Number(d.count || 0));
    const val = d.denomination * count;

    if (d.denomination >= 200) {
      highValue += val;
      highUnits += count;
    } else if (d.denomination >= 50) {
      midValue += val;
      midUnits += count;
    } else {
      smallValue += val;
      smallUnits += count;
    }
  });

  const computedTotal = highValue + midValue + smallValue;
  const effectiveTotal = computedTotal > 0 ? computedTotal : Math.max(0, totalCash);
  const pct = (v: number) => (effectiveTotal > 0 ? Math.min(100, (v / effectiveTotal) * 100) : 0);

  const highPct = pct(highValue);
  const midPct = pct(midValue);
  const smallPct = pct(smallValue);

  const tiers = [
    {
      key: 'high',
      label: 'High Value',
      range: '₹2000 · ₹500 · ₹200',
      value: highValue,
      units: highUnits,
      percent: highPct,
      barColor: 'var(--color-accent-primary-hover)',
    },
    {
      key: 'mid',
      label: 'Everyday Notes',
      range: '₹100 · ₹50',
      value: midValue,
      units: midUnits,
      percent: midPct,
      barColor: 'var(--color-info)',
    },
    {
      key: 'small',
      label: 'Change & Coins',
      range: '₹20 · ₹10 · ₹5 · ₹2 · ₹1',
      value: smallValue,
      units: smallUnits,
      percent: smallPct,
      barColor: 'var(--color-positive)',
    },
  ];

  const maskUnits = (u: number) =>
    isPrivate ? '•• units' : `${u.toLocaleString('en-IN')} ${u === 1 ? 'unit' : 'units'}`;

  return (
    <div
      id="afinity-cash-analytics"
      data-ui-v2=""
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-5 space-y-4 shadow-[var(--card-shadow)]"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] tracking-tight">
            Denomination Composition
          </h3>
        </div>
        <span className="text-[11px] text-[var(--color-text-dim)]">
          Value-weighted share · {isPrivate ? '••' : (highUnits + midUnits + smallUnits).toLocaleString('en-IN')} pieces
        </span>
      </div>

      {/* Unified Value-Weighted Proportion Bar */}
      <div
        className="w-full h-2.5 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden flex"
        role="img"
        aria-label="Value-weighted denomination distribution"
      >
        {effectiveTotal > 0 ? (
          <>
            {highPct > 0 && (
              <div
                style={{ width: `${highPct}%`, backgroundColor: 'var(--color-accent-primary-hover)' }}
                className="h-full transition-all duration-500"
                title={`High Value: ${highPct.toFixed(1)}%`}
              />
            )}
            {midPct > 0 && (
              <div
                style={{ width: `${midPct}%`, backgroundColor: 'var(--color-info)' }}
                className="h-full transition-all duration-500"
                title={`Everyday Notes: ${midPct.toFixed(1)}%`}
              />
            )}
            {smallPct > 0 && (
              <div
                style={{ width: `${smallPct}%`, backgroundColor: 'var(--color-positive)' }}
                className="h-full transition-all duration-500"
                title={`Change & Coins: ${smallPct.toFixed(1)}%`}
              />
            )}
          </>
        ) : (
          <div className="w-full h-full bg-[var(--color-border-subtle)]" />
        )}
      </div>

      {/* Hairline-Separated 3-Tier Summary (Value vs Unit Count explicitly separated) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)]">
        {tiers.map((tier, idx) => (
          <div
            key={tier.key}
            className={`py-2.5 sm:py-0 ${
              idx === 0 ? 'sm:pr-4' : idx === 1 ? 'sm:px-4' : 'sm:pl-4'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: tier.barColor }}
                />
                <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                  {tier.label}
                </span>
              </div>
              <span className="text-[11px] font-semibold tabular-nums text-[var(--color-text-secondary)] shrink-0">
                {tier.percent.toFixed(0)}%
              </span>
            </div>

            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span className="font-display text-lg text-[var(--color-text-primary)] tabular-nums leading-none">
                {formatRupee(tier.value)}
              </span>
              <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                {maskUnits(tier.units)}
              </span>
            </div>

            <div className="mt-1 text-[10px] text-[var(--color-text-dim)]">
              {tier.range}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
