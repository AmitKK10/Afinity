import React, { useState, useMemo } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CreditCard,
  Edit2,
  Focus,
  Info,
  Layers,
  LayoutGrid,
  List,
  PieChart,
  Plus,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CategoryBudget, BudgetVsActualResult } from '../../types';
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
import {
  BudgetDisplayMode,
  computeBudgetAggregateMetrics,
  computeBudgetStatusMeta,
  computeDailySpendingGuidance,
  loadBudgetDisplayMode,
  saveBudgetDisplayMode,
  shiftMonthPeriod,
} from '../../utils/budgetGoalStudio';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export interface BudgetTransactionDrilldownFilter {
  categoryName: string;
  subcategoryName?: string;
  startDate: string;
  endDate: string;
}

interface BudgetCommandCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
  onViewTransactions?: (filter: BudgetTransactionDrilldownFilter) => void;
}

const DISPLAY_MODES: Array<{
  id: BudgetDisplayMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'intelligence', label: 'Intelligence', icon: LayoutGrid },
  { id: 'ledger', label: 'Ledger', icon: List },
  { id: 'groups', label: 'Groups', icon: Layers },
  { id: 'focus', label: 'Focus', icon: Focus },
];

export const BudgetCommandCenterModal: React.FC<BudgetCommandCenterModalProps> = ({
  isOpen,
  onClose,
  onToast,
  onViewTransactions,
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

  const now = useMemo(() => new Date(), []);
  const currentYear = now.getFullYear();
  const currentMonthIdx = now.getMonth();

  const [displayMode, setDisplayMode] = useState<BudgetDisplayMode>(() =>
    loadBudgetDisplayMode()
  );
  const handleDisplayModeChange = (mode: BudgetDisplayMode) => {
    setDisplayMode(mode);
    saveBudgetDisplayMode(mode);
  };

  // Period navigation: month offset (0 = current, -1 = previous, etc.) or custom date range
  const [periodMode, setPeriodMode] = useState<'month' | 'custom'>('month');
  const [monthOffset, setMonthOffset] = useState<number>(0);

  const initialPeriod = useMemo(
    () => shiftMonthPeriod(currentYear, currentMonthIdx, 0),
    [currentYear, currentMonthIdx]
  );
  const [customStartDate, setCustomStartDate] = useState(initialPeriod.startDate);
  const [customEndDate, setCustomEndDate] = useState(initialPeriod.endDate);

  const [expandedDetailsMap, setExpandedDetailsMap] = useState<Record<string, boolean>>({});
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [budgetToEdit, setBudgetToEdit] = useState<CategoryBudget | null>(null);

  // Accessible V3 confirmation dialogs (zero native alert/confirm/prompt)
  const [budgetToDelete, setBudgetToDelete] = useState<BudgetVsActualResult | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const activePeriod = useMemo(() => {
    if (periodMode === 'custom') {
      return {
        startDate: customStartDate,
        endDate: customEndDate,
        periodLabel: `${customStartDate} to ${customEndDate}`,
        shortLabel: 'Custom',
      };
    }
    const shifted = shiftMonthPeriod(currentYear, currentMonthIdx, monthOffset);
    return {
      startDate: shifted.startDate,
      endDate: shifted.endDate,
      periodLabel: shifted.periodLabel,
      shortLabel: shifted.shortLabel,
    };
  }, [periodMode, monthOffset, currentYear, currentMonthIdx, customStartDate, customEndDate]);

  const scheduledOccurrences = useMemo(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as never);
    return generateScheduledOccurrences({
      commitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate: activePeriod.startDate,
      endDate: activePeriod.endDate,
      refDate: now,
    });
  }, [
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    activePeriod.startDate,
    activePeriod.endDate,
    now,
  ]);

  const activeBudgets = useMemo(
    () => (categoryBudgets || []).filter((b) => b.status === 'ACTIVE'),
    [categoryBudgets]
  );

  const budgetById = useMemo(() => {
    const map = new Map<string, CategoryBudget>();
    activeBudgets.forEach((b) => map.set(b.id, b));
    return map;
  }, [activeBudgets]);

  const budgetResults = useMemo(
    () =>
      calculateBudgetVsActual({
        budgets: activeBudgets,
        cashflowTransactions: cashflowTransactions || [],
        categories: transactionCategories,
        startDate: activePeriod.startDate,
        endDate: activePeriod.endDate,
        periodLabel: activePeriod.periodLabel,
        scheduledOccurrences,
      }),
    [
      activeBudgets,
      cashflowTransactions,
      transactionCategories,
      activePeriod.startDate,
      activePeriod.endDate,
      activePeriod.periodLabel,
      scheduledOccurrences,
    ]
  );

  const txCountByCategoryId = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of cashflowTransactions || []) {
      if (tx.type !== 'EXPENSE') continue;
      if (tx.date < activePeriod.startDate || tx.date > activePeriod.endDate) continue;
      counts.set(tx.categoryId, (counts.get(tx.categoryId) || 0) + 1);
    }
    return counts;
  }, [cashflowTransactions, activePeriod.startDate, activePeriod.endDate]);

  const metrics = useMemo(
    () => computeBudgetAggregateMetrics(budgetResults),
    [budgetResults]
  );

  const alerts = useMemo(() => getBudgetAlerts(budgetResults), [budgetResults]);

  const overallDailyGuidance = useMemo(
    () =>
      computeDailySpendingGuidance({
        remainingAmount: metrics.totalRemaining,
        startDate: activePeriod.startDate,
        endDate: activePeriod.endDate,
        today: now,
      }),
    [metrics.totalRemaining, activePeriod.startDate, activePeriod.endDate, now]
  );

  const sortedResults = useMemo(() => {
    return [...budgetResults].sort((a, b) => {
      const aThreshold = budgetById.get(a.budgetId)?.warningThresholdPercentage ?? 80;
      const bThreshold = budgetById.get(b.budgetId)?.warningThresholdPercentage ?? 80;
      const rankDiff =
        computeBudgetStatusMeta(b, bThreshold).rank -
        computeBudgetStatusMeta(a, aThreshold).rank;
      if (rankDiff !== 0) return rankDiff;
      return b.utilizationPercentage - a.utilizationPercentage;
    });
  }, [budgetResults, budgetById]);

  const focusResults = useMemo(
    () =>
      sortedResults.filter((r) => {
        const threshold = budgetById.get(r.budgetId)?.warningThresholdPercentage ?? 80;
        const meta = computeBudgetStatusMeta(r, threshold);
        return (
          meta.key === 'EXCEEDED_BUDGET' ||
          meta.key === 'FULLY_UTILIZED' ||
          meta.key === 'APPROACHING_LIMIT'
        );
      }),
    [sortedResults, budgetById]
  );

  const toggleExpandDetails = (budgetId: string) => {
    setExpandedDetailsMap((prev) => ({ ...prev, [budgetId]: !prev[budgetId] }));
  };

  const handleCreateNewBudget = () => {
    setBudgetToEdit(null);
    setIsFormModalOpen(true);
  };

  const handleEditBudget = (res: BudgetVsActualResult) => {
    const raw = budgetById.get(res.budgetId);
    if (raw) {
      setBudgetToEdit(raw);
      setIsFormModalOpen(true);
    }
  };

  const confirmDeleteBudget = async () => {
    if (!budgetToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteCategoryBudget(budgetToDelete.budgetId);
      onToast?.(`Removed budget limit for ${budgetToDelete.categoryName}`);
      setBudgetToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmResetBudgets = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await resetCategoryBudgets();
      onToast?.('Reset category budgets to recommended defaults');
      setIsResetConfirmOpen(false);
    } finally {
      setIsResetting(false);
    }
  };

  const handleDrillDown = (categoryName: string, subcategoryName?: string) => {
    if (!onViewTransactions) return;
    onViewTransactions({
      categoryName,
      subcategoryName,
      startDate: activePeriod.startDate,
      endDate: activePeriod.endDate,
    });
    onClose();
  };

  const overallColor =
    metrics.totalRemaining < 0
      ? 'var(--color-negative)'
      : metrics.overallUtilization >= 80
      ? 'var(--color-warning)'
      : 'var(--color-positive)';

  const renderDetailDrawer = (res: BudgetVsActualResult, showSubcategoriesByDefault = false) => {
    const raw = budgetById.get(res.budgetId);
    const daily = computeDailySpendingGuidance({
      remainingAmount: res.remainingAmount,
      startDate: activePeriod.startDate,
      endDate: activePeriod.endDate,
      today: now,
    });
    const hasSubcategories = res.subcategories.length > 0;

    return (
      <div className="pt-3.5 mt-3.5 border-t border-[var(--color-divider)] space-y-3.5 text-xs">
        {/* Reconciliation Strip: Gross - Refunds - Cashback = Net */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] af-tabular-num">
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Gross Spend</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {formatRupee(res.grossActual)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Refunds Offset</span>
            <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
              {res.refunds > 0 ? `−${formatRupee(res.refunds)}` : formatRupee(0)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Cashback Offset</span>
            <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
              {res.cashback > 0 ? `−${formatRupee(res.cashback)}` : formatRupee(0)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Net Eligible</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {formatRupee(res.netActual)}
            </span>
          </div>
        </div>

        {/* Daily Guidance & Metadata */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Daily Allowance Guide · {daily.label}
            </span>
            <span className="text-xs text-[var(--color-text-secondary)]">
              {daily.detail}
            </span>
          </div>
          <div className="shrink-0 font-semibold text-sm af-tabular-num text-[var(--color-text-primary)]">
            {daily.dailyAllowance !== null ? `${formatRupee(daily.dailyAllowance)}/day` : 'Closed'}
          </div>
        </div>

        {/* Payment Source Breakdown */}
        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-dim)]">
            Spending by Source
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 af-tabular-num">
            {[
              { label: 'Bank', val: res.paymentSourceBreakdown.bank, Icon: Building2 },
              { label: 'Credit Card', val: res.paymentSourceBreakdown.creditCard, Icon: CreditCard },
              { label: 'Cash Vault', val: res.paymentSourceBreakdown.cash, Icon: Banknote },
              { label: 'Wallets', val: res.paymentSourceBreakdown.wallet, Icon: Wallet },
            ].map(({ label, val, Icon }) => (
              <div
                key={label}
                className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]"
              >
                <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
                  <Icon className="w-3 h-3 text-[var(--color-accent-primary)]" />
                  <span>{label}</span>
                </span>
                <div className="font-semibold text-[var(--color-text-primary)] mt-0.5">
                  {formatRupee(val)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subcategory Breakdown */}
        {hasSubcategories && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-dim)]">
                Subcategory Breakdown
              </span>
              {showSubcategoriesByDefault && (
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  Never double-counted in parent total
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {res.subcategories.map((sub) => {
                const subLimit = sub.limitAmount ?? 0;
                const hasCap = subLimit > 0;
                const subColor =
                  sub.status === 'OVER_BUDGET'
                    ? 'var(--color-negative)'
                    : sub.status === 'NEAR_LIMIT'
                    ? 'var(--color-warning)'
                    : 'var(--color-accent-primary)';
                return (
                  <div
                    key={sub.subcategoryId}
                    className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-medium text-[var(--color-text-primary)] truncate">
                          {sub.subcategoryName}
                        </span>
                        {!hasCap && (
                          <span className="text-[10px] text-[var(--color-text-dim)] shrink-0">
                            No cap
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0 af-tabular-num">
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {formatRupee(sub.actualAmount)}
                        </span>
                        {hasCap && (
                          <span className="text-[var(--color-text-dim)]">
                            / {formatRupee(subLimit)}
                          </span>
                        )}
                        {onViewTransactions && sub.actualAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleDrillDown(res.categoryName, sub.subcategoryName)}
                            className="min-h-[28px] px-2 rounded-md text-[11px] font-semibold text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer inline-flex items-center gap-0.5"
                            title={`Inspect ${sub.subcategoryName} transactions`}
                          >
                            <span>View</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    {hasCap && (
                      <div
                        className="w-full h-1 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--color-divider)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, sub.utilizationPercentage ?? 0)}%`,
                            backgroundColor: subColor,
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Upcoming Scheduled (Explicitly Separate from Actual) */}
        {res.upcomingScheduled > 0 && (
          <div
            className="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 af-tabular-num"
            style={{
              backgroundColor: 'var(--color-warning-soft)',
              borderColor: 'var(--color-warning-border)',
            }}
          >
            <div className="flex items-center gap-2 text-[var(--color-text-primary)]">
              <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--color-warning)' }} />
              <span>
                Upcoming scheduled (not yet spent):{' '}
                <strong>{formatRupee(res.upcomingScheduled)}</strong>
              </span>
            </div>
            <span className="text-[11px] text-[var(--color-text-secondary)]">
              Projected: <strong className="text-[var(--color-text-primary)]">{formatRupee(res.projectedSpending)}</strong>
            </span>
          </div>
        )}

        {/* Notes, threshold & View Transactions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="text-[11px] text-[var(--color-text-muted)] min-w-0">
            <span>Alert threshold: {raw?.warningThresholdPercentage ?? 80}%</span>
            {raw?.notes ? <span> · {raw.notes}</span> : null}
          </div>
          {onViewTransactions && (
            <button
              type="button"
              onClick={() => handleDrillDown(res.categoryName)}
              className="min-h-[36px] px-3 rounded-lg text-xs font-semibold text-[var(--color-accent-primary)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] cursor-pointer inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View Transactions</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  const renderDossierCard = (res: BudgetVsActualResult, defaultExpanded = false) => {
    const raw = budgetById.get(res.budgetId);
    const threshold = raw?.warningThresholdPercentage ?? 80;
    const meta = computeBudgetStatusMeta(res, threshold);
    const catDef = transactionCategories.find((c) => c.id === res.categoryId);
    const IconComp = getCategoryIconComponent(catDef?.icon);
    const isExpanded = defaultExpanded
      ? expandedDetailsMap[res.budgetId] !== false
      : Boolean(expandedDetailsMap[res.budgetId]);
    const barWidth = res.netActual > 0 ? Math.min(100, Math.max(2, res.utilizationPercentage)) : 0;

    return (
      <article
        key={res.budgetId}
        id={`budget-dossier-${res.categoryId}`}
        className="rounded-2xl p-4 sm:p-5 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] transition-colors space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{
                backgroundColor: catDef?.color || 'var(--color-accent-primary)',
              }}
            >
              <IconComp className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h4 className="font-heading text-base font-semibold text-[var(--color-text-primary)] truncate">
                  {res.categoryName}
                </h4>
                <span
                  className="text-[11px] font-semibold whitespace-nowrap"
                  style={{ color: meta.colorVar }}
                >
                  {meta.label}
                </span>
              </div>
              <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                {txCountByCategoryId.get(res.categoryId) || 0}{' '}
                {(txCountByCategoryId.get(res.categoryId) || 0) === 1
                  ? 'eligible expense'
                  : 'eligible expenses'}{' '}
                · {raw?.period || 'MONTHLY'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleEditBudget(res)}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
              aria-label={`Edit ${res.categoryName} budget`}
              title="Edit Budget"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setBudgetToDelete(res)}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-[var(--color-negative-soft)] cursor-pointer transition-colors"
              style={{ color: 'var(--color-negative)' }}
              aria-label={`Delete ${res.categoryName} budget`}
              title="Remove Budget Limit"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Amount Trio */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 af-tabular-num">
          <div>
            <span className="font-heading text-xl font-semibold text-[var(--color-text-primary)]">
              {formatRupee(res.netActual)}
            </span>
            <span className="text-xs text-[var(--color-text-muted)] ml-1.5">
              of {formatRupee(res.limitAmount)}
            </span>
          </div>
          <div className="text-right">
            <span className="text-xs font-semibold" style={{ color: meta.colorVar }}>
              {res.remainingAmount >= 0
                ? `${formatRupee(res.remainingAmount)} left`
                : `${formatRupee(Math.abs(res.remainingAmount))} over`}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] ml-1.5">
              ({res.utilizationPercentage}%)
            </span>
          </div>
        </div>

        {/* Progress Rail with Threshold Tick */}
        <div className="relative w-full h-2 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${barWidth}%`, backgroundColor: meta.colorVar }}
          />
          <div
            className="absolute top-0 bottom-0 w-px"
            style={{
              left: `${Math.min(98, threshold)}%`,
              backgroundColor: 'var(--color-border-strong)',
            }}
            title={`Warning threshold at ${threshold}%`}
          />
        </div>

        <button
          type="button"
          onClick={() => toggleExpandDetails(res.budgetId)}
          className="w-full min-h-[36px] flex items-center justify-between text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer transition-colors pt-0.5"
        >
          <span>
            {isExpanded
              ? 'Hide breakdown'
              : res.subcategories.length > 0
              ? `Breakdown & ${res.subcategories.length} subcategories`
              : 'View breakdown & sources'}
          </span>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {isExpanded && renderDetailDrawer(res, defaultExpanded)}
      </article>
    );
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        id="budget-command-center-modal"
        title="Budget Intelligence Center"
        subtitle="Editorial spending guardrails reconciled against eligible expenses"
        maxWidth="max-w-5xl"
      >
        <div className="space-y-5 max-h-[76vh] overflow-y-auto pr-1" data-ui-v2="true">
          {/* 1. Flagship Editorial Hero Band */}
          <section
            className="rounded-2xl p-5 sm:p-6 border space-y-5"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-default)',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block">
                  {activePeriod.periodLabel} · Planning Allocation
                </span>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2
                    id="budget-hero-remaining"
                    className="font-heading text-3xl sm:text-4xl font-semibold tracking-tight af-tabular-num"
                    style={{
                      color:
                        metrics.totalRemaining < 0
                          ? 'var(--color-negative)'
                          : 'var(--color-text-primary)',
                    }}
                  >
                    {metrics.totalRemaining >= 0
                      ? formatRupee(metrics.totalRemaining)
                      : `−${formatRupee(Math.abs(metrics.totalRemaining))}`}
                  </h2>
                  <span
                    className="text-sm font-medium"
                    style={{ color: overallColor }}
                  >
                    {metrics.totalRemaining >= 0 ? 'remaining budget' : 'over planned limit'}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] max-w-xl leading-relaxed">
                  Budget remaining is a planning guide only — it is not available bank cash. Credit
                  card repayments, internal transfers, settlements, and investments are excluded.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  id="budget-create-new-btn"
                  onClick={handleCreateNewBudget}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--color-accent-primary)',
                    color: 'var(--color-text-inverse)',
                  }}
                >
                  <Plus className="w-4 h-4" />
                  <span>New Budget</span>
                </button>
              </div>
            </div>

            {/* Segmented Utilization Band */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs af-tabular-num">
                <span className="text-[var(--color-text-secondary)]">
                  Net Spent:{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {formatRupee(metrics.totalNetActual)}
                  </strong>{' '}
                  of{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {formatRupee(metrics.totalBudget)}
                  </strong>
                  {metrics.totalRefunds > 0 || metrics.totalCashback > 0 ? (
                    <span className="text-[var(--color-positive)] ml-1.5">
                      (offset −{formatRupee(metrics.totalRefunds + metrics.totalCashback)})
                    </span>
                  ) : null}
                </span>
                <span className="font-semibold" style={{ color: overallColor }}>
                  {metrics.overallUtilization}% utilized
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--color-bg-card)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.min(100, Math.max(0, metrics.overallUtilization))}%`,
                    backgroundColor: overallColor,
                  }}
                />
              </div>
            </div>

            {/* Asymmetric Hairline Tally Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--color-divider)] af-tabular-num">
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">Active Budgets</span>
                <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                  {metrics.activeCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">Exceeded</span>
                <span
                  className="font-heading text-lg font-semibold"
                  style={{
                    color:
                      metrics.overBudgetCount > 0
                        ? 'var(--color-negative)'
                        : 'var(--color-text-primary)',
                  }}
                >
                  {metrics.overBudgetCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">Approaching</span>
                <span
                  className="font-heading text-lg font-semibold"
                  style={{
                    color:
                      metrics.nearLimitCount > 0
                        ? 'var(--color-warning)'
                        : 'var(--color-text-primary)',
                  }}
                >
                  {metrics.nearLimitCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  {overallDailyGuidance.label}
                </span>
                <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                  {overallDailyGuidance.dailyAllowance !== null
                    ? `${formatRupee(overallDailyGuidance.dailyAllowance)}/d`
                    : '—'}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Period Navigation & Display Mode Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Period Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="inline-flex items-center rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setPeriodMode('month');
                    setMonthOffset((prev) => prev - 1);
                  }}
                  aria-label="Previous month"
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodMode('month');
                    setMonthOffset(0);
                  }}
                  className={cn(
                    'min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap',
                    periodMode === 'month' && monthOffset === 0
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {periodMode === 'month' ? activePeriod.shortLabel : 'Current'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodMode('month');
                    setMonthOffset((prev) => prev + 1);
                  }}
                  aria-label="Next month"
                  className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPeriodMode('month');
                  setMonthOffset(-1);
                }}
                className={cn(
                  'min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap',
                  periodMode === 'month' && monthOffset === -1
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
                )}
              >
                Last Month
              </button>

              <button
                type="button"
                onClick={() => setPeriodMode(periodMode === 'custom' ? 'month' : 'custom')}
                className={cn(
                  'min-h-[40px] px-3 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap',
                  periodMode === 'custom'
                    ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border-[var(--color-border-strong)]'
                    : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
                )}
              >
                Custom
              </button>
            </div>

            {/* 4 Persisted Display Modes */}
            <div
              role="tablist"
              aria-label="Budget display modes"
              className="grid grid-cols-4 sm:flex sm:items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
            >
              {DISPLAY_MODES.map(({ id, label, icon: Icon }) => {
                const active = displayMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    id={`budget-mode-${id}`}
                    onClick={() => handleDisplayModeChange(id)}
                    className={cn(
                      'min-h-[38px] px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                      active
                        ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 hidden sm:inline shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {periodMode === 'custom' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <div className="space-y-1">
                <label
                  htmlFor="budget-custom-start"
                  className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
                >
                  Start Date
                </label>
                <input
                  id="budget-custom-start"
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] px-3 text-base sm:text-sm text-[var(--color-text-primary)]"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="budget-custom-end"
                  className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
                >
                  End Date
                </label>
                <input
                  id="budget-custom-end"
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] px-3 text-base sm:text-sm text-[var(--color-text-primary)]"
                />
              </div>
            </div>
          )}

          {/* 3. Privacy-Safe Attention Queue (never leaks raw alert strings) */}
          {alerts.length > 0 && (
            <section
              aria-label="Budget attention alerts"
              className="rounded-2xl p-4 border space-y-2"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border-default)',
              }}
            >
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)] block">
                Attention Queue ({alerts.length})
              </span>
              <div className="divide-y divide-[var(--color-divider)]">
                {alerts.map((alt) => {
                  const isExceeded = alt.type === 'EXCEEDED';
                  const delta = Math.abs(alt.actualAmount - alt.limitAmount);
                  return (
                    <div
                      key={alt.budgetId}
                      className="py-2 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isExceeded ? (
                          <AlertCircle
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--color-negative)' }}
                          />
                        ) : (
                          <AlertTriangle
                            className="w-4 h-4 shrink-0"
                            style={{ color: 'var(--color-warning)' }}
                          />
                        )}
                        <span className="font-semibold text-[var(--color-text-primary)] truncate">
                          {alt.categoryName}
                        </span>
                        <span
                          className="text-[11px] font-semibold shrink-0"
                          style={{
                            color: isExceeded
                              ? 'var(--color-negative)'
                              : 'var(--color-warning)',
                          }}
                        >
                          {isExceeded ? 'Exceeded Budget' : 'Approaching Limit'}
                        </span>
                      </div>
                      <span className="af-tabular-num text-[var(--color-text-secondary)]">
                        {formatRupee(alt.actualAmount)} / {formatRupee(alt.limitAmount)}{' '}
                        {isExceeded ? (
                          <strong style={{ color: 'var(--color-negative)' }}>
                            (+{formatRupee(delta)})
                          </strong>
                        ) : (
                          <span>({alt.utilizationPercentage}%)</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 4. Lightweight Budget vs Actual Visual Comparison (Intelligence Mode) */}
          {displayMode === 'intelligence' && sortedResults.length > 0 && (
            <section
              aria-label="Budget versus actual comparison"
              className="rounded-2xl p-4 sm:p-5 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] space-y-3"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-heading text-sm font-semibold text-[var(--color-text-primary)]">
                  Budget vs Actual Allocation
                </h3>
                <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                  {metrics.underBudgetCount + metrics.noSpendingCount} within limit ·{' '}
                  {metrics.nearLimitCount} approaching · {metrics.overBudgetCount} exceeded
                </span>
              </div>
              <div className="space-y-2.5">
                {sortedResults.slice(0, 6).map((r) => {
                  const threshold = budgetById.get(r.budgetId)?.warningThresholdPercentage ?? 80;
                  const meta = computeBudgetStatusMeta(r, threshold);
                  const maxScale = Math.max(metrics.totalBudget > 0 ? r.limitAmount : 1, r.netActual, 1);
                  const spendPct = Math.min(100, (r.netActual / maxScale) * 100);
                  return (
                    <div key={r.budgetId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs af-tabular-num">
                        <span className="font-medium text-[var(--color-text-primary)] truncate">
                          {r.categoryName}
                        </span>
                        <span className="text-[var(--color-text-muted)] whitespace-nowrap">
                          <strong className="text-[var(--color-text-primary)]">
                            {formatRupee(r.netActual)}
                          </strong>{' '}
                          / {formatRupee(r.limitAmount)} ·{' '}
                          <span style={{ color: meta.colorVar }} className="font-semibold">
                            {r.utilizationPercentage}%
                          </span>
                        </span>
                      </div>
                      <div
                        className="w-full h-1.5 rounded-full overflow-hidden"
                        style={{ backgroundColor: 'var(--color-bg-subtle)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${r.netActual > 0 ? Math.max(2, spendPct) : 0}%`,
                            backgroundColor: meta.colorVar,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* 5. Main Content Area by Display Mode */}
          {sortedResults.length === 0 ? (
            <div className="rounded-2xl p-8 bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-center space-y-3">
              <PieChart className="w-8 h-8 mx-auto text-[var(--color-text-dim)]" />
              <div className="space-y-1">
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  No Active Category Budgets
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                  Create a spending limit for any expense category to monitor utilization without
                  affecting account balances.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCreateNewBudget}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Create First Budget</span>
              </button>
            </div>
          ) : displayMode === 'focus' ? (
            focusResults.length === 0 ? (
              <div className="rounded-2xl p-8 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-2">
                <CheckCircle2
                  className="w-8 h-8 mx-auto"
                  style={{ color: 'var(--color-positive)' }}
                />
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  All Budgets Within Threshold
                </h3>
                <p className="text-xs text-[var(--color-text-muted)]">
                  No categories have approached or exceeded their configured limits for{' '}
                  {activePeriod.periodLabel}.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {focusResults.map((res) => renderDossierCard(res, true))}
              </div>
            )
          ) : displayMode === 'ledger' ? (
            <div className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] overflow-hidden divide-y divide-[var(--color-divider)]">
              {sortedResults.map((res) => {
                const threshold = budgetById.get(res.budgetId)?.warningThresholdPercentage ?? 80;
                const meta = computeBudgetStatusMeta(res, threshold);
                const isExpanded = Boolean(expandedDetailsMap[res.budgetId]);
                return (
                  <div key={res.budgetId} className="p-3.5 sm:px-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleExpandDetails(res.budgetId)}
                        className="flex-1 text-left flex items-center justify-between gap-3 min-w-0 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-heading text-sm font-semibold text-[var(--color-text-primary)] block truncate">
                            {res.categoryName}
                          </span>
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: meta.colorVar }}
                          >
                            {meta.label} · {res.utilizationPercentage}%
                          </span>
                        </div>
                        <div className="text-right af-tabular-num shrink-0">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)] block">
                            {formatRupee(res.netActual)} / {formatRupee(res.limitAmount)}
                          </span>
                          <span
                            className="text-[11px]"
                            style={{
                              color:
                                res.remainingAmount >= 0
                                  ? 'var(--color-text-muted)'
                                  : 'var(--color-negative)',
                            }}
                          >
                            {res.remainingAmount >= 0
                              ? `${formatRupee(res.remainingAmount)} left`
                              : `${formatRupee(Math.abs(res.remainingAmount))} over`}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 self-end sm:self-auto shrink-0">
                        <button
                          type="button"
                          onClick={() => handleEditBudget(res)}
                          aria-label={`Edit ${res.categoryName} budget`}
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setBudgetToDelete(res)}
                          aria-label={`Delete ${res.categoryName} budget`}
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center hover:bg-[var(--color-negative-soft)] cursor-pointer"
                          style={{ color: 'var(--color-negative)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {isExpanded && renderDetailDrawer(res)}
                  </div>
                );
              })}
            </div>
          ) : displayMode === 'groups' ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)]">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-accent-primary)]" />
                <span>
                  Category groups show each parent limit alongside budgeted and unbudgeted
                  subcategories. Parent spending is calculated once and never double-counts
                  subcategories.
                </span>
              </div>
              <div className="space-y-4">
                {sortedResults.map((res) => renderDossierCard(res, true))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {sortedResults.map((res) => renderDossierCard(res, false))}
            </div>
          )}

          {/* 6. Upcoming Forecast Footer Summary (Separate from Actual) */}
          {metrics.totalUpcoming > 0 && (
            <div
              className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs af-tabular-num"
              style={{
                backgroundColor: 'var(--color-bg-subtle)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              <span className="inline-flex items-center gap-2 text-[var(--color-text-secondary)]">
                <Clock className="w-4 h-4" style={{ color: 'var(--color-warning)' }} />
                <span>
                  Upcoming scheduled commitments (excluded from actual spend):{' '}
                  <strong className="text-[var(--color-text-primary)]">
                    {formatRupee(metrics.totalUpcoming)}
                  </strong>
                </span>
              </span>
              <span className="text-[var(--color-text-muted)]">
                Projected total:{' '}
                <strong className="text-[var(--color-text-primary)]">
                  {formatRupee(metrics.projectedTotal)}
                </strong>
              </span>
            </div>
          )}

          {/* 7. Footer Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-[var(--color-divider)]">
            <button
              type="button"
              id="budget-reset-defaults-btn"
              onClick={() => setIsResetConfirmOpen(true)}
              className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Budgets to Defaults</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="af-btn-secondary min-h-[44px] px-5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Close Center
            </button>
          </div>
        </div>
      </Modal>

      {/* Create / Edit Category Budget Modal */}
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

      {/* Accessible Delete Budget Confirmation Dialog */}
      <Modal
        isOpen={Boolean(budgetToDelete)}
        onClose={() => !isDeleting && setBudgetToDelete(null)}
        id="budget-delete-confirm-modal"
        title="Remove Category Budget?"
        subtitle={budgetToDelete?.categoryName}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 pt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
          <p>
            This removes only the planning limit of{' '}
            <strong className="text-[var(--color-text-primary)] af-tabular-num">
              {budgetToDelete ? formatRupee(budgetToDelete.limitAmount) : ''}
            </strong>{' '}
            for{' '}
            <strong className="text-[var(--color-text-primary)]">
              {budgetToDelete?.categoryName}
            </strong>
            . All underlying transactions, balances, and historical reports remain untouched.
          </p>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setBudgetToDelete(null)}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              id="confirm-delete-budget-btn"
              disabled={isDeleting}
              onClick={confirmDeleteBudget}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-negative)',
                color: 'var(--color-text-inverse)',
              }}
            >
              {isDeleting ? 'Removing...' : 'Remove Limit'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Accessible Reset Budgets Confirmation Dialog */}
      <Modal
        isOpen={isResetConfirmOpen}
        onClose={() => !isResetting && setIsResetConfirmOpen(false)}
        id="budget-reset-confirm-modal"
        title="Reset All Budgets to Defaults?"
        subtitle="Planning limits only"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 pt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
          <p>
            Custom category budgets will be replaced with Afinity&apos;s recommended default
            limits. No transactions, accounts, or net worth figures will be modified.
          </p>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <button
              type="button"
              disabled={isResetting}
              onClick={() => setIsResetConfirmOpen(false)}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              id="confirm-reset-budgets-btn"
              disabled={isResetting}
              onClick={confirmResetBudgets}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-negative)',
                color: 'var(--color-text-inverse)',
              }}
            >
              {isResetting ? 'Resetting...' : 'Reset Defaults'}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};
