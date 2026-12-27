import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Sector,
} from 'recharts';
import type { PieSectorShapeProps } from 'recharts/types/polar/Pie';
import {
  Banknote,
  Building2,
  TrendingUp,
  Wallet,
  HandCoins,
  CreditCard,
  ArrowRight,
} from 'lucide-react';
import { formatRupee } from '../../utils/formatters';
import { useChartTheme } from '../ui/ChartTheme';
import { cn } from '../../utils/cn';

interface AssetClassItem {
  id: string;
  name: string;
  category: 'cash' | 'bank' | 'investment' | 'wallet' | 'receivables' | 'credit' | 'payables';
  value: number;
  color: string;
  icon: React.ElementType;
  route: string;
  type: 'asset' | 'liability';
}

interface PortfolioDistributionDonutProps {
  cashTotal: number;
  bankTotal: number;
  walletTotal: number;
  investmentTotal: number;
  receivablesTotal: number;
  creditCardTotal: number;
  payablesTotal: number;
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  className?: string;
}

const renderPortfolioSectorShape = (props: PieSectorShapeProps, selectedIndex: number | null) => {
  const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill, index, isActive } = props;
  const expanded = isActive || (selectedIndex !== null && index === selectedIndex);
  return (
    <Sector
      cx={cx}
      cy={cy}
      innerRadius={expanded ? Math.max(0, innerRadius - 2) : innerRadius}
      outerRadius={expanded ? outerRadius + 6 : outerRadius}
      startAngle={startAngle}
      endAngle={endAngle}
      fill={fill}
      opacity={selectedIndex === null || expanded ? 1 : 0.42}
      style={{
        transition: 'opacity 180ms ease',
        cursor: 'pointer',
      }}
    />
  );
};

const PortfolioDistributionTooltip: React.FC<any> = ({ active, payload, viewMode }) => {
  if (active && payload && payload.length) {
    const item = payload[0].payload;
    return (
      <div
        className="border p-3 rounded-2xl shadow-lg text-xs space-y-1 min-w-[155px]"
        style={{
          backgroundColor: 'var(--chart-tooltip-bg)',
          borderColor: 'var(--chart-tooltip-border)',
          color: 'var(--chart-tooltip-text)',
        }}
      >
        <div className="flex items-center gap-1.5 font-semibold text-[var(--chart-tooltip-text)]">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
          <span>{item.name}</span>
        </div>
        <div className="font-heading text-sm font-semibold af-tabular-num text-[var(--chart-tooltip-text)]">
          {formatRupee(item.value)}
        </div>
        <div className="text-[11px] font-medium af-tabular-num text-[var(--color-accent-primary)]">
          {item.formattedPct}% of {viewMode === 'assets' ? 'Total Assets' : 'Portfolio'}
        </div>
      </div>
    );
  }
  return null;
};

export const PortfolioDistributionDonut: React.FC<PortfolioDistributionDonutProps> = ({
  cashTotal,
  bankTotal,
  walletTotal,
  investmentTotal,
  receivablesTotal,
  creditCardTotal,
  payablesTotal,
  totalAssets,
  totalLiabilities,
  className,
}) => {
  const navigate = useNavigate();
  const chartTheme = useChartTheme();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'assets' | 'all'>('assets');

  const assetItems = useMemo<AssetClassItem[]>(() => {
    const list: AssetClassItem[] = [
      {
        id: 'investments',
        name: 'Investments & Equities',
        category: 'investment',
        value: Math.max(0, investmentTotal),
        color: chartTheme.series[0],
        icon: TrendingUp,
        route: '/investments',
        type: 'asset',
      },
      {
        id: 'banks',
        name: 'Bank Accounts & FDs',
        category: 'bank',
        value: Math.max(0, bankTotal),
        color: chartTheme.series[1],
        icon: Building2,
        route: '/banks',
        type: 'asset',
      },
      {
        id: 'cash',
        name: 'Physical Cash Vault',
        category: 'cash',
        value: Math.max(0, cashTotal),
        color: chartTheme.series[2],
        icon: Banknote,
        route: '/cash-denominations',
        type: 'asset',
      },
      {
        id: 'wallets',
        name: 'Digital Wallets',
        category: 'wallet',
        value: Math.max(0, walletTotal),
        color: chartTheme.series[3],
        icon: Wallet,
        route: '/wallets',
        type: 'asset',
      },
      {
        id: 'receivables',
        name: 'Dues & Receivables',
        category: 'receivables',
        value: Math.max(0, receivablesTotal),
        color: chartTheme.series[4],
        icon: HandCoins,
        route: '/dues-receivables',
        type: 'asset',
      },
    ];
    return list.filter((item) => item.value > 0);
  }, [investmentTotal, bankTotal, cashTotal, walletTotal, receivablesTotal, chartTheme.series]);

  const grossAssets = useMemo(() => {
    const sum = assetItems.reduce((acc, item) => acc + item.value, 0);
    return Math.max(sum, totalAssets || 0);
  }, [assetItems, totalAssets]);

  const grossLiabilities = useMemo(() => {
    return Math.max(0, (creditCardTotal || 0) + (payablesTotal || 0), totalLiabilities || 0);
  }, [creditCardTotal, payablesTotal, totalLiabilities]);

  const netCapital = useMemo(() => grossAssets - grossLiabilities, [grossAssets, grossLiabilities]);

  const liabilityItems = useMemo<AssetClassItem[]>(() => {
    const list: AssetClassItem[] = [];
    if (creditCardTotal > 0) {
      list.push({
        id: 'credit_cards',
        name: 'Credit Card Dues',
        category: 'credit',
        value: creditCardTotal,
        color: chartTheme.negative,
        icon: CreditCard,
        route: '/credit',
        type: 'liability',
      });
    }
    if (payablesTotal > 0) {
      list.push({
        id: 'payables',
        name: 'Payables (You Owe)',
        category: 'payables',
        value: payablesTotal,
        color: chartTheme.warning,
        icon: HandCoins,
        route: '/dues-receivables',
        type: 'liability',
      });
    }
    return list;
  }, [creditCardTotal, payablesTotal, chartTheme.negative, chartTheme.warning]);

  const pieData = useMemo(() => {
    if (grossAssets <= 0 || assetItems.length === 0) return [];
    let roundedSum = 0;
    const mapped = assetItems.map((item) => {
      const rawPct = (item.value / grossAssets) * 100;
      const rounded = Math.round(rawPct * 10) / 10;
      roundedSum += rounded;
      return { ...item, percentage: rawPct, roundedPct: rounded };
    });

    const diff = Math.round((100.0 - roundedSum) * 10) / 10;
    if (diff !== 0 && mapped.length > 0) {
      let maxIdx = 0;
      let maxVal = mapped[0].value;
      for (let i = 1; i < mapped.length; i++) {
        if (mapped[i].value > maxVal) {
          maxVal = mapped[i].value;
          maxIdx = i;
        }
      }
      mapped[maxIdx].roundedPct = Math.round((mapped[maxIdx].roundedPct + diff) * 10) / 10;
    }

    return mapped.map((item) => ({ ...item, formattedPct: item.roundedPct.toFixed(1) }));
  }, [assetItems, grossAssets]);

  const activeItem = activeIndex !== null && pieData[activeIndex] ? pieData[activeIndex] : null;

  if (grossAssets === 0) return null;

  return (
    <motion.section
      id="portfolio-distribution-donut-section"
      data-ui-v2=""
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] as any }}
      className={cn(
        'p-5 sm:p-6 rounded-3xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shadow-sm space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Portfolio Allocation
          </span>
          <div className="flex items-baseline gap-2.5">
            <h3 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
              Asset Distribution
            </h3>
            <span className="text-xs text-[var(--color-text-muted)] af-tabular-num">
              {pieData.length} classes
            </span>
          </div>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              setViewMode('assets');
              setActiveIndex(null);
            }}
            className={cn(
              'px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer',
              viewMode === 'assets'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            Asset Classes
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode('all');
              setActiveIndex(null);
            }}
            className={cn(
              'px-3 py-1.5 rounded-full font-semibold transition-colors cursor-pointer',
              viewMode === 'all'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-text-inverse)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            )}
          >
            Net Capital
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Donut Visual */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="w-full h-56 sm:h-64 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  shape={(props: PieSectorShapeProps) =>
                    renderPortfolioSectorShape(props, activeIndex)
                  }
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={72}
                  outerRadius={96}
                  paddingAngle={2.5}
                  dataKey="value"
                  stroke="none"
                  onMouseEnter={(_data, index) => setActiveIndex(index)}
                  onMouseLeave={() => setActiveIndex(null)}
                  onClick={(entry) => {
                    const route = (entry?.payload as AssetClassItem | undefined)?.route;
                    if (route) navigate(route);
                  }}
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`donut-cell-${entry.id}-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PortfolioDistributionTooltip viewMode={viewMode} />} />
              </PieChart>
            </ResponsiveContainer>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
              {activeItem ? (
                <>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider line-clamp-1 max-w-[116px]"
                    style={{ color: activeItem.color }}
                  >
                    {activeItem.name}
                  </span>
                  <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] leading-tight mt-0.5 af-tabular-num">
                    {formatRupee(activeItem.value)}
                  </span>
                  <span className="text-[11px] font-medium text-[var(--color-text-muted)] af-tabular-num mt-0.5">
                    {activeItem.formattedPct}%
                  </span>
                </>
              ) : viewMode === 'all' ? (
                <>
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                    Net Capital
                  </span>
                  <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] leading-tight mt-1 af-tabular-num">
                    {formatRupee(netCapital)}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                    Assets − Liabilities
                  </span>
                </>
              ) : (
                <>
                  <span className="af-editorial-eyebrow text-[var(--color-text-muted)]">
                    Total Assets
                  </span>
                  <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)] leading-tight mt-1 af-tabular-num">
                    {formatRupee(grossAssets)}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-dim)] mt-0.5">
                    100% allocated
                  </span>
                </>
              )}
            </div>
          </div>

          <span className="text-[11px] text-[var(--color-text-dim)] text-center mt-1">
            Select any slice to inspect its module
          </span>
        </div>

        {/* Legend Rows */}
        <div className="lg:col-span-7 divide-y divide-[var(--color-divider)]">
          {pieData.map((item, idx) => {
            const Icon = item.icon;
            const isHovered = activeIndex === idx;
            return (
              <div
                key={item.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => navigate(item.route)}
                className={cn(
                  'py-3.5 px-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer select-none group',
                  isHovered ? 'bg-[var(--color-bg-subtle)]' : 'hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <Icon className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" />
                    <span className="text-[13px] font-semibold text-[var(--color-text-primary)] group-hover:text-[var(--color-accent-primary)] transition-colors truncate">
                      {item.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-right shrink-0">
                    <div>
                      <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                        {formatRupee(item.value)}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                        {item.formattedPct}%
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
                  </div>
                </div>

                <div className="w-full h-1 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
                  />
                </div>
              </div>
            );
          })}

          {viewMode === 'all' && (
            <div className="pt-4 space-y-3">
              {liabilityItems.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--color-negative)]">
                    <span className="af-editorial-eyebrow">Liabilities Offset</span>
                    <span className="af-tabular-num">−{formatRupee(grossLiabilities)}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {liabilityItems.map((liab) => {
                      const LiabIcon = liab.icon;
                      return (
                        <button
                          key={liab.id}
                          type="button"
                          onClick={() => navigate(liab.route)}
                          className="p-2.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-between cursor-pointer text-left"
                        >
                          <span className="flex items-center gap-2 min-w-0 text-xs font-medium text-[var(--color-text-primary)]">
                            <LiabIcon className="w-3.5 h-3.5 text-[var(--color-negative)] shrink-0" />
                            <span className="truncate">{liab.name}</span>
                          </span>
                          <span className="text-xs font-semibold text-[var(--color-negative)] af-tabular-num shrink-0 ml-2">
                            −{formatRupee(liab.value)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[var(--color-positive)] font-medium">
                  Zero liabilities recorded · Net Capital equals Total Assets
                </p>
              )}

              <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                    Net Capital (Net Worth)
                  </span>
                  <span className="text-[10px] text-[var(--color-text-dim)] af-tabular-num">
                    {formatRupee(grossAssets)} − {formatRupee(grossLiabilities)}
                  </span>
                </div>
                <span className="font-heading text-base font-semibold text-[var(--color-text-primary)] af-tabular-num">
                  {formatRupee(netCapital)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </motion.section>
  );
};
