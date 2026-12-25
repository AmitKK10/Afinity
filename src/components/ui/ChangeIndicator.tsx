import React from 'react';
import { ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface ChangeIndicatorProps {
  amount?: number;
  percentage?: number;
  label?: string;
  variant?: 'pill' | 'text' | 'compact';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const ChangeIndicator: React.FC<ChangeIndicatorProps> = ({
  amount,
  percentage,
  label = 'this month',
  variant = 'pill',
  size = 'md',
  className,
}) => {
  const isPositive = (amount ?? 0) > 0 || (percentage ?? 0) > 0;
  const isNegative = (amount ?? 0) < 0 || (percentage ?? 0) < 0;

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5 gap-1',
    md: 'text-xs sm:text-sm px-2.5 py-1 gap-1.5',
    lg: 'text-sm sm:text-base px-3 py-1.5 gap-2',
  };

  const getColors = () => {
    if (isPositive) {
      return variant === 'pill'
        ? 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border border-[var(--color-positive-border)]'
        : 'text-[var(--color-positive)]';
    }
    if (isNegative) {
      return variant === 'pill'
        ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border border-[var(--color-negative-border)]'
        : 'text-[var(--color-negative)]';
    }
    return variant === 'pill'
      ? 'bg-[var(--color-bg-pill)] text-[var(--color-text-secondary)] border border-[var(--color-border-subtle)]'
      : 'text-[var(--color-text-muted)]';
  };

  return (
    <div
      data-ui-v2=""
      className={cn(
        'inline-flex items-center rounded-md font-medium tabular-nums transition-colors',
        variant === 'pill' ? sizeClasses[size] : 'gap-1 text-xs',
        getColors(),
        className
      )}
    >
      {isPositive && <ArrowUpRight className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" aria-hidden="true" />}
      {isNegative && <ArrowDownRight className="w-3.5 h-3.5 shrink-0 stroke-[2.25]" aria-hidden="true" />}
      {!isPositive && !isNegative && <Minus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}

      <span className="font-semibold whitespace-nowrap">
        {amount !== undefined && <span>{formatRupee(amount, { showSign: true })}</span>}
        {amount !== undefined && percentage !== undefined && (
          <span className="mx-1 opacity-70">·</span>
        )}
        {percentage !== undefined && <span>{formatPercentage(percentage, true)}</span>}
      </span>

      {label && variant !== 'compact' && (
        <span className="text-[var(--color-text-muted)] font-normal whitespace-nowrap text-[11px] ml-0.5">
          {label}
        </span>
      )}
    </div>
  );
};
