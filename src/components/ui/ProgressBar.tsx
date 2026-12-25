import React from 'react';
import { cn } from '../../utils/cn';

interface ProgressBarProps {
  value: number; // Current value or percentage
  max?: number;
  label?: string;
  sublabel?: string;
  variant?: 'emerald' | 'blue' | 'gold' | 'coral' | 'dynamic';
  showPercentage?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  id?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  max = 100,
  label,
  sublabel,
  variant = 'dynamic',
  showPercentage = false,
  size = 'md',
  className,
  id,
}) => {
  const safeVal = typeof value === 'number' && !isNaN(value) ? value : 0;
  const safeMax = typeof max === 'number' && !isNaN(max) && max > 0 ? max : 100;
  const percentage = Math.min(100, Math.max(0, (safeVal / safeMax) * 100));

  const getDynamicColor = (pct: number) => {
    if (pct >= 75) return 'from-rose-500 to-red-600';
    if (pct >= 40) return 'from-amber-500 to-amber-600';
    return 'from-emerald-500 to-teal-500';
  };

  const getTrackColor = () => {
    switch (variant) {
      case 'emerald': return 'from-emerald-500 to-teal-400';
      case 'blue': return 'from-cyan-500 to-blue-600';
      case 'gold': return 'from-amber-400 to-yellow-500';
      case 'coral': return 'from-rose-500 to-red-500';
      case 'dynamic': return getDynamicColor(percentage);
    }
  };

  const sizeClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  };

  return (
    <div id={id} className={cn('w-full flex flex-col gap-1.5', className)}>
      {(label || sublabel || showPercentage) && (
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[var(--color-text-secondary)]">{label}</span>
          <div className="flex items-center gap-2">
            {sublabel && <span className="text-[var(--color-text-muted)]">{sublabel}</span>}
            {showPercentage && (
              <span className="text-[var(--color-text-primary)] font-semibold tabular-nums">
                {percentage.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      )}
      <div className={cn('w-full bg-[var(--color-bg-pill)] rounded-full overflow-hidden', sizeClasses[size])}>
        <div
          className={cn('h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-out', getTrackColor())}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
