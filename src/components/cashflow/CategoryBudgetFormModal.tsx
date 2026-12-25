import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  PieChart,
  X,
  Check,
  AlertCircle,
  Tag,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CategoryBudget, BudgetPeriod, SubcategoryBudget } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { getCategoryIconComponent } from '../categories/CategoryIconPicker';
import { formatRupee } from '../../utils/formatters';

interface CategoryBudgetFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  budget?: CategoryBudget | null;
  initialCategoryId?: string;
  onSave: (budget: CategoryBudget) => Promise<void>;
  onToast?: (msg: string) => void;
}

export const CategoryBudgetFormModal: React.FC<CategoryBudgetFormModalProps> = ({
  isOpen,
  onClose,
  budget,
  initialCategoryId,
  onSave,
  onToast,
}) => {
  const { transactionCategories } = useFinancialData();

  // Active expense categories
  const expenseCategories = useMemo(() => {
    return transactionCategories.filter(
      (c) => c.type === 'EXPENSE' && c.status === 'active'
    );
  }, [transactionCategories]);

  const [categoryId, setCategoryId] = useState<string>('');
  const [period, setPeriod] = useState<BudgetPeriod>('MONTHLY');
  const [limitAmount, setLimitAmount] = useState<string>('');
  const [warningThreshold, setWarningThreshold] = useState<number>(80);
  const [notes, setNotes] = useState<string>('');
  const [subcategoryLimits, setSubcategoryLimits] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize form state
  useEffect(() => {
    if (budget) {
      setCategoryId(budget.categoryId);
      setPeriod(budget.period || 'MONTHLY');
      setLimitAmount(budget.limitAmount.toString());
      setWarningThreshold(budget.warningThresholdPercentage ?? 80);
      setNotes(budget.notes || '');

      const subLimits: Record<string, string> = {};
      if (budget.subcategories) {
        budget.subcategories.forEach((s) => {
          subLimits[s.subcategoryId] = s.limitAmount.toString();
        });
      }
      setSubcategoryLimits(subLimits);
    } else {
      const defaultCatId = initialCategoryId || expenseCategories[0]?.id || '';
      setCategoryId(defaultCatId);
      setPeriod('MONTHLY');
      setLimitAmount('5000');
      setWarningThreshold(80);
      setNotes('');
      setSubcategoryLimits({});
    }
    setError(null);
  }, [budget, initialCategoryId, isOpen, expenseCategories]);

  // Selected category object
  const selectedCategory = useMemo(() => {
    return expenseCategories.find((c) => c.id === categoryId);
  }, [expenseCategories, categoryId]);

  // Active subcategories of selected category
  const activeSubcategories = useMemo(() => {
    return (selectedCategory?.subcategories || []).filter(
      (s) => s.status === 'active'
    );
  }, [selectedCategory]);

  const handleSubcategoryLimitChange = (subId: string, val: string) => {
    setSubcategoryLimits((prev) => ({
      ...prev,
      [subId]: val,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setError(null);

    const parsedLimit = parseFloat(limitAmount);
    if (isNaN(parsedLimit) || parsedLimit <= 0) {
      setError('Please specify a valid budget limit greater than ₹0.');
      return;
    }

    if (!selectedCategory) {
      setError('Please select an expense category.');
      return;
    }

    // Build subcategory budgets if provided
    const subcategoryBudgetsList: SubcategoryBudget[] = [];
    let totalSubLimits = 0;

    for (const sub of activeSubcategories) {
      const valStr = subcategoryLimits[sub.id];
      if (valStr && !isNaN(parseFloat(valStr))) {
        const subAmt = parseFloat(valStr);
        if (subAmt > 0) {
          totalSubLimits += subAmt;
          subcategoryBudgetsList.push({
            subcategoryId: sub.id,
            subcategoryName: sub.name,
            limitAmount: subAmt,
          });
        }
      }
    }

    // Warn if subcategory limits sum exceeds category limit (soft warning)
    if (totalSubLimits > parsedLimit) {
      // Allowed, but capped logic or informative
    }

    isSubmittingRef.current = true;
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
          ? `✓ Updated budget limit for ${selectedCategory.name} to ${formatRupee(parsedLimit)}`
          : `✓ Created ${formatRupee(parsedLimit)} budget for ${selectedCategory.name}`
      );
      onClose();
    } catch (err: any) {
      console.error('Failed to save budget:', err);
      setError(err?.message || 'Failed to save budget limit.');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const IconComp = selectedCategory
    ? getCategoryIconComponent(selectedCategory.icon)
    : PieChart;

  return (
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
              {budget ? 'Edit Category Budget' : 'Configure Category Budget'}
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              Planning Limits &amp; Target Outflow Allocations
            </p>
          </div>
        </div>
      }
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 py-1 text-slate-200">
        {error && (
          <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800/80 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Category Selection */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading">
            Expense Category
          </label>
          <div className="grid grid-cols-1 gap-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={Boolean(budget)}
              className="w-full bg-[#0a1122] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 transition-colors font-medium cursor-pointer disabled:opacity-70"
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {selectedCategory && (
            <div className="mt-2 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-center gap-2.5 text-xs">
              <div
                className="w-7 h-7 rounded-lg flex items-center justify-center text-white"
                style={{ backgroundColor: selectedCategory.color || '#f97316' }}
              >
                <IconComp className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <span className="font-bold text-white font-heading">
                  {selectedCategory.name}
                </span>
                <span className="text-[10px] text-slate-400 ml-2 font-mono">
                  {activeSubcategories.length} subcategories available
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 2. Budget Limit & Period */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading">
              Budget Limit (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold font-mono text-sm">
                ₹
              </span>
              <input
                type="number"
                min="1"
                step="any"
                value={limitAmount}
                onChange={(e) => setLimitAmount(e.target.value)}
                placeholder="5000"
                required
                className="w-full bg-[#0a1122] border border-slate-800 rounded-xl pl-8 pr-3.5 py-2.5 text-sm font-mono font-bold text-white focus:outline-none focus:border-amber-500 transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading">
              Budget Period
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as BudgetPeriod)}
              className="w-full bg-[#0a1122] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 transition-colors font-medium cursor-pointer"
            >
              <option value="MONTHLY">Monthly (Default)</option>
              <option value="WEEKLY">Weekly</option>
              <option value="QUARTERLY">Quarterly</option>
              <option value="YEARLY">Yearly</option>
            </select>
          </div>
        </div>

        {/* 3. Warning Threshold */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading">
              Warning Alert Threshold
            </label>
            <span className="text-xs font-mono font-bold text-amber-400">
              {warningThreshold}% (Near Limit Alert)
            </span>
          </div>
          <input
            type="range"
            min="50"
            max="95"
            step="5"
            value={warningThreshold}
            onChange={(e) => setWarningThreshold(parseInt(e.target.value, 10))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
            <span>50%</span>
            <span>80% (Recommended)</span>
            <span>95%</span>
          </div>
        </div>

        {/* 4. Subcategory Limits (Optional Drilldown - Requirement 4) */}
        {activeSubcategories.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-[#091020] border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider font-heading flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>Subcategory Allocations (Optional)</span>
              </span>
              <span className="text-[10px] text-slate-500 font-mono">
                Individual caps
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Optionally allocate portions of the total ₹{limitAmount || '0'} limit to specific subcategories:
            </p>

            <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
              {activeSubcategories.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between gap-3 p-2 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs"
                >
                  <span className="text-slate-300 font-medium truncate">
                    {sub.name}
                  </span>
                  <div className="relative w-32 shrink-0">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 text-xs font-mono font-bold">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="No limit"
                      value={subcategoryLimits[sub.id] || ''}
                      onChange={(e) =>
                        handleSubcategoryLimitChange(sub.id, e.target.value)
                      }
                      className="w-full bg-[#0a1122] border border-slate-800 rounded-lg pl-6 pr-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. Notes */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1 font-heading">
            Notes / Intent (Optional)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Keep dining out under control this quarter"
            className="w-full bg-[#0a1122] border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs cursor-pointer transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-600 via-orange-600 to-amber-700 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md transition-all font-heading"
          >
            <Check className="w-4 h-4" />
            <span>{isSubmitting ? 'Saving...' : budget ? 'Update Budget' : 'Save Budget'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
