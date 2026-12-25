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
  className?: string;
  id?: string;
}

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
  className,
  id,
}) => {
  const iconColorClasses = {
    blue: 'bg-sky-500/12 text-sky-400 border-sky-500/25',
    emerald: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
    gold: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
    coral: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
    purple: 'bg-violet-500/12 text-violet-400 border-violet-500/25',
    slate: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
  };

  return (
    <FinancialCard
      id={id}
      hoverEffect={!!onClick}
      onClick={onClick}
      className={cn('flex flex-col justify-between overflow-hidden', className)}
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <span
          className="text-xs sm:text-[13px] font-medium font-heading"
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {title}
        </span>
        {Icon && (
          <div className={cn('p-2 rounded-xl border flex-shrink-0', iconColorClasses[iconColor])}>
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <MoneyDisplay amount={amount} size={compact ? 'lg' : 'xl'} />

        {(changeAmount !== undefined || changePercentage !== undefined) && (
          <div className="mt-1">
            <ChangeIndicator
              amount={changeAmount}
              percentage={changePercentage}
              label={changeLabel}
              size="sm"
            />
          </div>
        )}

        {subtext && (
          <span className="text-xs mt-1 font-normal" style={{ color: 'var(--color-text-muted)' }}>
            {subtext}
          </span>
        )}
      </div>
    </FinancialCard>
  );
};
