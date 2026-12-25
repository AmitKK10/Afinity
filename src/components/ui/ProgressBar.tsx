import React from 'react';
import { motion } from 'motion/react';
import { cn } from '../../utils/cn';
import { useMotionConfig } from './Effects';

interface ProgressBarProps {
  value: number;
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
  const { canAnimate } = useMotionConfig();
  const safeVal = typeof value === 'number' && !Number.isNaN(value) ? value : 0;
  const safeMax = typeof max === 'number' && !Number.isNaN(max) && max > 0 ? max : 100;
  const percentage = Math.min(100, Math.max(0, (safeVal / safeMax) * 100));

  const getDynamicBackground = (pct: number): string => {
    if (pct >= 80) {
      return 'linear-gradient(90deg, var(--color-negative), color-mix(in srgb, var(--color-negative) 75%, var(--color-warning)))';
    }
    if (pct >= 45) {
      return 'linear-gradient(90deg, var(--color-warning), color-mix(in srgb, var(--color-warning) 80%, #fde68a))';
    }
    return 'linear-gradient(90deg, var(--color-positive), color-mix(in srgb, var(--color-positive) 72%, var(--color-accent-primary-hover)))';
  };

  const getTrackBackground = (): string => {
    switch (variant) {
      case 'emerald':
        return 'linear-gradient(90deg, var(--color-positive), color-mix(in srgb, var(--color-positive) 72%, #99f6e4))';
      case 'blue':
        return 'var(--gradient-accent)';
      case 'gold':
        return 'linear-gradient(90deg, var(--color-warning), color-mix(in srgb, var(--color-warning) 78%, #fef08a))';
      case 'coral':
        return 'linear-gradient(90deg, var(--color-negative), color-mix(in srgb, var(--color-negative) 75%, #fda4af))';
      case 'dynamic':
        return getDynamicBackground(percentage);
    }
  };

  const sizeClasses = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-2.5',
  };

  return (
    <div id={id} data-ui-v2="" className={cn('w-full flex flex-col gap-1.5', className)}>
      {(label || sublabel || showPercentage) && (
        <div className="flex items-center justify-between gap-2 text-xs font-medium">
          <span className="text-[var(--color-text-secondary)] truncate">{label}</span>
          <div className="flex items-center gap-2 shrink-0">
            {sublabel && <span className="text-[var(--color-text-muted)]">{sublabel}</span>}
            {showPercentage && (
              <span className="text-[var(--color-text-primary)] font-semibold tabular-nums">
                {percentage.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuenow={Math.round(percentage)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn(
          'w-full bg-[var(--color-bg-pill)] border border-[var(--color-border-subtle)] rounded-full overflow-hidden',
          sizeClasses[size]
        )}
      >
        {canAnimate ? (
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: percentage / 100 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="h-full w-full origin-left rounded-full"
            style={{ background: getTrackBackground() }}
          />
        ) : (
          <div
            className="h-full rounded-full"
            style={{ width: `${percentage}%`, background: getTrackBackground() }}
          />
        )}
      </div>
    </div>
  );
};
