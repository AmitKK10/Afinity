import React, { useState, useMemo } from 'react';
import {
  PieChart,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Building2,
  Banknote,
  Wallet,
  RotateCcw,
  Edit2,
  Trash2,
  Clock,
  Sparkles,
  Info,
  ArrowRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import {
  CategoryBudget,
  BudgetVsActualResult,
  BudgetPeriod,
} from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  calculateBudgetVsActual,
  getBudgetAlerts,
} from '../../services/budgetService';
import {
  getEffectiveRecurringCommitments,
  generateScheduledOccurrences,
} from '../../services/recurringCommitmentsService';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import { CategoryBudgetFormModal } from './CategoryBudgetFormModal';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface BudgetCommandCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

export const BudgetCommandCenterModal: React.FC<BudgetCommandCenterModalProps> = ({
  isOpen,
  onClose,
  onToast,
}) => {
  const {
    categoryBudgets,
    saveCategoryBudget,
    deleteCategoryBudget,
    resetCategoryBudgets,
    cashflowTransactions,
    transactionCategories,
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    skippedOccurrences,
  } = useFinancialData();

  // Period mode: 'current' (default) | 'previous' | 'custom'
  const [periodMode, setPeriodMode] = useState<'current' | 'previous' | 'custom'>('current');
  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const [customStartDate, setCustomStartDate] = useState(() => {
    return `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState(() => {
    const lastDay = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
    return `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  });

  // Expandable subcategories & details state for category cards
  const [expandedDetailsMap, setExpandedDetailsMap] = useState<Record<string, boolean>>({});

  // Sub-modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [budgetToEdit, setBudgetToEdit] = useState<CategoryBudget | null>(null);

  // Compute active date boundaries
  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (periodMode === 'current') {
      const lastDay = new Date(currentYear, currentMonthIdx + 1, 0).getDate();
      return {
        startDate: `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-01`,
        endDate: `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
        periodLabel: `${monthNames[currentMonthIdx]} ${currentYear} (Current Month)`,
      };
    }

    if (periodMode === 'previous') {
      const prevDate = new Date(currentYear, currentMonthIdx - 1, 1);
      const py = prevDate.getFullYear();
      const pm = prevDate.getMonth();
      const lastDay = new Date(py, pm + 1, 0).getDate();
      return {
        startDate: `${py}-${String(pm + 1).padStart(2, '0')}-01`,
        endDate: `${py}-${String(pm + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
        periodLabel: `${monthNames[pm]} ${py} (Previous Month)`,
      };
    }

    return {
      startDate: customStartDate,
      endDate: customEndDate,
      periodLabel: `${customStartDate} to ${customEndDate}`,
    };
  }, [periodMode, currentYear, currentMonthIdx, customStartDate, customEndDate]);

  // Scheduled occurrences for the period (for separate expected forecast)
  const scheduledOccurrences = useMemo(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate,
      endDate,
      refDate: now,
    });
  }, [
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    startDate,
    endDate,
    now,
  ]);

  // Compute Budget vs Actual results
  const budgetResults = useMemo(() => {
    return calculateBudgetVsActual({
      budgets: categoryBudgets.filter((b) => b.status === 'ACTIVE'),
      cashflowTransactions,
      categories: transactionCategories,
      startDate,
      endDate,
      periodLabel,
      scheduledOccurrences,
    });
  }, [
    categoryBudgets,
    cashflowTransactions,
    transactionCategories,
    startDate,
    endDate,
    periodLabel,
    scheduledOccurrences,
  ]);

  // Overall aggregate metrics
  const aggregateMetrics = useMemo(() => {
    let totalBudget = 0;
    let totalGrossActual = 0;
    let totalRefunds = 0;
    let totalCashback = 0;
    let totalNetActual = 0;
    let totalUpcoming = 0;
    let overBudgetCount = 0;
    let nearLimitCount = 0;
    let underBudgetCount = 0;

    for (const b of budgetResults) {
      totalBudget += b.limitAmount;
      totalGrossActual += b.grossActual;
      totalRefunds += b.refunds;
      totalCashback += b.cashback;
      totalNetActual += b.netActual;
      totalUpcoming += b.upcomingScheduled;

      if (b.status === 'OVER_BUDGET') overBudgetCount++;
      else if (b.status === 'NEAR_LIMIT') nearLimitCount++;
      else underBudgetCount++;
    }

    const totalRemaining = totalBudget - totalNetActual;
    const overallUtilization =
      totalBudget > 0 ? Math.round((totalNetActual / totalBudget) * 100) : 0;

    return {
      totalBudget,
      totalGrossActual,
      totalRefunds,
      totalCashback,
      totalNetActual,
      totalRemaining,
      totalUpcoming,
      projectedTotal: totalNetActual + totalUpcoming,
      overallUtilization,
      overBudgetCount,
      nearLimitCount,
      underBudgetCount,
    };
  }, [budgetResults]);

  // Active Alerts triggered strictly by actual recorded spending
  const budgetAlerts = useMemo(() => {
    return getBudgetAlerts(budgetResults);
  }, [budgetResults]);

  const toggleExpandDetails = (budgetId: string) => {
    setExpandedDetailsMap((prev) => ({
      ...prev,
      [budgetId]: !prev[budgetId],
    }));
  };

  const handleCreateNewBudget = () => {
    setBudgetToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleEditBudget = (res: BudgetVsActualResult) => {
    const rawBudget = categoryBudgets.find((b) => b.id === res.budgetId);
    if (rawBudget) {
      setBudgetToEdit(rawBudget);
      setIsFormModalOpen(true);
    }
  };

  const handleDeleteBudget = async (res: BudgetVsActualResult) => {
    if (confirm(`Remove budget for ${res.categoryName}? This only deletes the planning limit and will not affect any transactions.`)) {
      await deleteCategoryBudget(res.budgetId);
      onToast?.(`✓ Removed budget for ${res.categoryName}`);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <PieChart className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-black text-white font-heading tracking-tight">
                Budget Command Center
              </h3>
              <p className="text-[11px] text-slate-400 font-mono">
                Spending Limits, Category Allocations &amp; Actual Outflow Tracking
              </p>
            </div>
          </div>
        }
        size="xl"
      >
        <div className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-slate-200">
          {/* 1. Period Selector & Quick Filters */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[#090f1e] border border-slate-800 shadow-md">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setPeriodMode('current')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer whitespace-nowrap",
                  periodMode === 'current'
                    ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
              >
                Current Month
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('previous')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer whitespace-nowrap",
                  periodMode === 'previous'
                    ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
              >
                Previous Month
              </button>
              <button
                type="button"
                onClick={() => setPeriodMode('custom')}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold font-heading transition-all cursor-pointer whitespace-nowrap",
                  periodMode === 'custom'
                    ? "bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-md"
                    : "text-slate-400 hover:text-white hover:bg-slate-800"
                )}
              >
                Custom Range
              </button>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs font-mono font-bold text-slate-300">
                {periodLabel}
              </span>
            </div>
          </div>

          {/* Custom Date Inputs if Custom is selected */}
          {periodMode === 'custom' && (
            <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase font-heading mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full bg-[#0a1122] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase font-heading mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full bg-[#0a1122] border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white font-mono"
                />
              </div>
            </div>
          )}

          {/* 2. Top Metric Cards: Budget, Actual, Remaining */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Total Budget */}
            <div className="p-4 rounded-2xl bg-[#0b1325]/90 border border-slate-800 shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400 font-heading uppercase tracking-wider mb-1">
                <span>Total Budget</span>
                <PieChart className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-white">
                ₹{formatRupee(aggregateMetrics.totalBudget)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-mono">
                {budgetResults.length} active category budgets
              </div>
            </div>

            {/* Actual Spending */}
            <div className="p-4 rounded-2xl bg-[#0b1325]/90 border border-slate-800 shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400 font-heading uppercase tracking-wider mb-1">
                <span>Actual Spending</span>
                <TrendingDown className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-xl sm:text-2xl font-black font-mono text-rose-400">
                ₹{formatRupee(aggregateMetrics.totalNetActual)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-mono">
                {aggregateMetrics.totalRefunds > 0 && (
                  <span className="text-teal-400 mr-1.5">
                    (₹{formatRupee(aggregateMetrics.totalRefunds)} refunds)
                  </span>
                )}
                <span>Utilization: {aggregateMetrics.overallUtilization}%</span>
              </div>
            </div>

            {/* Remaining / Over */}
            <div className="p-4 rounded-2xl bg-[#0b1325]/90 border border-slate-800 shadow-md flex flex-col justify-between">
              <div className="flex items-center justify-between text-xs text-slate-400 font-heading uppercase tracking-wider mb-1">
                <span>
                  {aggregateMetrics.totalRemaining >= 0 ? 'Remaining' : 'Over Budget'}
                </span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div
                className={cn(
                  "text-xl sm:text-2xl font-black font-mono",
                  aggregateMetrics.totalRemaining >= 0
                    ? "text-emerald-400"
                    : "text-rose-400"
                )}
              >
                {aggregateMetrics.totalRemaining >= 0
                  ? `₹${formatRupee(aggregateMetrics.totalRemaining)}`
                  : `−₹${formatRupee(Math.abs(aggregateMetrics.totalRemaining))}`}
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-mono flex items-center gap-1.5">
                {aggregateMetrics.overBudgetCount > 0 ? (
                  <span className="text-rose-400 font-bold">
                    {aggregateMetrics.overBudgetCount} over budget
                  </span>
                ) : (
                  <span className="text-emerald-400">All within limits</span>
                )}
                {aggregateMetrics.nearLimitCount > 0 && (
                  <span className="text-amber-300">
                    • {aggregateMetrics.nearLimitCount} near limit
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3. Overall Progress Bar */}
          <div className="p-3.5 rounded-2xl bg-[#090f1d] border border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300 font-heading font-bold">
                Overall Budget Outflow Progress
              </span>
              <span
                className={cn(
                  "font-bold",
                  aggregateMetrics.overallUtilization >= 100
                    ? "text-rose-400"
                    : aggregateMetrics.overallUtilization >= 80
                    ? "text-amber-400"
                    : "text-emerald-400"
                )}
              >
                {aggregateMetrics.overallUtilization}% Spent
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500",
                  aggregateMetrics.overallUtilization >= 100
                    ? "bg-gradient-to-r from-rose-500 to-red-600"
                    : aggregateMetrics.overallUtilization >= 80
                    ? "bg-gradient-to-r from-amber-500 to-orange-500"
                    : "bg-gradient-to-r from-emerald-500 to-teal-500"
                )}
                style={{ width: `${Math.min(100, aggregateMetrics.overallUtilization)}%` }}
              />
            </div>
          </div>

          {/* 4. Active Budget Alerts Banner (Requirement 12) */}
          {budgetAlerts.length > 0 && (
            <div className="space-y-2">
              {budgetAlerts.map((alt) => (
                <div
                  key={alt.id}
                  className={cn(
                    "p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs",
                    alt.type === 'EXCEEDED'
                      ? "bg-rose-950/20 border-rose-600/40 text-rose-300"
                      : "bg-amber-950/20 border-amber-500/40 text-amber-300"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center shrink-0",
                        alt.type === 'EXCEEDED'
                          ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                          : "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                      )}
                    >
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold font-heading">{alt.message}</div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                        Triggered strictly by recorded actual transactions.
                      </div>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-bold font-mono shrink-0 uppercase",
                      alt.type === 'EXCEEDED'
                        ? "bg-rose-950 text-rose-300 border border-rose-800"
                        : "bg-amber-950 text-amber-300 border border-amber-800"
                    )}
                  >
                    {alt.type === 'EXCEEDED' ? 'OVER BUDGET' : 'NEAR LIMIT'}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* 5. Category Budgets List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Configured Category Budgets ({budgetResults.length})</span>
              </h4>
              <button
                type="button"
                onClick={handleCreateNewBudget}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all font-heading"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Category Budget</span>
              </button>
            </div>

            {budgetResults.length === 0 ? (
              <div className="py-12 px-4 rounded-3xl bg-slate-900/40 border border-slate-800 text-center">
                <PieChart className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h5 className="text-sm font-bold text-white font-heading">
                  No budgets configured
                </h5>
                <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-4">
                  Set target spending limits for your expense categories to prevent overspending and track actuals.
                </p>
                <button
                  type="button"
                  onClick={handleCreateNewBudget}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-white font-bold text-xs cursor-pointer shadow-md"
                >
                  Create First Budget
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {budgetResults.map((res) => {
                  const catDef = transactionCategories.find((c) => c.id === res.categoryId);
                  const IconComp = getCategoryIconComponent(catDef?.icon);
                  const isExpanded = Boolean(expandedDetailsMap[res.budgetId]);

                  return (
                    <div
                      key={res.budgetId}
                      className={cn(
                        "p-4 rounded-2xl border transition-all space-y-3 shadow-md",
                        res.isOverBudget
                          ? "bg-rose-950/15 border-rose-500/40"
                          : res.isNearLimit
                          ? "bg-amber-950/15 border-amber-500/40"
                          : "bg-[#091021] border-slate-800 hover:border-slate-700"
                      )}
                    >
                      {/* Top Row: Category Info, Status Badge & Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-inner"
                            style={{ backgroundColor: catDef?.color || '#f97316' }}
                          >
                            <IconComp className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h5 className="text-sm font-bold text-white font-heading truncate">
                                {res.categoryName}
                              </h5>
                              {/* Status Badge (Requirement 8) */}
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-full text-[9.5px] font-bold font-mono uppercase tracking-wider",
                                  res.isOverBudget
                                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                    : res.isNearLimit
                                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                                    : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                )}
                              >
                                {res.status.replace('_', ' ')}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {res.period}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 font-mono mt-0.5 flex items-center gap-2 flex-wrap">
                              <span>Limit: ₹{formatRupee(res.limitAmount)}</span>
                              <span>•</span>
                              <span>
                                {res.remainingAmount >= 0 ? (
                                  <span className="text-emerald-400">
                                    ₹{formatRupee(res.remainingAmount)} remaining
                                  </span>
                                ) : (
                                  <span className="text-rose-400 font-bold">
                                    ₹{formatRupee(Math.abs(res.remainingAmount))} over
                                  </span>
                                )}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Spent Amount & Quick Actions */}
                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                          <div className="text-right">
                            <div
                              className={cn(
                                "text-base sm:text-lg font-black font-mono",
                                res.isOverBudget ? "text-rose-400" : "text-white"
                              )}
                            >
                              ₹{formatRupee(res.netActual)}
                            </div>
                            <div className="text-[10.5px] text-slate-400 font-mono">
                              {res.utilizationPercentage}% spent
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleEditBudget(res)}
                              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white border border-slate-700 text-xs cursor-pointer transition-colors"
                              title="Edit budget"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBudget(res)}
                              className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950 text-slate-400 hover:text-rose-400 border border-slate-700 text-xs cursor-pointer transition-colors"
                              title="Delete budget"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleExpandDetails(res.budgetId)}
                              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 hover:text-white border border-slate-700 text-xs cursor-pointer transition-colors"
                              title="Toggle drilldown & source details"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="w-full h-2 rounded-full bg-slate-850 overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300",
                            res.isOverBudget
                              ? "bg-rose-500"
                              : res.isNearLimit
                              ? "bg-amber-500"
                              : "bg-emerald-500"
                          )}
                          style={{ width: `${Math.min(100, Math.max(2, res.utilizationPercentage))}%` }}
                        />
                      </div>

                      {/* Expandable Drilldown & Source Info (Requirement 4, 11, 13, 15) */}
                      {isExpanded && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-3 animate-in fade-in duration-200">
                          {/* Subcategory Drilldown (Requirement 4 & 11) */}
                          {res.subcategories && res.subcategories.length > 0 && (
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading flex items-center gap-1.5">
                                <Layers className="w-3 h-3 text-cyan-400" />
                                <span>Subcategories Breakdown</span>
                              </span>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono">
                                {res.subcategories.map((sub) => (
                                  <div
                                    key={sub.subcategoryId}
                                    className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/90 flex flex-col justify-between gap-1"
                                  >
                                    <div className="flex items-center justify-between text-slate-300">
                                      <span className="font-semibold truncate">
                                        {sub.subcategoryName}
                                      </span>
                                      <span className="text-white font-bold">
                                        ₹{formatRupee(sub.actualAmount)}
                                      </span>
                                    </div>
                                    {sub.limitAmount !== undefined && sub.limitAmount > 0 && (
                                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                                        <span>
                                          Limit: ₹{formatRupee(sub.limitAmount)} ({sub.utilizationPercentage}%)
                                        </span>
                                        <span>
                                          {sub.remainingAmount !== undefined && sub.remainingAmount >= 0 ? (
                                            <span className="text-emerald-400">
                                              ₹{formatRupee(sub.remainingAmount)} left
                                            </span>
                                          ) : (
                                            <span className="text-rose-400">
                                              ₹{formatRupee(Math.abs(sub.remainingAmount || 0))} over
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Payment Source Breakdown (Requirement 15) */}
                          <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-heading flex items-center gap-1.5">
                              <CreditCard className="w-3 h-3 text-purple-400" />
                              <span>Outflow by Payment Source (Informational)</span>
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <CreditCard className="w-3 h-3 text-purple-400" />
                                  <span>Credit Cards</span>
                                </div>
                                <div className="text-white font-bold mt-0.5">
                                  ₹{formatRupee(res.paymentSourceBreakdown.creditCard)}
                                </div>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Building2 className="w-3 h-3 text-cyan-400" />
                                  <span>Bank Accounts</span>
                                </div>
                                <div className="text-white font-bold mt-0.5">
                                  ₹{formatRupee(res.paymentSourceBreakdown.bank)}
                                </div>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Banknote className="w-3 h-3 text-emerald-400" />
                                  <span>Cash Vaults</span>
                                </div>
                                <div className="text-white font-bold mt-0.5">
                                  ₹{formatRupee(res.paymentSourceBreakdown.cash)}
                                </div>
                              </div>
                              <div className="p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                                <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                  <Wallet className="w-3 h-3 text-blue-400" />
                                  <span>Wallets</span>
                                </div>
                                <div className="text-white font-bold mt-0.5">
                                  ₹{formatRupee(res.paymentSourceBreakdown.wallet)}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Upcoming vs Actual Forecast (Requirement 13) */}
                          {res.upcomingScheduled > 0 && (
                            <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-800/40 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                                <div>
                                  <span className="text-slate-300 font-semibold">
                                    Upcoming Scheduled Expenses:
                                  </span>{' '}
                                  <span className="text-amber-300 font-bold">
                                    ₹{formatRupee(res.upcomingScheduled)}
                                  </span>
                                </div>
                              </div>
                              <div className="text-slate-400 text-[11px]">
                                Projected Total (Actual + Upcoming):{' '}
                                <strong className="text-white font-bold">
                                  ₹{formatRupee(res.projectedSpending)}
                                </strong>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 6. Footer Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-800 text-xs">
            <button
              type="button"
              onClick={async () => {
                if (confirm('Reset all category budgets to system defaults? Custom limits will be restored to defaults.')) {
                  await resetCategoryBudgets();
                  onToast?.('✓ Reset category budgets to system defaults');
                }
              }}
              className="text-slate-400 hover:text-slate-200 text-xs flex items-center gap-1.5 cursor-pointer transition-colors font-mono"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Budgets to Defaults</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition-colors cursor-pointer font-heading"
            >
              Close Command Center
            </button>
          </div>
        </div>
      </Modal>

      {/* Add / Edit Category Budget Modal */}
      <CategoryBudgetFormModal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setBudgetToEdit(null);
        }}
        budget={budgetToEdit}
        onSave={async (bgt) => {
          await saveCategoryBudget(bgt);
        }}
        onToast={onToast}
      />
    </>
  );
};
