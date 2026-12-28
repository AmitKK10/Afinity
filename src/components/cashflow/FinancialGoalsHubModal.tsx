import React, { useState, useMemo } from 'react';
import {
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit2,
  Info,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateAllGoalsProgress } from '../../services/goalService';
import { renderGoalCategoryIcon } from '../../utils/goalCategoryIcon';
import {
  GoalDisplayMode,
  computeCombinedGoalProgress,
  computeGoalMilestones,
  computeGoalPlanningGuidance,
  computeGoalStatusMeta,
  getGoalCategoryIdentity,
  groupGoalsByTimeline,
  loadGoalDisplayMode,
  saveGoalDisplayMode,
} from '../../utils/budgetGoalStudio';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import type { FinancialGoal, GoalWithProgress, CashflowTransaction } from '../../types';

interface FinancialGoalsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddGoal: () => void;
  onEditGoal: (goal: FinancialGoal) => void;
  onInspectTransaction: (tx: CashflowTransaction) => void;
  onToast?: (message: string) => void;
}

const GOAL_DISPLAY_MODES: Array<{
  id: GoalDisplayMode;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'collection', label: 'Collection', icon: LayoutGrid },
  { id: 'ledger', label: 'Ledger', icon: List },
  { id: 'timeline', label: 'Timeline', icon: Clock },
  { id: 'completed', label: 'Completed', icon: Trophy },
];

/** Clean sculptural SVG progress ring using semantic theme tokens. */
const AmbitionProgressRing: React.FC<{
  percentage: number;
  colorVar: string;
  size?: number;
}> = ({ percentage, colorVar, size = 58 }) => {
  const stroke = 4.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percentage));
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--color-bg-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={colorVar}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 400ms ease' }}
        />
      </svg>
      <span
        className="absolute text-[11px] font-semibold af-tabular-num"
        style={{ color: 'var(--color-text-primary)' }}
      >
        {clamped}%
      </span>
    </div>
  );
};

export const FinancialGoalsHubModal: React.FC<FinancialGoalsHubModalProps> = ({
  isOpen,
  onClose,
  onOpenAddGoal,
  onEditGoal,
  onInspectTransaction,
  onToast,
}) => {
  const { financialGoals, cashflowTransactions, deleteFinancialGoal, resetFinancialGoals } =
    useFinancialData();

  const [displayMode, setDisplayMode] = useState<GoalDisplayMode>(() =>
    loadGoalDisplayMode()
  );
  const handleDisplayModeChange = (mode: GoalDisplayMode) => {
    setDisplayMode(mode);
    saveGoalDisplayMode(mode);
  };

  const [expandedGoalMap, setExpandedGoalMap] = useState<Record<string, boolean>>({});
  // Accessible V3 confirmation dialogs (zero native alert/confirm/prompt)
  const [goalToDelete, setGoalToDelete] = useState<GoalWithProgress | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const goalsWithProgress = useMemo<GoalWithProgress[]>(
    () => calculateAllGoalsProgress(financialGoals || [], cashflowTransactions || []),
    [financialGoals, cashflowTransactions]
  );

  // Strictly sum(totalProgress) / sum(targetAmount), never mean of individual %
  const combined = useMemo(
    () => computeCombinedGoalProgress(goalsWithProgress),
    [goalsWithProgress]
  );

  const completedGoals = useMemo(
    () => goalsWithProgress.filter((g) => g.isAchieved || g.status === 'ACHIEVED'),
    [goalsWithProgress]
  );

  const timelineGroups = useMemo(
    () => groupGoalsByTimeline(goalsWithProgress),
    [goalsWithProgress]
  );

  const toggleExpandGoal = (goalId: string) => {
    setExpandedGoalMap((prev) => ({ ...prev, [goalId]: !prev[goalId] }));
  };

  const confirmDeleteGoal = async () => {
    if (!goalToDelete || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteFinancialGoal(goalToDelete.id);
      onToast?.(`Removed goal "${goalToDelete.name}"`);
      setGoalToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmResetGoals = async () => {
    if (isResetting) return;
    setIsResetting(true);
    try {
      await resetFinancialGoals();
      onToast?.('Reset financial goals to recommended defaults');
      setIsResetConfirmOpen(false);
    } finally {
      setIsResetting(false);
    }
  };

  const renderContributionTrace = (goal: GoalWithProgress) => {
    const planning = computeGoalPlanningGuidance({
      targetAmount: goal.targetAmount,
      totalProgress: goal.totalProgress,
      targetDate: goal.targetDate,
    });
    const statusMeta = computeGoalStatusMeta(goal);

    return (
      <div className="pt-3.5 mt-3.5 border-t border-[var(--color-divider)] space-y-3 text-xs">
        {/* Attribution Split */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] af-tabular-num">
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Prior Baseline</span>
            <span className="font-semibold text-[var(--color-text-primary)]">
              {formatRupee(goal.baselineAmount || 0)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">Income Linked</span>
            <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
              +{formatRupee(goal.cashflowContributionsTotal)}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              {statusMeta.overTargetAmount > 0 ? 'Exceeded By' : 'Remaining'}
            </span>
            <span
              className="font-semibold"
              style={{
                color:
                  statusMeta.overTargetAmount > 0
                    ? 'var(--color-positive)'
                    : 'var(--color-text-primary)',
              }}
            >
              {statusMeta.overTargetAmount > 0
                ? `+${formatRupee(statusMeta.overTargetAmount)}`
                : formatRupee(goal.remainingAmount)}
            </span>
          </div>
        </div>

        {/* Simple Arithmetic Monthly Planning Guide */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
          <div className="min-w-0">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Planning Pace · {planning.label}
            </span>
            <span className="text-[11px] text-[var(--color-text-secondary)]">
              {planning.detail}
            </span>
          </div>
          <div className="font-semibold text-sm af-tabular-num text-[var(--color-text-primary)] shrink-0">
            {planning.state === 'COMPLETED'
              ? 'Reached'
              : planning.requiredMonthlyAllocation !== null
              ? `${formatRupee(planning.requiredMonthlyAllocation)}/mo`
              : '—'}
          </div>
        </div>

        {/* Linked Income Transactions */}
        {goal.contributions.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-dim)]">
                Linked Income Contributions ({goal.contributions.length})
              </span>
              <span className="text-[11px] text-[var(--color-text-dim)]">
                Click to inspect
              </span>
            </div>
            <div className="space-y-1.5">
              {goal.contributions.map((contrib) => {
                const originalTx = (cashflowTransactions || []).find(
                  (tx) => tx.id === contrib.transactionId
                );
                return (
                  <button
                    key={contrib.transactionId}
                    type="button"
                    disabled={!originalTx}
                    onClick={() => {
                      if (originalTx) onInspectTransaction(originalTx);
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-left cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num shrink-0">
                        {formatFinancialDate(contrib.transactionDate)}
                      </span>
                      <span className="text-xs text-[var(--color-text-primary)] truncate">
                        {contrib.transactionDescription}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 af-tabular-num">
                      <span
                        className="text-xs font-semibold"
                        style={{ color: 'var(--color-positive)' }}
                      >
                        +{formatRupee(contrib.amount)}
                      </span>
                      {originalTx && (
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--color-text-dim)]" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-muted)]">
            No Income Studio entries linked yet. Record a Linked Accounting income and toggle
            goal allocation to track progress here.
          </div>
        )}
      </div>
    );
  };

  const renderAmbitionDossier = (goal: GoalWithProgress) => {
    const iden = getGoalCategoryIdentity(goal.category);
    const statusMeta = computeGoalStatusMeta(goal);
    const milestones = computeGoalMilestones(goal.percentage);
    const isExpanded = Boolean(expandedGoalMap[goal.id]);
    const isAchieved = statusMeta.key === 'ACHIEVED' || statusMeta.key === 'EXCEEDED';

    return (
      <article
        key={goal.id}
        id={`goal-dossier-${goal.id}`}
        className="rounded-2xl p-4 sm:p-5 bg-[var(--color-bg-card)] border border-[var(--color-border-default)] space-y-4 transition-colors"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <AmbitionProgressRing
              percentage={goal.percentage}
              colorVar={isAchieved ? 'var(--color-positive)' : iden.accentVar}
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h4 className="font-heading text-base font-semibold text-[var(--color-text-primary)] truncate">
                  {goal.name}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span
                  className="inline-flex items-center gap-1 font-medium"
                  style={{ color: iden.accentVar }}
                >
                  {renderGoalCategoryIcon(goal.category, 'w-3 h-3')}
                  <span>{iden.shortLabel}</span>
                </span>
                <span className="text-[var(--color-text-dim)]">·</span>
                <span className="font-semibold" style={{ color: statusMeta.colorVar }}>
                  {statusMeta.label}
                </span>
              </div>
              {goal.targetDate && (
                <span className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1 pt-0.5 af-tabular-num">
                  <Calendar className="w-3 h-3" />
                  <span>Target {formatFinancialDate(goal.targetDate)}</span>
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEditGoal(goal)}
              aria-label={`Edit ${goal.name}`}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] cursor-pointer transition-colors"
              title="Edit Goal"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setGoalToDelete(goal)}
              aria-label={`Delete ${goal.name}`}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-[var(--color-negative-soft)] cursor-pointer transition-colors"
              style={{ color: 'var(--color-negative)' }}
              title="Delete Goal"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {goal.notes && (
          <p className="text-xs text-[var(--color-text-muted)] line-clamp-2 leading-relaxed">
            {goal.notes}
          </p>
        )}

        {/* Funded Amount Row */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 af-tabular-num">
          <div>
            <span className="font-heading text-xl font-semibold text-[var(--color-text-primary)]">
              {formatRupee(goal.totalProgress)}
            </span>
            <span className="text-xs text-[var(--color-text-muted)] ml-1.5">
              of {formatRupee(goal.targetAmount)}
            </span>
          </div>
          <span
            className="text-xs font-semibold"
            style={{
              color:
                statusMeta.overTargetAmount > 0
                  ? 'var(--color-positive)'
                  : 'var(--color-text-secondary)',
            }}
          >
            {statusMeta.overTargetAmount > 0
              ? `+${formatRupee(statusMeta.overTargetAmount)} above target`
              : isAchieved
              ? 'Target reached'
              : `${formatRupee(goal.remainingAmount)} left`}
          </span>
        </div>

        {/* Visual Milestone Notch Rail (25 / 50 / 75 / 100% — no fabricated dates) */}
        <div className="space-y-1.5">
          <div
            className="relative w-full h-1.5 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--color-bg-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.min(100, goal.percentage)}%`,
                backgroundColor: isAchieved ? 'var(--color-positive)' : iden.accentVar,
              }}
            />
          </div>
          <div className="grid grid-cols-4 text-[10px] af-tabular-num">
            {milestones.map((m) => (
              <span
                key={m.percent}
                className={cn(
                  m.percent === 100 ? 'text-right' : m.percent === 25 ? 'text-left' : 'text-center',
                  m.reached ? 'font-semibold text-[var(--color-text-primary)]' : 'text-[var(--color-text-dim)]'
                )}
              >
                {m.label}
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => toggleExpandGoal(goal.id)}
          className="w-full min-h-[36px] flex items-center justify-between text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer transition-colors"
        >
          <span>
            {isExpanded
              ? 'Hide plan & contributions'
              : goal.contributions.length > 0
              ? `Plan & ${goal.contributions.length} linked ${goal.contributions.length === 1 ? 'contribution' : 'contributions'}`
              : 'View planning pace & attribution'}
          </span>
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {isExpanded && renderContributionTrace(goal)}
      </article>
    );
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        id="cashflow-financial-goals-hub-modal"
        title="Financial Ambition Studio"
        subtitle="Milestone tracking powered by explicit Income Studio allocations"
        maxWidth="max-w-5xl"
      >
        <div className="space-y-5 max-h-[76vh] overflow-y-auto pr-1" data-ui-v2="true">
          {/* 1. Aspirational Ratio Hero */}
          <section
            className="rounded-2xl p-5 sm:p-6 border space-y-5"
            style={{
              backgroundColor: 'var(--color-bg-subtle)',
              borderColor: 'var(--color-border-default)',
            }}
          >
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <AmbitionProgressRing
                  percentage={combined.overallPercentage}
                  colorVar="var(--color-positive)"
                  size={74}
                />
                <div className="space-y-1 min-w-0">
                  <span className="af-editorial-eyebrow text-[var(--color-positive)] block">
                    Combined Ambition Ratio
                  </span>
                  <h2
                    id="goals-hero-funded"
                    className="font-heading text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--color-text-primary)] af-tabular-num"
                  >
                    {formatRupee(combined.totalProgress)}
                    <span className="text-sm sm:text-base font-normal text-[var(--color-text-muted)] ml-2">
                      of {formatRupee(combined.totalTarget)}
                    </span>
                  </h2>
                  <p className="text-xs text-[var(--color-text-muted)] max-w-xl leading-relaxed">
                    Goal progress is tracked allocation metadata — it does not create extra cash,
                    income, or net worth.
                  </p>
                </div>
              </div>

              <button
                type="button"
                id="goals-create-new-btn"
                onClick={onOpenAddGoal}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--color-positive)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>New Goal</span>
              </button>
            </div>

            {/* Hairline Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--color-divider)] af-tabular-num">
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">Active Goals</span>
                <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                  {combined.activeCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">Completed</span>
                <span
                  className="font-heading text-lg font-semibold"
                  style={{
                    color:
                      combined.completedCount > 0
                        ? 'var(--color-positive)'
                        : 'var(--color-text-primary)',
                  }}
                >
                  {combined.completedCount}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Income Linked
                </span>
                <span
                  className="font-heading text-lg font-semibold"
                  style={{ color: 'var(--color-positive)' }}
                >
                  +{formatRupee(combined.totalCashflow)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Remaining Target
                </span>
                <span className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(combined.totalRemaining)}
                </span>
              </div>
            </div>
          </section>

          {/* 2. 4 Persisted Display Modes */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Goal display modes"
              className="grid grid-cols-4 sm:flex sm:items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
            >
              {GOAL_DISPLAY_MODES.map(({ id, label, icon: Icon }) => {
                const active = displayMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    id={`goal-mode-${id}`}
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

            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
              {goalsWithProgress.length}{' '}
              {goalsWithProgress.length === 1 ? 'milestone' : 'milestones'} · weighted overall{' '}
              {combined.overallPercentage}%
            </span>
          </div>

          {/* 3. Main Content Area by Display Mode */}
          {goalsWithProgress.length === 0 ? (
            <div className="rounded-2xl p-8 bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-center space-y-3">
              <Target className="w-8 h-8 mx-auto text-[var(--color-text-dim)]" />
              <div className="space-y-1">
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  Begin Your First Ambition
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                  Set a meaningful milestone and link portions of real Income Studio entries
                  without duplicating transactions.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAddGoal}
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--color-positive)',
                  color: 'var(--color-text-inverse)',
                }}
              >
                <Plus className="w-4 h-4" />
                <span>Create First Goal</span>
              </button>
            </div>
          ) : displayMode === 'completed' ? (
            completedGoals.length === 0 ? (
              <div className="rounded-2xl p-8 bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-2">
                <Trophy className="w-8 h-8 mx-auto text-[var(--color-text-dim)]" />
                <h3 className="font-heading text-base font-semibold text-[var(--color-text-primary)]">
                  No Completed Targets Yet
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                  When a goal reaches or exceeds 100% of its target, it appears here for review.
                  No automatic transfers are ever performed.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className="p-3.5 rounded-xl border flex items-start gap-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--color-positive-soft)',
                    borderColor: 'var(--color-positive-border)',
                  }}
                >
                  <CheckCircle2
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: 'var(--color-positive)' }}
                  />
                  <span className="text-[var(--color-text-primary)]">
                    {completedGoals.length}{' '}
                    {completedGoals.length === 1 ? 'milestone has' : 'milestones have'} reached or
                    exceeded target funding. No funds were automatically moved or reclassified.
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {completedGoals.map((goal) => renderAmbitionDossier(goal))}
                </div>
              </div>
            )
          ) : displayMode === 'timeline' ? (
            <div className="space-y-5">
              {timelineGroups.map((group) => (
                <section key={group.key} className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--color-divider)]">
                    <h3
                      className="font-heading text-sm font-semibold"
                      style={{
                        color:
                          group.tone === 'overdue'
                            ? 'var(--color-warning)'
                            : group.tone === 'completed'
                            ? 'var(--color-positive)'
                            : 'var(--color-text-primary)',
                      }}
                    >
                      {group.title}
                    </h3>
                    <span className="text-[11px] text-[var(--color-text-muted)]">
                      {group.subtitle}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {group.goals.map((goal) => renderAmbitionDossier(goal))}
                  </div>
                </section>
              ))}
            </div>
          ) : displayMode === 'ledger' ? (
            <div className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] overflow-hidden divide-y divide-[var(--color-divider)]">
              {goalsWithProgress.map((goal) => {
                const statusMeta = computeGoalStatusMeta(goal);
                const iden = getGoalCategoryIdentity(goal.category);
                const isExpanded = Boolean(expandedGoalMap[goal.id]);
                return (
                  <div key={goal.id} className="p-3.5 sm:px-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => toggleExpandGoal(goal.id)}
                        className="flex-1 text-left flex items-center justify-between gap-3 min-w-0 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="font-heading text-sm font-semibold text-[var(--color-text-primary)] block truncate">
                            {goal.name}
                          </span>
                          <span className="text-[11px] inline-flex items-center gap-1.5">
                            <span style={{ color: iden.accentVar }}>{iden.shortLabel}</span>
                            <span className="text-[var(--color-text-dim)]">·</span>
                            <span style={{ color: statusMeta.colorVar }} className="font-semibold">
                              {statusMeta.label}
                            </span>
                            {goal.targetDate && (
                              <>
                                <span className="text-[var(--color-text-dim)]">·</span>
                                <span className="text-[var(--color-text-dim)]">
                                  {formatFinancialDate(goal.targetDate)}
                                </span>
                              </>
                            )}
                          </span>
                        </div>
                        <div className="text-right af-tabular-num shrink-0">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)] block">
                            {formatRupee(goal.totalProgress)} / {formatRupee(goal.targetAmount)}
                          </span>
                          <span
                            className="text-[11px] font-semibold"
                            style={{ color: statusMeta.colorVar }}
                          >
                            {goal.percentage}%
                            {statusMeta.overTargetAmount > 0
                              ? ` (+${formatRupee(statusMeta.overTargetAmount)})`
                              : ''}
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 self-end sm:self-auto shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditGoal(goal)}
                          aria-label={`Edit ${goal.name}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-hover)] cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setGoalToDelete(goal)}
                          aria-label={`Delete ${goal.name}`}
                          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center hover:bg-[var(--color-negative-soft)] cursor-pointer"
                          style={{ color: 'var(--color-negative)' }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {isExpanded && renderContributionTrace(goal)}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {goalsWithProgress.map((goal) => renderAmbitionDossier(goal))}
            </div>
          )}

          {/* 4. Footer Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-[var(--color-divider)]">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 min-w-0">
              <button
                type="button"
                id="goals-reset-defaults-btn"
                onClick={() => setIsResetConfirmOpen(true)}
                className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] inline-flex items-center justify-center sm:justify-start gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Defaults</span>
              </button>
              <span className="text-[11px] text-[var(--color-text-dim)] inline-flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 shrink-0 text-[var(--color-positive)]" />
                <span>Zero duplicate transactions created by goal attribution.</span>
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="af-btn-secondary min-h-[44px] px-5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              Close Studio
            </button>
          </div>
        </div>
      </Modal>

      {/* Accessible Delete Goal Confirmation Dialog */}
      <Modal
        isOpen={Boolean(goalToDelete)}
        onClose={() => !isDeleting && setGoalToDelete(null)}
        id="goal-delete-confirm-modal"
        title="Remove Financial Goal?"
        subtitle={goalToDelete?.name}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 pt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
          <p>
            Deleting{' '}
            <strong className="text-[var(--color-text-primary)]">{goalToDelete?.name}</strong>{' '}
            removes only this milestone tracker. Original income transactions, linked account
            balances, and net worth remain completely untouched.
          </p>
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => setGoalToDelete(null)}
              className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              id="confirm-delete-goal-btn"
              disabled={isDeleting}
              onClick={confirmDeleteGoal}
              className="min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-negative)',
                color: 'var(--color-text-inverse)',
              }}
            >
              {isDeleting ? 'Removing...' : 'Remove Goal'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Accessible Reset Goals Confirmation Dialog */}
      <Modal
        isOpen={isResetConfirmOpen}
        onClose={() => !isResetting && setIsResetConfirmOpen(false)}
        id="goal-reset-confirm-modal"
        title="Reset Goals to Defaults?"
        subtitle="Milestones only"
        maxWidth="max-w-md"
      >
        <div className="space-y-4 pt-1 text-xs text-[var(--color-text-secondary)] leading-relaxed">
          <p>
            Custom goal definitions will be replaced with Afinity&apos;s recommended defaults.
            Recorded income transactions and account balances will not be modified.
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
              id="confirm-reset-goals-btn"
              disabled={isResetting}
              onClick={confirmResetGoals}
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
