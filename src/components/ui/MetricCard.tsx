import React from 'react';
import { LucideIcon } from 'lucide-react';
import { FinancialCard } from './FinancialCard';
import { MoneyDisplay } from './MoneyDisplay';
import { ChangeIndicator } from './ChangeIndicator';
import { cn } from '../../utils/cn';

interface MetricCardProps {
  title: string;
  amount: number;
  icon?: LucideIcon;
  iconColor?: 'blue' | 'emerald' | 'gold' | 'coral' | 'purple' | 'slate';
  changeAmount?: number;
  changePercentage?: number;
  changeLabel?: string;
  subtext?: string;
  onClick?: () => void;
  compact?: boolean;
  animate?: boolean;
  className?: string;
  id?: string;
}

const ICON_TONE_STYLES: Record<NonNullable<MetricCardProps['iconColor']>, string> = {
  blue: 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]',
  emerald:
    'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]',
  gold:
    'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-border)]',
  coral:
    'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]',
  purple:
    'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]',
  slate:
    'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
};

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  amount,
  icon: Icon,
  iconColor = 'blue',
  changeAmount,
  changePercentage,
  changeLabel,
  subtext,
  onClick,
  compact = false,
  animate = false,
  className,
  id,
}) => {
  return (
    <FinancialCard
      id={id}
      variant={onClick ? 'interactive' : 'surface'}
      onClick={onClick}
      className={cn('flex flex-col justify-between overflow-hidden', className)}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <span
          className="text-xs sm:text-[13px] font-medium font-heading leading-snug"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {title}
        </span>
        {Icon && (
          <div className={cn('p-2 rounded-xl border shrink-0', ICON_TONE_STYLES[iconColor])}>
            <Icon className="w-4 h-4" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <MoneyDisplay amount={amount} size={compact ? 'lg' : 'xl'} animate={animate} />

        {(changeAmount !== undefined || changePercentage !== undefined) && (
          <div className="mt-1">
            <ChangeIndicator
              amount={changeAmount}
              percentage={changePercentage}
              label={changeLabel}
              variant="text"
              size="sm"
            />
          </div>
        )}

        {subtext && (
          <span
            className="text-xs mt-1 font-normal"
            style={{ color: 'var(--color-text-muted)' }}
          >
            {subtext}
          </span>
        )}
      </div>
    </FinancialCard>
  );
};
