import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  Info,
  Laptop,
  Layers,
  Plane,
  ShieldCheck,
  Target,
  TrendingUp,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { calculateGoalProgress } from '../../services/goalService';
import { FinancialGoal, FinancialGoalCategory } from '../../types';
import {
  GOAL_CATEGORY_IDENTITIES,
  computeGoalPlanningGuidance,
  roundCurrency,
} from '../../utils/budgetGoalStudio';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import {
  StudioAmountHero,
  StudioDiscardBanner,
  useStudioUnsavedGuard,
} from './studio';
import { cn } from '../../utils/cn';

interface FinancialGoalFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  goalToEdit?: FinancialGoal | null;
  onSuccess?: (message: string) => void;
}

const CATEGORY_ORDER: FinancialGoalCategory[] = [
  'EMERGENCY',
  'SAVINGS',
  'PURCHASE',
  'TRAVEL',
  'INVESTMENT',
  'DEBT_PAYOFF',
  'OTHER',
];

const CATEGORY_COLOR_HEX: Record<FinancialGoalCategory, string> = {
  EMERGENCY: '#10b981',
  SAVINGS: '#06b6d4',
  PURCHASE: '#8b5cf6',
  TRAVEL: '#3b82f6',
  INVESTMENT: '#f59e0b',
  DEBT_PAYOFF: '#ec4899',
  OTHER: '#64748b',
};

const CATEGORY_ICON_NAME: Record<FinancialGoalCategory, string> = {
  EMERGENCY: 'ShieldCheck',
  SAVINGS: 'Target',
  PURCHASE: 'Laptop',
  TRAVEL: 'Plane',
  INVESTMENT: 'TrendingUp',
  DEBT_PAYOFF: 'Layers',
  OTHER: 'Target',
};

import { renderGoalCategoryIcon } from '../../utils/goalCategoryIcon';
export { renderGoalCategoryIcon };

export const FinancialGoalFormModal: React.FC<FinancialGoalFormModalProps> = ({
  isOpen,
  onClose,
  goalToEdit,
  onSuccess,
}) => {
  const { saveFinancialGoal, cashflowTransactions } = useFinancialData();

  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<FinancialGoalCategory>('SAVINGS');
  const [targetAmount, setTargetAmount] = useState<string>('');
  const [baselineAmount, setBaselineAmount] = useState<string>('0');
  const [targetDate, setTargetDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');

  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;

    setErrorMessage(null);
    setIsSubmitting(false);

    if (goalToEdit) {
      const snap = {
        name: goalToEdit.name,
        category: goalToEdit.category,
        targetAmount: String(goalToEdit.targetAmount),
        baselineAmount: goalToEdit.baselineAmount ? String(goalToEdit.baselineAmount) : '0',
        targetDate: goalToEdit.targetDate || '',
        notes: goalToEdit.notes || '',
      };
      setName(snap.name);
      setCategory(snap.category);
      setTargetAmount(snap.targetAmount);
      setBaselineAmount(snap.baselineAmount);
      setTargetDate(snap.targetDate);
      setNotes(snap.notes);
      setInitialSnapshot(JSON.stringify(snap));
    } else {
      const snap = {
        name: '',
        category: 'SAVINGS' as FinancialGoalCategory,
        targetAmount: '',
        baselineAmount: '0',
        targetDate: '',
        notes: '',
      };
      setName(snap.name);
      setCategory(snap.category);
      setTargetAmount(snap.targetAmount);
      setBaselineAmount(snap.baselineAmount);
      setTargetDate(snap.targetDate);
      setNotes(snap.notes);
      setInitialSnapshot(JSON.stringify(snap));
    }
  }, [isOpen, goalToEdit]);

  const currentSnapshot = JSON.stringify({
    name,
    category,
    targetAmount,
    baselineAmount,
    targetDate,
    notes,
  });

  const isDirty = isOpen && initialSnapshot !== '' && currentSnapshot !== initialSnapshot;

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'financial-goal-form-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const parsedTarget = roundCurrency(parseFloat(targetAmount) || 0);
  const parsedBaseline = roundCurrency(parseFloat(baselineAmount) || 0);

  const existingCashflowTotal = useMemo(() => {
    if (!goalToEdit) return 0;
    return calculateGoalProgress(goalToEdit, cashflowTransactions || [])
      .cashflowContributionsTotal;
  }, [goalToEdit, cashflowTransactions]);

  const projectedProgress = roundCurrency(Math.max(0, parsedBaseline) + existingCashflowTotal);
  const projectedRemaining = Math.max(0, roundCurrency(parsedTarget - projectedProgress));
  const projectedPct =
    parsedTarget > 0 ? Math.min(100, Math.round((projectedProgress / parsedTarget) * 100)) : 0;

  const planningGuidance = useMemo(() => {
    if (parsedTarget <= 0) return null;
    return computeGoalPlanningGuidance({
      targetAmount: parsedTarget,
      totalProgress: projectedProgress,
      targetDate: targetDate || undefined,
    });
  }, [parsedTarget, projectedProgress, targetDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter a goal name.');
      return;
    }

    if (Number.isNaN(parsedTarget) || parsedTarget <= 0) {
      setErrorMessage('Target amount must be greater than ₹0.');
      return;
    }

    if (Number.isNaN(parsedBaseline) || parsedBaseline < 0) {
      setErrorMessage('Baseline saved amount cannot be negative.');
      return;
    }

    await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const goalPayload: FinancialGoal = {
          id:
            goalToEdit?.id ||
            `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          name: trimmedName,
          category,
          targetAmount: parsedTarget,
          baselineAmount: parsedBaseline,
          targetDate: targetDate || undefined,
          color: CATEGORY_COLOR_HEX[category] || '#10b981',
          icon: CATEGORY_ICON_NAME[category] || 'Target',
          notes: notes.trim() || undefined,
          status: goalToEdit?.status || 'ACTIVE',
          createdAt: goalToEdit?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        await saveFinancialGoal(goalPayload);
        onSuccess?.(
          goalToEdit
            ? `Updated goal "${goalPayload.name}"`
            : `Created goal "${goalPayload.name}" with target ${formatRupee(parsedTarget)}`
        );
        onClose();
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to save financial goal.'
        );
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      closeOnEscape={!isSubmitting}
      closeOnBackdrop={!isSubmitting}
      disableClose={isSubmitting}
      id="cashflow-goal-form-modal"
      title={goalToEdit ? 'Edit Financial Ambition' : 'New Financial Ambition'}
      subtitle="Define a milestone funded by explicit Income Studio allocations"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1" data-ui-v2="true">
        <StudioDiscardBanner
          visible={showDiscardConfirm}
          onKeepEditing={cancelDiscard}
          onDiscard={confirmDiscard}
        />

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl border text-xs flex items-start gap-2"
            style={{
              backgroundColor: 'var(--color-negative-soft)',
              borderColor: 'var(--color-negative-border)',
              color: 'var(--color-negative)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="font-medium text-[var(--color-text-primary)]">{errorMessage}</span>
          </div>
        )}

        {/* 1. Target Amount Hero */}
        <StudioAmountHero
          id="goal-target-amount-input"
          label="Target Milestone Amount"
          value={targetAmount}
          onChange={setTargetAmount}
          tone="income"
          presets={[25000, 50000, 100000, 250000, 500000]}
          presetMode="set"
          calculatorToggleId="goal-target-calculator-toggle"
          disabled={isSubmitting}
        />

        {/* 2. Goal Name */}
        <div className="space-y-1.5">
          <label
            htmlFor="goal-name-input"
            className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
          >
            Milestone Name *
          </label>
          <input
            type="text"
            id="goal-name-input"
            value={name}
            disabled={isSubmitting}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emergency Reserve, Japan Trip, Home Downpayment"
            required
            maxLength={60}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
          />
        </div>

        {/* 3. Semantic Category Picker */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
            Ambition Category
          </span>
          <div className="flex flex-wrap gap-2">
            {CATEGORY_ORDER.map((catId) => {
              const iden = GOAL_CATEGORY_IDENTITIES[catId];
              const active = category === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setCategory(catId)}
                  className={cn(
                    'min-h-[44px] px-3 py-2 rounded-xl border text-left inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-bg-card)] border-[var(--color-accent-primary)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                  )}
                >
                  <span
                    className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: iden.softBgVar,
                      color: iden.accentVar,
                    }}
                  >
                    {renderGoalCategoryIcon(catId, 'w-3.5 h-3.5')}
                  </span>
                  <span className="text-xs font-semibold">{iden.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Baseline Saved & Target Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="goal-baseline-amount-input"
              className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
            >
              Prior Saved Baseline (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] text-xs font-semibold">
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                id="goal-baseline-amount-input"
                step="any"
                min="0"
                value={baselineAmount}
                disabled={isSubmitting}
                onChange={(e) => setBaselineAmount(e.target.value)}
                placeholder="0"
                className="w-full min-h-[44px] pl-7 pr-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm font-semibold af-tabular-num text-[var(--color-text-primary)]"
              />
            </div>
            <p className="text-[11px] text-[var(--color-text-dim)]">
              Starting attribution only; does not alter bank cash.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="goal-target-date-input"
              className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)] inline-flex items-center gap-1"
            >
              <Calendar className="w-3 h-3 text-[var(--color-accent-primary)]" />
              <span>Target Date (Optional)</span>
            </label>
            <input
              type="date"
              id="goal-target-date-input"
              value={targetDate}
              disabled={isSubmitting}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] cursor-pointer"
            />
          </div>
        </div>

        {/* 5. Live Progress & Planning Preview */}
        {parsedTarget > 0 && (
          <div
            id="goal-form-live-preview"
            className="p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                {goalToEdit ? 'Updated Target Preview' : 'Milestone Preview'}
              </span>
              <span
                className="font-semibold af-tabular-num"
                style={{ color: 'var(--color-positive)' }}
              >
                {projectedPct}% funded
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs af-tabular-num">
              {goalToEdit && (
                <div>
                  <span className="text-[11px] text-[var(--color-text-dim)] block">
                    Previous Target
                  </span>
                  <span className="font-semibold text-[var(--color-text-secondary)]">
                    {formatRupee(goalToEdit.targetAmount)}
                  </span>
                </div>
              )}
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Recorded Progress
                </span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(projectedProgress)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Remaining
                </span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(projectedRemaining)}
                </span>
              </div>
              {!goalToEdit && planningGuidance?.requiredMonthlyAllocation !== null && planningGuidance && (
                <div>
                  <span className="text-[11px] text-[var(--color-text-dim)] block">
                    Simple Pace
                  </span>
                  <span className="font-semibold text-[var(--color-accent-primary)]">
                    {formatRupee(planningGuidance.requiredMonthlyAllocation)}/mo
                  </span>
                </div>
              )}
            </div>

            {goalToEdit && existingCashflowTotal > 0 && (
              <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                Linked Income contributions ({formatRupee(existingCashflowTotal)}) are preserved
                automatically.
              </p>
            )}
          </div>
        )}

        {/* 6. Notes */}
        <div className="space-y-1.5">
          <label
            htmlFor="goal-notes-input"
            className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
          >
            Strategic Notes (Optional)
          </label>
          <input
            type="text"
            id="goal-notes-input"
            value={notes}
            disabled={isSubmitting}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Allocate ₹5,000 monthly from salary inflow"
            maxLength={200}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
          />
        </div>

        {/* Accounting Neutrality Note */}
        <div className="flex items-start gap-2 text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-positive)]" />
          <span>
            Creating or editing a goal never creates money, records income, or alters your net
            worth. Progress is tracked strictly from baseline plus linked Income Studio entries.
          </span>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-3 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={requestClose}
            disabled={isSubmitting}
            className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="save-financial-goal-btn"
            disabled={isSubmitting || parsedTarget <= 0}
            className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--color-positive)',
              color: 'var(--color-text-inverse)',
            }}
          >
            <Check className="w-4 h-4" />
            <span>
              {isSubmitting ? 'Saving...' : goalToEdit ? 'Save Changes' : 'Create Goal'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
