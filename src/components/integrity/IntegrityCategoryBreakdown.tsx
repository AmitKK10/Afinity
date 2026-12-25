import React from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronRight,
} from 'lucide-react';
import { IntegrityCategory, IntegrityCategorySummary } from '../../types';
import { cn } from '../../utils/cn';

interface IntegrityCategoryBreakdownProps {
  categories: Record<IntegrityCategory, IntegrityCategorySummary>;
  selectedCategory: IntegrityCategory | 'ALL';
  onSelectCategory: (cat: IntegrityCategory | 'ALL') => void;
  className?: string;
}

export const IntegrityCategoryBreakdown: React.FC<IntegrityCategoryBreakdownProps> = ({
  categories,
  selectedCategory,
  onSelectCategory,
  className,
}) => {
  const catList: IntegrityCategorySummary[] = Object.values(categories);

  return (
    <div id="integrity-category-breakdown" className={cn('space-y-3', className)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-1">
        <h2 className="text-sm sm:text-base font-bold text-white font-heading">
          Subsystem Integrity Categories
        </h2>
        <span className="text-xs font-mono text-slate-400">
          Click any domain to filter detailed reconciliation items
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
        {/* 'ALL' category option */}
        <button
          type="button"
          onClick={() => onSelectCategory('ALL')}
          className={cn(
            'p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2',
            selectedCategory === 'ALL'
              ? 'bg-cyan-950/40 border-cyan-500/50 shadow-xs'
              : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold font-heading text-white">All Subsystems</span>
            <span className="text-[11px] font-mono text-slate-400">
              {catList.reduce((sum, c) => sum + c.total, 0)} checks
            </span>
          </div>
          <div className="text-[11px] font-mono text-cyan-400">Comprehensive overview</div>
        </button>

        {catList.map((cat) => {
          const isSelected = selectedCategory === cat.category;
          const hasErrors = cat.errors > 0;
          const hasWarnings = cat.warnings > 0;

          return (
            <button
              key={cat.category}
              type="button"
              onClick={() => onSelectCategory(cat.category)}
              className={cn(
                'p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2',
                isSelected
                  ? 'bg-cyan-950/40 border-cyan-500/50 shadow-xs'
                  : 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
              )}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold font-heading text-white truncate">
                  {cat.label}
                </span>
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  {cat.total}
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono">
                {cat.passed > 0 && (
                  <span className="text-emerald-400 flex items-center gap-0.5">
                    <CheckCircle2 className="w-3 h-3" />
                    {cat.passed}
                  </span>
                )}
                {cat.warnings > 0 && (
                  <span className="text-amber-400 flex items-center gap-0.5">
                    <AlertTriangle className="w-3 h-3" />
                    {cat.warnings}
                  </span>
                )}
                {cat.errors > 0 && (
                  <span className="text-rose-400 flex items-center gap-0.5">
                    <XCircle className="w-3 h-3" />
                    {cat.errors}
                  </span>
                )}
                {!hasErrors && !hasWarnings && (
                  <span className="text-emerald-400/80">Clean</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
