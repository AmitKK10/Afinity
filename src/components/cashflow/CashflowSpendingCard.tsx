import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ChevronDown, ChevronUp, PieChart as PieChartIcon } from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import type { CategorySpendingBucket } from '../../utils/cashflowDisplayPrefs';
import { cn } from '../../utils/cn';

interface CashflowSpendingCardProps {
  buckets: CategorySpendingBucket[];
  netSpendingTotal: number;
  activeCategoryFilter: string;
  onSelectCategory: (categoryName: string) => void;
  periodLabel: string;
}

const CHART_PALETTE = [
  'var(--chart-1, #2b6cb0)',
  'var(--chart-2, #b8965c)',
  'var(--chart-3, #2f855a)',
  'var(--chart-4, #c53030)',
  'var(--chart-5, #6b46c1)',
  'var(--color-text-muted)',
];

export const CashflowSpendingCard: React.FC<CashflowSpendingCardProps> = ({
  buckets,
  netSpendingTotal,
  activeCategoryFilter,
  onSelectCategory,
  periodLabel,
}) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const chartData = useMemo(() => {
    const top = buckets.slice(0, 5);
    const rest = buckets.slice(5);
    const result = top.map((b, i) => ({
      name: b.name,
      value: b.netAmount,
      percentage: b.percentage,
      color: CHART_PALETTE[i % CHART_PALETTE.length],
    }));
    if (rest.length > 0) {
      const otherSum = rest.reduce((s, r) => s + r.netAmount, 0);
      if (otherSum > 0) {
        result.push({
          name: 'Other',
          value: Math.round(otherSum * 100) / 100,
          percentage: netSpendingTotal > 0 ? Math.round((otherSum / netSpendingTotal) * 100) : 0,
          color: CHART_PALETTE[5],
        });
      }
    }
    return result;
  }, [buckets, netSpendingTotal]);

  return (
    <section
      className="af-card rounded-2xl p-5 sm:p-6 space-y-4 min-w-0"
      data-ui-v2="true"
      aria-label="Category spending distribution"
    >
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div className="min-w-0">
          <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
            Allocation
          </span>
          <h2 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] mt-0.5">
            Spending by Category
          </h2>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
            Net spending after refunds &amp; cashback · Click to filter
          </p>
        </div>
        {activeCategoryFilter !== 'ALL' && (
          <button
            type="button"
            onClick={() => onSelectCategory('ALL')}
            className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border border-[var(--color-border-subtle)] text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer whitespace-nowrap"
          >
            Clear filter
          </button>
        )}
      </div>

      {buckets.length === 0 || netSpendingTotal <= 0 ? (
        <div className="py-10 px-4 text-center space-y-2">
          <div className="w-11 h-11 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center mx-auto text-[var(--color-text-dim)]">
            <PieChartIcon className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            No net spending in {periodLabel}
          </p>
          <p className="text-xs text-[var(--color-text-muted)] max-w-xs mx-auto">
            Category distribution appears automatically once expense entries exist for the selected period.
          </p>
        </div>
      ) : (
        <div className="space-y-4 min-w-0">
          {/* Donut Chart with Centered Total */}
          <div className="relative h-48 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="none"
                  onClick={(entry) => {
                    if (entry?.name && entry.name !== 'Other') {
                      onSelectCategory(activeCategoryFilter === entry.name ? 'ALL' : entry.name);
                    }
                  }}
                >
                  {chartData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={entry.color}
                      opacity={
                        activeCategoryFilter === 'ALL' || activeCategoryFilter === entry.name ? 1 : 0.35
                      }
                      style={{ cursor: entry.name !== 'Other' ? 'pointer' : 'default' }}
                      aria-label={`${entry.name} ${idx + 1}`}
                    />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value: unknown) => formatRupee(Number(value || 0))}
                  contentStyle={{
                    backgroundColor: 'var(--color-bg-elevated)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: 'var(--color-text-primary)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] font-medium">
                Net Spend
              </span>
              <span className="font-heading text-base font-semibold text-[var(--color-text-primary)] af-tabular-num mt-0.5">
                {formatRupee(netSpendingTotal)}
              </span>
            </div>
          </div>

          {/* Drill-down Category Ledger List */}
          <div className="divide-y divide-[var(--color-divider)] max-h-[380px] overflow-y-auto pr-1">
            {buckets.map((cat, idx) => {
              const isActive = activeCategoryFilter === cat.name;
              const isExpanded = expandedCategory === cat.categoryId;
              const dotColor = CHART_PALETTE[Math.min(idx, CHART_PALETTE.length - 1)];

              return (
                <div key={cat.categoryId} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCategory(isActive ? 'ALL' : cat.name)}
                      className={cn(
                        'flex items-center gap-2 min-w-0 text-left cursor-pointer group flex-1',
                        isActive ? 'text-[var(--color-accent-primary)]' : 'text-[var(--color-text-primary)]'
                      )}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: dotColor }}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-semibold truncate group-hover:text-[var(--color-accent-primary)] transition-colors">
                        {cat.name}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num shrink-0">
                        ({cat.count})
                      </span>
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-[var(--color-text-primary)] af-tabular-num">
                        {formatRupee(cat.netAmount)}
                      </span>
                      <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num w-8 text-right">
                        {cat.percentage}%
                      </span>
                      {cat.subcategories.length > 0 && (
                        <button
                          type="button"
                          aria-label={isExpanded ? `Collapse ${cat.name} subcategories` : `Expand ${cat.name} subcategories`}
                          onClick={() => setExpandedCategory(isExpanded ? null : cat.categoryId)}
                          className="p-1 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Proportional Hairline Bar */}
                  <div
                    className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(2, cat.percentage))}%`,
                        backgroundColor: dotColor,
                        opacity: activeCategoryFilter === 'ALL' || isActive ? 1 : 0.4,
                      }}
                    />
                  </div>

                  {/* Subcategory Drill-down */}
                  {isExpanded && cat.subcategories.length > 0 && (
                    <div className="mt-2 pl-4 space-y-1">
                      {cat.subcategories.map((sub) => (
                        <div
                          key={sub.name}
                          className="flex items-center justify-between text-[11px] text-[var(--color-text-muted)]"
                        >
                          <span className="truncate">
                            {sub.name} <span className="text-[var(--color-text-dim)]">({sub.count})</span>
                          </span>
                          <span className="af-tabular-num text-[var(--color-text-secondary)]">
                            {formatRupee(sub.netAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
