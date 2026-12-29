import React, { useState, useMemo } from 'react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Download, Plus, Layers, BookOpen, LayoutDashboard } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { generateFinancialHealthReport } from '../../services/financialHealthService';
import {
  calculateEmergencyReserveAnalysis,
  buildHealthMethodologyRows,
} from '../../utils/integrityMetadata';
import { FinancialHealthHero } from '../../components/health/FinancialHealthHero';
import { EmergencyReservePanel } from '../../components/health/EmergencyReservePanel';
import { FinancialPrioritiesPanel } from '../../components/health/FinancialPrioritiesPanel';
import { HealthMethodologyPanel } from '../../components/health/HealthMethodologyPanel';
import { SmartInsightsFeed } from '../../components/health/SmartInsightsFeed';
import { CashflowTrendCard } from '../../components/health/CashflowTrendCard';
import { ExpenseChangesCard } from '../../components/health/ExpenseChangesCard';
import { LiquidityPressureCard } from '../../components/health/LiquidityPressureCard';
import { BudgetDisciplineCard } from '../../components/health/BudgetDisciplineCard';
import { CreditSafetyHealthCard } from '../../components/health/CreditSafetyHealthCard';
import { CounterpartyExposureCard } from '../../components/health/CounterpartyExposureCard';
import { GoalRunwayCard } from '../../components/health/GoalRunwayCard';
import { cn } from '../../utils/cn';

type VitalityMode = 'overview' | 'factors' | 'methodology';

export const FinancialHealthPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    cashflowTransactions = [],
    transactionCategories = [],
    bankAccounts = [],
    cashHoldings = [],
    wallets = [],
    creditCards = [],
    creditLimitGroups = [],
    investments = [],
    ipoApplications = [],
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

  const [mode, setMode] = useState<VitalityMode>('overview');

  const hasData =
    bankAccounts.length > 0 ||
    cashHoldings.length > 0 ||
    wallets.length > 0 ||
    cashflowTransactions.length > 0 ||
    investments.length > 0 ||
    creditCards.length > 0;

  // Authoritative single-pass calculations (with shared credit limit dedup + ASBA awareness)
  const report = useMemo(() => {
    return generateFinancialHealthReport({
      cashflowTransactions,
      transactionCategories,
      bankAccounts,
      cashHoldings,
      wallets,
      creditCards,
      creditLimitGroups,
      investments,
      ipoApplications,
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
    creditLimitGroups,
    investments,
    ipoApplications,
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

  const emergencyReserve = useMemo(
    () =>
      calculateEmergencyReserveAnalysis({
        totalLiquid: report.liquidity.totalLiquid,
        ipoApplications,
        cashflowTransactions,
      }),
    [report.liquidity.totalLiquid, ipoApplications, cashflowTransactions]
  );

  const methodologyRows = useMemo(
    () =>
      buildHealthMethodologyRows({
        report,
        emergency: emergencyReserve,
        hasSharedLimitGroups: creditLimitGroups.length > 0,
        totalAssets,
        totalLiabilities,
      }),
    [report, emergencyReserve, creditLimitGroups.length, totalAssets, totalLiabilities]
  );

  const modeTabs: Array<{ key: VitalityMode; label: string; icon: React.FC<{ className?: string }> }> = [
    { key: 'overview', label: 'Executive Overview', icon: LayoutDashboard },
    { key: 'factors', label: 'Factor Analysis', icon: Layers },
    { key: 'methodology', label: 'Methodology', icon: BookOpen },
  ];

  return (
    <div id="afinity-financial-health-page" className="space-y-6 sm:space-y-8 pb-8">
      {/* 1. Primary Hero Summary */}
      <FinancialHealthHero
        report={report}
        netWorth={netWorth}
        totalAssets={totalAssets}
        totalLiabilities={totalLiabilities}
        emergencyCoverageMonths={emergencyReserve.monthsOfCoverage}
        hasData={hasData}
        onNavigateToIntegrity={() => navigate('/integrity')}
        onNavigateToMethodology={() => setMode('methodology')}
      />

      {/* 2. Mode Switcher & Contextual Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--color-border-subtle)] pb-3">
        <div
          role="tablist"
          aria-label="Financial Vitality Views"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0"
        >
          {modeTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setMode(tab.key)}
                className={cn(
                  'inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap border',
                  isActive
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/integrity')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-info)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Vault Integrity</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('afinity-open-pdf-export', { detail: { category: 'all' } })
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-primary)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[var(--color-info)]" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Empty Vault Onboarding State */}
      {!hasData && (
        <div className="af-card rounded-2xl p-6 sm:p-8 border border-[var(--color-border-default)] text-center space-y-3">
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading">
            No Financial Records in This Vault Yet
          </h2>
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] max-w-lg mx-auto leading-relaxed">
            Once you add accounts, transactions, or budgets, this center will calculate qualitative liquidity coverage, emergency runway, credit utilization, and deterministic priorities locally on your device.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/accounts')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add First Account</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/cashflow')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
            >
              <span>Open Cashflow</span>
            </button>
          </div>
        </div>
      )}

      {/* Mode 1: Executive Overview */}
      {mode === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7">
              <EmergencyReservePanel analysis={emergencyReserve} className="h-full" />
            </div>
            <div className="xl:col-span-5">
              <FinancialPrioritiesPanel
                report={report}
                emergency={emergencyReserve}
                className="h-full"
              />
            </div>
          </div>

          <SmartInsightsFeed insights={report.insights} />

          <LiquidityPressureCard liquidity={report.liquidity} pressure={report.pressure} />
        </div>
      )}

      {/* Mode 2: Factor Analysis */}
      {mode === 'factors' && (
        <div className="space-y-6">
          <ErrorBoundary compact fallbackTitle="Cashflow trend visualization unavailable">
            <CashflowTrendCard trend={report.cashflowTrend} />
          </ErrorBoundary>

          <ExpenseChangesCard
            changes={report.expenseChanges}
            hasEnoughData={report.hasEnoughHistoricalDataForExpenseChange}
            concentration={report.spendingConcentration}
          />

          <LiquidityPressureCard liquidity={report.liquidity} pressure={report.pressure} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <BudgetDisciplineCard budgetHealth={report.budgetHealth} />
            <GoalRunwayCard goalHealth={report.goalHealth} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CreditSafetyHealthCard creditHealth={report.creditHealth} />
            <CounterpartyExposureCard receivablesPayables={report.receivablesPayables} />
          </div>
        </div>
      )}

      {/* Mode 3: Methodology */}
      {mode === 'methodology' && <HealthMethodologyPanel rows={methodologyRows} />}
    </div>
  );
};

export default FinancialHealthPage;
