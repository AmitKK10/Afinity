import React, { useState, useEffect } from 'react';
import { Modal } from '../ui/Modal';
import {
  CATEGORY_ICONS,
  CATEGORY_COLORS,
  getCategoryIconComponent,
  getColorOption,
} from './CategoryIconPicker';
import { TransactionCategory, TransactionCategoryType } from '../../types';
import { Tag, Sparkles } from 'lucide-react';

interface CategoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: TransactionCategoryType;
  categoryToEdit?: TransactionCategory | null;
  onSave: (data: { name: string; icon: string; color: string; colorTheme: string }) => Promise<void>;
}

export const CategoryFormModal: React.FC<CategoryFormModalProps> = ({
  isOpen,
  onClose,
  type,
  categoryToEdit,
  onSave,
}) => {
  const isEditing = !!categoryToEdit;
  const isExpense = type === 'EXPENSE';

  const defaultColor = isExpense ? '#f97316' : '#10b981';
  const defaultIcon = isExpense ? 'Utensils' : 'Briefcase';

  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState(defaultIcon);
  const [selectedColor, setSelectedColor] = useState(defaultColor);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (categoryToEdit) {
        setName(categoryToEdit.name);
        setSelectedIcon(categoryToEdit.icon || defaultIcon);
        setSelectedColor(categoryToEdit.color || defaultColor);
      } else {
        setName('');
        setSelectedIcon(defaultIcon);
        setSelectedColor(defaultColor);
      }
      setError(null);
      setIsSubmitting(false);
    }
  }, [isOpen, categoryToEdit, defaultIcon, defaultColor]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a category name.');
      return;
    }

    const colorConfig = getColorOption(selectedColor);
    setIsSubmitting(true);
    setError(null);

    try {
      await onSave({
        name: trimmed,
        icon: selectedIcon,
        color: selectedColor,
        colorTheme: colorConfig.colorTheme,
      });
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save category. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const PreviewIcon = getCategoryIconComponent(selectedIcon);
  const colorObj = getColorOption(selectedColor);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Rename / Edit ${isExpense ? 'Expense' : 'Income'} Category` : `New ${isExpense ? 'Expense' : 'Income'} Category`}
      subtitle={isExpense ? 'Expense categories track outflows & purchases' : 'Income categories track salary, earnings & cash inflows'}
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-slate-200">
        {/* Live Preview Card */}
        <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center border shadow-inner ${colorObj.bgClass} ${colorObj.borderClass} ${colorObj.textClass}`}
            >
              <PreviewIcon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-xs font-bold text-slate-100 block font-heading">
                {name.trim() || 'Category Name'}
              </span>
              <span className="text-[11px] text-slate-400 font-mono">
                {isExpense ? 'EXPENSE' : 'INCOME'} • 0 subcategories
              </span>
            </div>
          </div>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider"
            style={{
              backgroundColor: `${selectedColor}20`,
              borderColor: `${selectedColor}50`,
              color: selectedColor,
            }}
          >
            Preview
          </span>
        </div>

        {/* Category Name Input */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 font-heading">
            Category Name <span className="text-rose-400">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError(null);
            }}
            placeholder={isExpense ? 'e.g., Food & Dining, Transport, Shopping' : 'e.g., Salary, Freelance, Dividend'}
            maxLength={50}
            autoFocus
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/50 text-slate-100 placeholder-slate-500 text-sm outline-none transition-all"
          />
          {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
        </div>

        {/* Accent Color Palette */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 font-heading">
            Accent Color
          </label>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
            {CATEGORY_COLORS.map((col) => {
              const isSelected = selectedColor.toLowerCase() === col.hex.toLowerCase();
              return (
                <button
                  key={col.hex}
                  type="button"
                  title={col.name}
                  onClick={() => setSelectedColor(col.hex)}
                  className={`h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${
                    isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-950 scale-105' : 'hover:scale-102 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: col.hex }}
                >
                  {isSelected && (
                    <span className="w-2 h-2 rounded-full bg-white shadow" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category Icon Grid */}
        <div>
          <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 font-heading">
            Choose Icon
          </label>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2 max-h-48 overflow-y-auto pr-1">
            {CATEGORY_ICONS.map((item) => {
              const IconComp = item.icon;
              const isSelected = selectedIcon === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSelectedIcon(item.key)}
                  title={item.label}
                  className={`p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer text-center ${
                    isSelected
                      ? 'bg-cyan-950/80 border-cyan-500 text-cyan-300 shadow-md ring-1 ring-cyan-500/50'
                      : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                  }`}
                >
                  <IconComp className="w-4 h-4" />
                  <span className="text-[9px] truncate w-full text-center leading-tight">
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
            className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/60 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer transition-all"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className={`px-5 py-2.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-lg transition-all ${
              isExpense
                ? 'bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 shadow-orange-950/40'
                : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-950/40'
            }`}
          >
            {isSubmitting ? (
              <span>Saving...</span>
            ) : (
              <span>{isEditing ? 'Save Changes' : `Create ${isExpense ? 'Expense' : 'Income'} Category`}</span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};
