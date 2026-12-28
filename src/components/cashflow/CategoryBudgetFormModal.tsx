import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Check,
  Info,
  Layers,
  PieChart,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CategoryBudget, BudgetPeriod, SubcategoryBudget } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import {
  calculateBudgetVsActual,
  getBudgetPeriodDateRange,
} from '../../services/budgetService';
import {
  computeBudgetStatusMeta,
  findDuplicateActiveBudget,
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

interface CategoryBudgetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  budget?: CategoryBudget | null;
  initialCategoryId?: string;
  onSave: (budget: CategoryBudget) => Promise<void>;
  onToast?: (msg: string) => void;
}

const PERIOD_OPTIONS: Array<{ id: BudgetPeriod; label: string; short: string }> = [
  { id: 'MONTHLY', label: 'Monthly', short: 'Monthly' },
  { id: 'WEEKLY', label: 'Weekly', short: 'Weekly' },
  { id: 'QUARTERLY', label: 'Quarterly', short: 'Quarterly' },
  { id: 'YEARLY', label: 'Yearly', short: 'Yearly' },
];

export const CategoryBudgetFormModal: React.FC<CategoryBudgetFormModalProps> = ({
  isOpen,
  onClose,
  budget,
  initialCategoryId,
  onSave,
  onToast,
}) => {
  const { transactionCategories, categoryBudgets, cashflowTransactions } =
    useFinancialData();

  const expenseCategories = useMemo(
    () =>
      transactionCategories.filter(
        (c) => c.type === 'EXPENSE' && c.status === 'active'
      ),
    [transactionCategories]
  );

  const [categoryId, setCategoryId] = useState<string>('');
  const [period, setPeriod] = useState<BudgetPeriod>('MONTHLY');
  const [limitAmount, setLimitAmount] = useState<string>('');
  const [warningThreshold, setWarningThreshold] = useState<number>(80);
  const [notes, setNotes] = useState<string>('');
  const [subcategoryLimits, setSubcategoryLimits] = useState<Record<string, string>>({});
  const [showSubcategories, setShowSubcategories] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');

  // Guard initialization so background context refreshes never wipe active user input
  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    prevIsOpenRef.current = isOpen;
    if (!justOpened) return;

    setError(null);
    setIsSubmitting(false);

    if (budget) {
      const subLimits: Record<string, string> = {};
      if (budget.subcategories) {
        budget.subcategories.forEach((s) => {
          subLimits[s.subcategoryId] = s.limitAmount.toString();
        });
      }
      setCategoryId(budget.categoryId);
      setPeriod(budget.period || 'MONTHLY');
      setLimitAmount(budget.limitAmount.toString());
      setWarningThreshold(budget.warningThresholdPercentage ?? 80);
      setNotes(budget.notes || '');
      setSubcategoryLimits(subLimits);
      setShowSubcategories(Object.keys(subLimits).length > 0);
      setInitialSnapshot(
        JSON.stringify({
          categoryId: budget.categoryId,
          period: budget.period || 'MONTHLY',
          limitAmount: budget.limitAmount.toString(),
          warningThreshold: budget.warningThresholdPercentage ?? 80,
          notes: budget.notes || '',
          subLimits,
        })
      );
    } else {
      const availableFirst = expenseCategories.find(
        (c) => !findDuplicateActiveBudget(categoryBudgets || [], c.id)
      );
      const defaultCatId =
        initialCategoryId || availableFirst?.id || expenseCategories[0]?.id || '';
      setCategoryId(defaultCatId);
      setPeriod('MONTHLY');
      setLimitAmount('5000');
      setWarningThreshold(80);
      setNotes('');
      setSubcategoryLimits({});
      setShowSubcategories(false);
      setInitialSnapshot(
        JSON.stringify({
          categoryId: defaultCatId,
          period: 'MONTHLY',
          limitAmount: '5000',
          warningThreshold: 80,
          notes: '',
          subLimits: {},
        })
      );
    }
  }, [isOpen, budget, initialCategoryId, expenseCategories, categoryBudgets]);

  const currentSnapshot = JSON.stringify({
    categoryId,
    period,
    limitAmount,
    warningThreshold,
    notes,
    subLimits: subcategoryLimits,
  });

  const isDirty = isOpen && initialSnapshot !== '' && currentSnapshot !== initialSnapshot;

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'category-budget-form-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const selectedCategory = useMemo(
    () => expenseCategories.find((c) => c.id === categoryId),
    [expenseCategories, categoryId]
  );

  const activeSubcategories = useMemo(
    () => (selectedCategory?.subcategories || []).filter((s) => s.status === 'active'),
    [selectedCategory]
  );

  const duplicateBudget = useMemo(() => {
    if (budget || !categoryId) return undefined;
    return findDuplicateActiveBudget(categoryBudgets || [], categoryId);
  }, [budget, categoryId, categoryBudgets]);

  const parsedLimit = roundCurrency(parseFloat(limitAmount) || 0);

  const subcategoryLimitSum = useMemo(() => {
    let sum = 0;
    for (const sub of activeSubcategories) {
      const val = parseFloat(subcategoryLimits[sub.id] || '');
      if (!Number.isNaN(val) && val > 0) sum += val;
    }
    return roundCurrency(sum);
  }, [activeSubcategories, subcategoryLimits]);

  // Live spending preview for the selected category in the chosen period
  const preview = useMemo(() => {
    if (!selectedCategory || parsedLimit <= 0) return null;
    const { startDate, endDate, periodLabel } = getBudgetPeriodDateRange(period);
    const hypotheticalBudget: CategoryBudget = {
      id: budget?.id || '__preview__',
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      period,
      limitAmount: parsedLimit,
      warningThresholdPercentage: warningThreshold,
      subcategories: [],
      status: 'ACTIVE',
      createdAt: '',
      updatedAt: '',
    };
    const [res] = calculateBudgetVsActual({
      budgets: [hypotheticalBudget],
      cashflowTransactions: cashflowTransactions || [],
      categories: transactionCategories,
      startDate,
      endDate,
      periodLabel,
    });
    if (!res) return null;
    const statusMeta = computeBudgetStatusMeta(res, warningThreshold);
    return { res, statusMeta, periodLabel };
  }, [
    selectedCategory,
    parsedLimit,
    period,
    warningThreshold,
    budget?.id,
    cashflowTransactions,
    transactionCategories,
  ]);

  const handleSubcategoryLimitChange = (subId: string, val: string) => {
    setSubcategoryLimits((prev) => ({
      ...prev,
      [subId]: val,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (Number.isNaN(parsedLimit) || parsedLimit <= 0) {
      setError('Please enter a budget limit greater than ₹0.');
      return;
    }

    if (!selectedCategory) {
      setError('Please select an active expense category.');
      return;
    }

    if (duplicateBudget) {
      setError(
        `An active budget already exists for ${selectedCategory.name}. Edit the existing budget to adjust its limit.`
      );
      return;
    }

    const subcategoryBudgetsList: SubcategoryBudget[] = [];
    for (const sub of activeSubcategories) {
      const valStr = subcategoryLimits[sub.id];
      if (valStr && !Number.isNaN(parseFloat(valStr))) {
        const subAmt = roundCurrency(parseFloat(valStr));
        if (subAmt < 0) {
          setError(`Subcategory cap for ${sub.name} cannot be negative.`);
          return;
        }
        if (subAmt > 0) {
          subcategoryBudgetsList.push({
            subcategoryId: sub.id,
            subcategoryName: sub.name,
            limitAmount: subAmt,
          });
        }
      }
    }

    await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const budgetRecord: CategoryBudget = {
          id: budget?.id || `bgt_${categoryId}_${Date.now()}`,
          categoryId: selectedCategory.id,
          categoryName: selectedCategory.name,
          period,
          limitAmount: parsedLimit,
          warningThresholdPercentage: warningThreshold,
          subcategories: subcategoryBudgetsList,
          notes: notes.trim() || undefined,
          status: 'ACTIVE',
          createdAt: budget?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        await onSave(budgetRecord);
        onToast?.(
          budget
            ? `Updated budget for ${selectedCategory.name} to ${formatRupee(parsedLimit)}`
            : `Created ${formatRupee(parsedLimit)} budget for ${selectedCategory.name}`
        );
        onClose();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to save budget limit.');
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  const IconComp = selectedCategory
    ? getCategoryIconComponent(selectedCategory.icon)
    : PieChart;

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      closeOnEscape={!isSubmitting}
      closeOnBackdrop={!isSubmitting}
      disableClose={isSubmitting}
      id="category-budget-form-modal"
      title={budget ? 'Edit Category Budget' : 'Configure Category Budget'}
      subtitle="Set a disciplined spending boundary — zero impact on account balances"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1" data-ui-v2="true">
        <StudioDiscardBanner
          visible={showDiscardConfirm}
          onKeepEditing={cancelDiscard}
          onDiscard={confirmDiscard}
        />

        {error && (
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
            <span className="font-medium text-[var(--color-text-primary)]">{error}</span>
          </div>
        )}

        {/* 1. Limit Amount Hero */}
        <StudioAmountHero
          id="budget-limit-amount-input"
          label="Planned Spending Limit"
          value={limitAmount}
          onChange={setLimitAmount}
          tone="neutral"
          presets={[2000, 5000, 10000, 15000, 25000]}
          presetMode="set"
          calculatorToggleId="budget-limit-calculator-toggle"
          disabled={isSubmitting}
        />

        {/* 2. Expense Category Selection */}
        <div className="space-y-1.5">
          <label
            htmlFor="budget-category-select"
            className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
          >
            Expense Category
          </label>
          <select
            id="budget-category-select"
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setSubcategoryLimits({});
            }}
            disabled={Boolean(budget) || isSubmitting}
            className="w-full min-h-[44px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] px-3.5 text-base sm:text-sm text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)] transition-colors cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed"
          >
            {expenseCategories.map((c) => {
              const hasExisting =
                !budget && Boolean(findDuplicateActiveBudget(categoryBudgets || [], c.id));
              return (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {hasExisting ? ' (Already budgeted)' : ''}
                </option>
              );
            })}
          </select>

          {selectedCategory && (
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                style={{
                  backgroundColor: selectedCategory.color || 'var(--color-accent-primary)',
                }}
              >
                <IconComp className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                  {selectedCategory.name}
                </span>
                <span className="text-[11px] text-[var(--color-text-muted)]">
                  {activeSubcategories.length}{' '}
                  {activeSubcategories.length === 1 ? 'subcategory' : 'subcategories'} available
                </span>
              </div>
              {duplicateBudget && (
                <span
                  className="text-[11px] font-semibold shrink-0"
                  style={{ color: 'var(--color-warning)' }}
                >
                  Duplicate
                </span>
              )}
            </div>
          )}

          {duplicateBudget && (
            <p
              className="text-xs leading-relaxed"
              style={{ color: 'var(--color-warning)' }}
            >
              An active budget ({formatRupee(duplicateBudget.limitAmount)}) already covers{' '}
              {selectedCategory?.name}. Pick another category or edit the existing budget.
            </p>
          )}
        </div>

        {/* 3. Budget Period */}
        <div className="space-y-1.5">
          <span className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
            Budget Period
          </span>
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setPeriod(opt.id)}
                  className={cn(
                    'min-h-[40px] rounded-lg text-xs font-semibold transition-colors cursor-pointer px-1',
                    active
                      ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)] shadow-xs'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {opt.short}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Warning Threshold */}
        <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="budget-warning-threshold-slider"
              className="text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Approaching Limit Alert</span>
            </label>
            <span
              className="text-xs font-semibold af-tabular-num"
              style={{ color: 'var(--color-warning)' }}
            >
              {warningThreshold}%
            </span>
          </div>
          <input
            id="budget-warning-threshold-slider"
            type="range"
            min="50"
            max="95"
            step="5"
            value={warningThreshold}
            disabled={isSubmitting}
            onChange={(e) => setWarningThreshold(parseInt(e.target.value, 10))}
            className="w-full cursor-pointer accent-[var(--color-accent-primary)]"
          />
          <div className="flex justify-between text-[11px] text-[var(--color-text-dim)] af-tabular-num">
            <span>50%</span>
            <span>80% recommended</span>
            <span>95%</span>
          </div>
        </div>

        {/* 5. Live Spending Preview (Editing or Creating) */}
        {preview && (
          <div
            id="budget-form-live-preview"
            className="p-3.5 rounded-xl border space-y-2"
            style={{
              backgroundColor: 'var(--color-bg-card)',
              borderColor: 'var(--color-border-default)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]">
                Live Preview · {preview.periodLabel}
              </span>
              <span
                className="text-[11px] font-semibold"
                style={{ color: preview.statusMeta.colorVar }}
              >
                {preview.statusMeta.label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1 text-xs af-tabular-num">
              {budget ? (
                <div>
                  <span className="text-[11px] text-[var(--color-text-dim)] block">
                    Current Limit
                  </span>
                  <span className="font-semibold text-[var(--color-text-secondary)]">
                    {formatRupee(budget.limitAmount)}
                  </span>
                </div>
              ) : null}
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Eligible Spent
                </span>
                <span className="font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(preview.res.netActual)}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  {preview.res.remainingAmount >= 0 ? 'Expected Remaining' : 'Over Limit By'}
                </span>
                <span
                  className="font-semibold"
                  style={{
                    color:
                      preview.res.remainingAmount >= 0
                        ? 'var(--color-positive)'
                        : 'var(--color-negative)',
                  }}
                >
                  {formatRupee(Math.abs(preview.res.remainingAmount))}
                </span>
              </div>
              {!budget && (
                <div>
                  <span className="text-[11px] text-[var(--color-text-dim)] block">
                    Utilization
                  </span>
                  <span className="font-semibold text-[var(--color-text-primary)]">
                    {preview.res.utilizationPercentage}%
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 6. Optional Subcategory Caps */}
        {activeSubcategories.length > 0 && (
          <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSubcategories((v) => !v)}
              className="w-full min-h-[44px] px-3.5 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer hover:bg-[var(--color-bg-hover)] transition-colors"
            >
              <span className="inline-flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Subcategory Caps (Optional)</span>
              </span>
              <span className="text-[11px] font-normal text-[var(--color-text-muted)] af-tabular-num">
                {subcategoryLimitSum > 0
                  ? `${formatRupee(subcategoryLimitSum)} capped`
                  : showSubcategories
                  ? 'Hide'
                  : 'Configure'}
              </span>
            </button>

            {showSubcategories && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-[var(--color-divider)] space-y-2.5">
                <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                  Subcategory caps help track finer spending inside {selectedCategory?.name}. They
                  never add on top of or double-count against the parent limit.
                </p>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {activeSubcategories.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]"
                    >
                      <span className="text-xs font-medium text-[var(--color-text-primary)] truncate">
                        {sub.name}
                      </span>
                      <div className="relative w-32 shrink-0">
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-dim)] text-xs font-semibold">
                          ₹
                        </span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          placeholder="No cap"
                          value={subcategoryLimits[sub.id] || ''}
                          disabled={isSubmitting}
                          onChange={(e) =>
                            handleSubcategoryLimitChange(sub.id, e.target.value)
                          }
                          className="w-full min-h-[38px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] pl-6 pr-2 text-base sm:text-xs font-semibold af-tabular-num text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {parsedLimit > 0 && subcategoryLimitSum > parsedLimit && (
                  <p
                    className="text-[11px] leading-relaxed af-tabular-num"
                    style={{ color: 'var(--color-warning)' }}
                  >
                    Subcategory caps ({formatRupee(subcategoryLimitSum)}) exceed the parent limit (
                    {formatRupee(parsedLimit)}). Parent tracking remains capped to{' '}
                    {formatRupee(parsedLimit)}.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* 7. Notes */}
        <div className="space-y-1.5">
          <label
            htmlFor="budget-notes-input"
            className="block text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
          >
            Planning Notes (Optional)
          </label>
          <input
            id="budget-notes-input"
            type="text"
            value={notes}
            disabled={isSubmitting}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={200}
            placeholder="e.g. Keep dining and deliveries balanced this month"
            className="w-full min-h-[44px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] px-3.5 text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
          />
        </div>

        {/* Accounting Neutrality Note */}
        <div className="flex items-start gap-2 text-[11px] text-[var(--color-text-muted)] leading-relaxed pt-1">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--color-accent-primary)]" />
          <span>
            Creating or editing a budget sets a planning guardrail only. It never alters bank
            balances, liabilities, or recorded transactions.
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
            id="save-category-budget-btn"
            disabled={isSubmitting || Boolean(duplicateBudget) || parsedLimit <= 0}
            className="min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--color-accent-primary)',
              color: 'var(--color-text-inverse)',
            }}
          >
            <Check className="w-4 h-4" />
            <span>
              {isSubmitting ? 'Saving...' : budget ? 'Save Changes' : 'Save Budget'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
