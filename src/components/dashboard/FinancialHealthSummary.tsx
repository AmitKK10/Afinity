import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  CreditCard,
  Layers,
  ArrowUpRight,
  Activity,
  Coins,
} from 'lucide-react';
import { SectionHeader } from '../ui/SectionHeader';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateTotalInvestmentProfitLoss } from '../../services/calculations';
import { cn } from '../../utils/cn';

interface FinancialHealthSummaryProps {
  className?: string;
  onCardClick?: (metric: string) => void;
}

export const FinancialHealthSummary: React.FC<FinancialHealthSummaryProps> = ({
  className,
  onCardClick,
}) => {
  const navigate = useNavigate();
  const {
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
    bankAccounts,
    cashHoldings,
    wallets,
    investments,
  } = useFinancialData();

  const availableCash = useMemo(() => {
    if (liquidAssets !== undefined && liquidAssets > 0) return liquidAssets;
    const bankTotal = (bankAccounts || [])
      .filter((b) => b.status === 'active')
      .reduce((sum, b) => sum + Number(b.balance || 0), 0);
    const cashTotal = (cashHoldings || [])
      .filter((c) => c.status !== 'archived')
      .reduce((sum, c) => sum + Number(c.balance || 0), 0);
    const walletTotal = (wallets || [])
      .filter((w) => w.status !== 'archived')
      .reduce((sum, w) => sum + Number(w.balance || 0), 0);
    return bankTotal + cashTotal + walletTotal;
  }, [liquidAssets, bankAccounts, cashHoldings, wallets]);

  const activeHoldings = useMemo(
    () => (investments || []).filter((i) => i.status !== 'archived'),
    [investments]
  );
  const investmentValuation = useMemo(
    () => calculateTotalInvestmentProfitLoss(activeHoldings),
    [activeHoldings]
  );

  const investmentTotal = investmentValuation.totalCurrent;
  const totalPnl = investmentValuation.profitLoss;
  const totalRetPct = investmentValuation.returnPercentage;
  const isPnlPositive = totalPnl >= 0;

  const metrics = [
    {
      id: 'net_worth',
      label: 'Net Worth',
      formatted: formatRupee(netWorth),
      subtext: 'Assets minus liabilities',
      tag: 'Equity',
      icon: Activity,
      tone: 'var(--color-text-primary)',
      onClick: () => navigate('/accounts'),
    },
    {
      id: 'total_assets',
      label: 'Total Assets',
      formatted: formatRupee(totalAssets),
      subtext: 'Cash, banks, holdings & dues',
      tag: 'Assets',
      icon: Layers,
      tone: 'var(--color-positive)',
      onClick: () => navigate('/accounts'),
    },
    {
      id: 'total_liabilities',
      label: 'Total Liabilities',
      formatted: formatRupee(totalLiabilities),
      subtext: totalLiabilities > 0 ? 'Cards & payables due' : 'Zero active debt',
      tag: totalLiabilities > 0 ? 'Dues' : 'Clear',
      icon: CreditCard,
      tone: totalLiabilities > 0 ? 'var(--color-negative)' : 'var(--color-positive)',
      onClick: () => navigate('/credit'),
    },
    {
      id: 'available_cash',
      label: 'Available Cash',
      formatted: formatRupee(availableCash),
      subtext: 'Banks, cash & wallets',
      tag: 'Liquid',
      icon: Wallet,
      tone: 'var(--color-text-primary)',
      onClick: () => navigate('/banks'),
    },
    {
      id: 'investment_value',
      label: 'Investment Value',
      formatted: formatRupee(investmentTotal),
      subtext: `${activeHoldings.length} active holding${activeHoldings.length === 1 ? '' : 's'}`,
      tag: 'Portfolio',
      icon: Coins,
      tone: 'var(--color-text-primary)',
      onClick: () => navigate('/investments'),
    },
    {
      id: 'overall_pnl',
      label: 'Overall P/L',
      formatted: `${isPnlPositive ? '+' : ''}${formatRupee(totalPnl)}`,
      subtext: `${isPnlPositive ? '+' : ''}${formatPercentage(totalRetPct)} all-time`,
      tag: isPnlPositive ? 'Gain' : 'Drawdown',
      icon: isPnlPositive ? TrendingUp : TrendingDown,
      tone: isPnlPositive ? 'var(--color-positive)' : 'var(--color-negative)',
      onClick: () => navigate('/investments'),
    },
  ];

  return (
    <div id="financial-health-summary-section" data-ui-v2="" className={cn('space-y-4', className)}>
      <SectionHeader
        id="financial-health-summary-header"
        title="Financial Health Summary"
        subtitle="Net position, gross capital, liabilities & liquid reserves"
        actionText="Full Diagnostics →"
        onActionClick={() => navigate('/health')}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {metrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.id}
              onClick={() => {
                onCardClick?.(m.id);
                m.onClick();
              }}
              className="group relative p-4 sm:p-5 rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-bg-card-hover)] transition-all cursor-pointer flex flex-col justify-between shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-semibold text-[var(--color-text-secondary)] truncate">
                    {m.label}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-text-dim)]">
                    {m.tag}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] opacity-0 group-hover:opacity-100 group-hover:text-[var(--color-accent-primary)] transition-all" />
                </div>
              </div>

              <div>
                <div
                  className="font-heading text-xl sm:text-2xl font-semibold tracking-tight af-tabular-num"
                  style={{ color: m.tone }}
                >
                  {m.formatted}
                </div>
                <div className="text-[11px] text-[var(--color-text-muted)] truncate mt-1">
                  {m.subtext}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
