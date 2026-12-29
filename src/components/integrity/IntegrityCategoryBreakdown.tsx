import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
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
    <section id="integrity-category-breakdown" className={cn('space-y-3', className)}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <h2 className="text-base sm:text-lg font-semibold text-[var(--color-text-primary)] font-heading">
          Integrity Domains
        </h2>
        <span className="text-xs text-[var(--color-text-muted)]">
          Select any domain to inspect underlying check results
        </span>
      </div>

      <div className="grid grid-cols-1 min-[390px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => onSelectCategory('ALL')}
          className={cn(
            'p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2',
            selectedCategory === 'ALL'
              ? 'bg-[var(--color-bg-subtle)] border-[var(--color-info)]'
              : 'af-card border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
              All Domains
            </span>
            <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">
              {catList.reduce((sum, c) => sum + c.total, 0)}
            </span>
          </div>
          <div className="text-[11px] font-medium text-[var(--color-info)]">Complete audit scope</div>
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
                'p-3.5 rounded-xl border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2',
                isSelected
                  ? 'bg-[var(--color-bg-subtle)] border-[var(--color-info)]'
                  : 'af-card border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)] truncate">
                  {cat.label}
                </span>
                <span className="text-[11px] tabular-nums text-[var(--color-text-muted)] shrink-0">
                  {cat.total}
                </span>
              </div>

              <div className="flex items-center gap-2.5 text-[11px] tabular-nums font-medium">
                {cat.passed > 0 && (
                  <span className="text-[var(--color-positive)] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" />
                    {cat.passed}
                  </span>
                )}
                {cat.warnings > 0 && (
                  <span className="text-[var(--color-warning)] inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {cat.warnings}
                  </span>
                )}
                {cat.errors > 0 && (
                  <span className="text-[var(--color-negative)] inline-flex items-center gap-1">
                    <XCircle className="w-3 h-3" />
                    {cat.errors}
                  </span>
                )}
                {!hasErrors && !hasWarnings && (
                  <span className="text-[var(--color-positive)]">Clean</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
