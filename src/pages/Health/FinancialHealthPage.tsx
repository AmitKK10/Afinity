import React, { useState, useMemo } from 'react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  TrendingUp,
  Wallet,
  PieChart,
  CreditCard,
  Target,
  BookOpen,
  Download,
  Sparkles,
  ArrowRight,
  Filter,
  CheckCircle2,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { generateFinancialHealthReport } from '../../services/financialHealthService';
import { FinancialHealthHero } from '../../components/health/FinancialHealthHero';
import { SmartInsightsFeed } from '../../components/health/SmartInsightsFeed';
import { CashflowTrendCard } from '../../components/health/CashflowTrendCard';
import { ExpenseChangesCard } from '../../components/health/ExpenseChangesCard';
import { LiquidityPressureCard } from '../../components/health/LiquidityPressureCard';
import { BudgetDisciplineCard } from '../../components/health/BudgetDisciplineCard';
import { CreditSafetyHealthCard } from '../../components/health/CreditSafetyHealthCard';
import { CounterpartyExposureCard } from '../../components/health/CounterpartyExposureCard';
import { GoalRunwayCard } from '../../components/health/GoalRunwayCard';
import { cn } from '../../utils/cn';

type HealthTabKey = 'all' | 'insights' | 'cashflow' | 'liquidity' | 'budgets' | 'credit';

export const FinancialHealthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cashflowTransactions = [],
    transactionCategories = [],
    bankAccounts = [],
    cashHoldings = [],
    wallets = [],
    creditCards = [],
    investments = [],
    khatabookEntries = [],
    sips = [],
    recurringCommitments = [],
    categoryBudgets = [],
    financialGoals = [],
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
  } = useFinancialData();

  const [activeTab, setActiveTab] = useState<HealthTabKey>('all');

  // Authoritative calculations from financialHealthService
  const report = useMemo(() => {
    return generateFinancialHealthReport({
      cashflowTransactions,
      transactionCategories,
      bankAccounts,
      cashHoldings,
      wallets,
      creditCards,
      investments,
      khatabookEntries,
      sips,
      recurringCommitments,
      categoryBudgets,
      financialGoals,
      netWorth,
      totalAssets,
      totalLiabilities,
      liquidAssets,
    });
  }, [
    cashflowTransactions,
    transactionCategories,
    bankAccounts,
    cashHoldings,
    wallets,
    creditCards,
    investments,
    khatabookEntries,
    sips,
    recurringCommitments,
    categoryBudgets,
    financialGoals,
    netWorth,
    totalAssets,
    totalLiabilities,
    liquidAssets,
  ]);

  const tabs = [
    { key: 'all' as HealthTabKey, label: 'Full Report' },
    { key: 'insights' as HealthTabKey, label: 'Smart Insights', count: report.insights.length },
    { key: 'cashflow' as HealthTabKey, label: 'Cashflow & Spending' },
    { key: 'liquidity' as HealthTabKey, label: 'Liquidity & Pressure' },
    { key: 'budgets' as HealthTabKey, label: 'Budgets & Goals' },
    { key: 'credit' as HealthTabKey, label: 'Credit & Dues' },
  ];

  return (
    <div id="afinity-financial-health-page" className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* 1. Primary Hero Summary */}
      <FinancialHealthHero
        report={report}
        netWorth={netWorth}
        totalAssets={totalAssets}
        totalLiabilities={totalLiabilities}
      />

      {/* 2. Interactive Navigation Tabs (Zero-Pill Filter Buttons) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'px-3.5 py-1.5 text-xs font-medium rounded-xl transition-all cursor-pointer whitespace-nowrap font-heading',
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 font-bold shadow-xs'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900 border border-transparent'
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="ml-1.5 text-[10px] font-mono text-cyan-400">
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Export / Quick Action Button */}
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => navigate('/integrity')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-cyan-300 hover:text-white transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
            <span>Data Integrity</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('afinity-open-pdf-export', { detail: { category: 'all' } })
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Export Health Report</span>
          </button>
        </div>
      </div>

      {/* 3. Section Content based on selected Tab */}
      {(activeTab === 'all' || activeTab === 'insights') && (
        <SmartInsightsFeed insights={report.insights} />
      )}

      {(activeTab === 'all' || activeTab === 'cashflow') && (
        <div className="space-y-6">
          <ErrorBoundary compact fallbackTitle="Cashflow trend visualization unavailable">
            <CashflowTrendCard trend={report.cashflowTrend} />
          </ErrorBoundary>
          <ExpenseChangesCard
            changes={report.expenseChanges}
            hasEnoughData={report.hasEnoughHistoricalDataForExpenseChange}
            concentration={report.spendingConcentration}
          />
        </div>
      )}

      {(activeTab === 'all' || activeTab === 'liquidity') && (
        <LiquidityPressureCard
          liquidity={report.liquidity}
          pressure={report.pressure}
        />
      )}

      {(activeTab === 'all' || activeTab === 'budgets') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <BudgetDisciplineCard budgetHealth={report.budgetHealth} />
          <GoalRunwayCard goalHealth={report.goalHealth} />
        </div>
      )}

      {(activeTab === 'all' || activeTab === 'credit') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CreditSafetyHealthCard creditHealth={report.creditHealth} />
          <CounterpartyExposureCard receivablesPayables={report.receivablesPayables} />
        </div>
      )}
    </div>
  );
};
export default FinancialHealthPage;
