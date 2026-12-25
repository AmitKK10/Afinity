import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import { TransactionCategory, TransactionSubcategory } from '../../types';
import {
  CATEGORY_ICONS,
  CATEGORY_COLORS,
  getCategoryIconComponent,
  getColorOption,
} from './CategoryIconPicker';

interface SubcategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentCategory: TransactionCategory | null;
  subcategoryToEdit?: TransactionSubcategory | null;
  onSave: (data: { name: string; icon?: string; color?: string }) => Promise<void>;
}

export const SubcategoryFormModal: React.FC<SubcategoryFormModalProps> = ({
  isOpen,
  onClose,
  parentCategory,
  subcategoryToEdit,
  onSave,
}) => {
  const isEditing = !!subcategoryToEdit;
  const isExpense = parentCategory?.type === 'EXPENSE';

  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (subcategoryToEdit) {
        setName(subcategoryToEdit.name);
        setSelectedIcon(subcategoryToEdit.icon || '');
      } else {
        setName('');
        setSelectedIcon('');
      }
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, subcategoryToEdit]);

  if (!parentCategory) return null;

  const ParentIcon = getCategoryIconComponent(parentCategory.icon);
  const parentColor = getColorOption(parentCategory.color);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a subcategory name.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      await onSave({
        name: trimmed,
        icon: selectedIcon || undefined,
        color: parentCategory.color,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save subcategory. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Rename Subcategory' : 'Add Subcategory'}
      subtitle={`Nested under parent category "${parentCategory.name}"`}
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-slate-200">
        {/* Parent Category Context Pill */}
        <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${parentColor.bgClass} ${parentColor.borderClass} ${parentColor.textClass}`}
            >
              <ParentIcon className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-slate-400 block font-heading tracking-wider">
                Parent Category
              </span>
              <span className="text-xs font-bold text-slate-200">
                {parentCategory.name}
              </span>
            </div>
          </div>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase"
            style={{
              backgroundColor: `${parentCategory.color || '#06b6d4'}20`,
              borderColor: `${parentCategory.color || '#06b6d4'}40`,
              color: parentCategory.color || '#06b6d4',
            }}
          >
            {parentCategory.type}
          </span>
        </div>

        {/* Subcategory Name Input */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading">
            Subcategory Name <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={
              isExpense
                ? 'e.g., Lunch, Dinner, Petrol, Bus, Electronics'
                : 'e.g., Monthly Salary, Bonus, Consulting, Dividend'
            }
            maxLength={50}
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-slate-100 placeholder-slate-500 text-sm outline-none transition-all"
          />
          {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
        </div>

        {/* Optional Subcategory Icon Grid */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading flex items-center justify-between">
            <span>Optional Custom Icon</span>
            <span className="text-[10px] text-slate-400 normal-case font-normal">(Defaults to parent)</span>
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-8 gap-2 max-h-36 overflow-y-auto pr-1">
            {CATEGORY_ICONS.slice(0, 24).map((item) => {
              const IconComp = item.icon;
              const isSelected = selectedIcon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedIcon(isSelected ? '' : item.key)}
                  title={item.label}
                  className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-md ring-1 ring-cyan-500/50'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span className="text-[8px] truncate w-full text-center">
                    {item.label.split('/')[0]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800/80">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-slate-700 bg-slate-800/60 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={`px-5 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg transition-all ${
              isExpense
                ? 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 shadow-orange-950/40'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/40'
            }`}
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <span>{isEditing ? 'Save Changes' : 'Add Subcategory'}</span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
