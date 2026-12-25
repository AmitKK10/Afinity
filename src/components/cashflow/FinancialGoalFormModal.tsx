import React, { useState, useEffect, useRef } from 'react';
import {
  Target,
  Calendar,
  Layers,
  FileText,
  AlertCircle,
  Plus,
  Check,
  ShieldCheck,
  TrendingUp,
  Plane,
  Laptop,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FinancialGoal, FinancialGoalCategory } from '../../types';
import { formatRupee } from '../../utils/formatters';

interface FinancialGoalFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  goalToEdit?: FinancialGoal | null;
  onSuccess?: (message: string) => void;
}

const CATEGORIES: Array<{
  id: FinancialGoalCategory;
  name: string;
  icon: string;
  color: string;
}> = [
  { id: 'EMERGENCY', name: 'Emergency Fund', icon: 'ShieldCheck', color: '#10b981' },
  { id: 'SAVINGS', name: 'Savings & Reserve', icon: 'Target', color: '#06b6d4' },
  { id: 'PURCHASE', name: 'Purchase & Tech', icon: 'Laptop', color: '#8b5cf6' },
  { id: 'TRAVEL', name: 'Travel & Vacation', icon: 'Plane', color: '#3b82f6' },
  { id: 'INVESTMENT', name: 'Wealth & Investment', icon: 'TrendingUp', color: '#f59e0b' },
  { id: 'DEBT_PAYOFF', name: 'Debt Payoff', icon: 'Layers', color: '#ec4899' },
  { id: 'OTHER', name: 'Other Milestone', icon: 'Target', color: '#64748b' },
];

export const FinancialGoalFormModal: React.FC<FinancialGoalFormModalProps> = ({
  isOpen,
  onClose,
  goalToEdit,
  onSuccess,
}) => {
  const { saveFinancialGoal } = useFinancialData();

  const [name, setName] = useState<string>('');
  const [category, setCategory] = useState<FinancialGoalCategory>('SAVINGS');
  const [targetAmount, setTargetAmount] = useState<string>('');
  const [baselineAmount, setBaselineAmount] = useState<string>('');
  const [targetDate, setTargetDate] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMessage(null);
      setIsSubmitting(false);
      if (goalToEdit) {
        setName(goalToEdit.name);
        setCategory(goalToEdit.category);
        setTargetAmount(String(goalToEdit.targetAmount));
        setBaselineAmount(goalToEdit.baselineAmount ? String(goalToEdit.baselineAmount) : '0');
        setTargetDate(goalToEdit.targetDate || '');
        setNotes(goalToEdit.notes || '');
      } else {
        setName('');
        setCategory('SAVINGS');
        setTargetAmount('');
        setBaselineAmount('0');
        setTargetDate('');
        setNotes('');
      }
    }
  }, [isOpen, goalToEdit]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setErrorMessage(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Please enter a goal name');
      return;
    }

    const parsedTarget = parseFloat(targetAmount);
    if (isNaN(parsedTarget) || parsedTarget <= 0) {
      setErrorMessage('Target amount must be greater than ₹0');
      return;
    }

    const parsedBaseline = parseFloat(baselineAmount) || 0;
    if (parsedBaseline < 0) {
      setErrorMessage('Baseline amount cannot be negative');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);
    try {
      const selectedCategoryObj = CATEGORIES.find((c) => c.id === category);
      const goalPayload: FinancialGoal = {
        id: goalToEdit?.id || `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        name: trimmedName,
        category,
        targetAmount: parsedTarget,
        baselineAmount: parsedBaseline,
        targetDate: targetDate || undefined,
        color: selectedCategoryObj?.color || '#10b981',
        icon: selectedCategoryObj?.icon || 'Target',
        notes: notes.trim() || undefined,
        status: goalToEdit?.status || 'ACTIVE',
        createdAt: goalToEdit?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveFinancialGoal(goalPayload);
      onSuccess?.(
        goalToEdit
          ? `Updated goal "${goalPayload.name}"`
          : `Created new goal "${goalPayload.name}" with target ${formatRupee(parsedTarget)}`
      );
      onClose();
    } catch (err: any) {
      console.error('Failed to save financial goal:', err);
      setErrorMessage(err.message || 'Failed to save financial goal');
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={goalToEdit ? 'Edit Financial Goal' : 'New Financial Goal'}
      subtitle="Define a savings milestone to link with Cashflow income allocations"
      maxWidth="max-w-lg"
      id="cashflow-goal-form-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {errorMessage && (
          <div className="p-3 rounded-2xl bg-rose-950/80 border border-rose-800/80 text-rose-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="flex-1 font-medium">{errorMessage}</span>
          </div>
        )}

        {/* Goal Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            <span>Goal Name *</span>
          </label>
          <input
            type="text"
            id="goal-name-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Emergency Fund, Bali Vacation, New Car..."
            required
            maxLength={60}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/50 text-white text-sm font-medium placeholder:text-slate-600 transition-all"
          />
        </div>

        {/* Category Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>Category *</span>
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat.id}
                onClick={() => setCategory(cat.id)}
                className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition-all cursor-pointer ${
                  category === cat.id
                    ? 'bg-emerald-950/50 border-emerald-500/80 text-white shadow-sm'
                    : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                }`}
              >
                <div
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-xs font-semibold truncate font-heading">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Target Amount & Baseline Amount */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Target Amount */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 font-heading">
              Target Amount (₹) *
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-xs">
                ₹
              </span>
              <input
                type="number"
                id="goal-target-amount-input"
                step="any"
                min="1"
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                placeholder="100000"
                required
                className="w-full py-2.5 pl-7 pr-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-emerald-500 text-white text-sm font-mono font-bold"
              />
            </div>
          </div>

          {/* Baseline Saved Amount */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-300 font-heading">
              Baseline / Saved (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 font-mono text-xs">
                ₹
              </span>
              <input
                type="number"
                id="goal-baseline-amount-input"
                step="any"
                min="0"
                value={baselineAmount}
                onChange={(e) => setBaselineAmount(e.target.value)}
                placeholder="0"
                className="w-full py-2.5 pl-7 pr-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 text-white text-sm font-mono font-bold"
              />
            </div>
            <p className="text-[10px] text-slate-400">
              Prior savings before Cashflow tracking
            </p>
          </div>
        </div>

        {/* Target Date */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span>Target Completion Date (Optional)</span>
          </label>
          <input
            type="date"
            id="goal-target-date-input"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full py-2 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 text-white text-xs font-mono cursor-pointer"
          />
        </div>

        {/* Notes */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 font-heading">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            <span>Notes / Strategic Plan (Optional)</span>
          </label>
          <input
            type="text"
            id="goal-notes-input"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Save ₹5,000 monthly from primary salary inflow..."
            maxLength={200}
            className="w-full py-2 px-3 rounded-xl bg-slate-900/90 border border-slate-700/90 focus:border-cyan-500 text-white text-xs placeholder:text-slate-600"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-all cursor-pointer font-heading"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="save-financial-goal-btn"
            disabled={isSubmitting}
            className="py-2 px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-900/30 flex items-center gap-2 transition-all cursor-pointer font-heading"
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <>
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{goalToEdit ? 'Save Changes' : 'Create Goal'}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
