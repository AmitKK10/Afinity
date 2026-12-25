import React from 'react';
import { formatRupee, getFinancialSentiment } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { AnimatedNumber } from './Effects';

interface MoneyDisplayProps {
  amount: number | null | undefined;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'hero';
  sentimentColor?: boolean;
  sentiment?: 'positive' | 'negative' | 'neutral' | string;
  colorOverride?: 'emerald' | 'coral' | 'blue' | 'gold' | 'white' | 'slate';
  showSign?: boolean;
  compact?: boolean;
  decimals?: number;
  animate?: boolean;
  className?: string;
  id?: string;
}

export const MoneyDisplay: React.FC<MoneyDisplayProps> = ({
  amount,
  size = 'md',
  sentimentColor = false,
  sentiment: sentimentProp,
  colorOverride,
  showSign = false,
  compact = false,
  decimals = 0,
  animate = false,
  className,
  id,
}) => {
  const numericAmount = typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
  const derivedSentiment = sentimentProp || getFinancialSentiment(numericAmount);

  const sizeClasses: Record<NonNullable<MoneyDisplayProps['size']>, string> = {
    xs: 'text-xs font-semibold',
    sm: 'text-sm font-semibold',
    md: 'text-base font-bold',
    lg: 'text-lg font-bold',
    xl: 'af-type-card-amount',
    '2xl': 'af-type-major',
    hero: 'af-type-hero',
  };

  const getColorVar = (): string => {
    if (colorOverride) {
      switch (colorOverride) {
        case 'emerald':
          return 'var(--color-positive)';
        case 'coral':
          return 'var(--color-negative)';
        case 'blue':
          return 'var(--color-accent-primary-hover)';
        case 'gold':
          return 'var(--color-warning)';
        case 'slate':
          return 'var(--color-text-secondary)';
        case 'white':
          return 'var(--color-text-primary)';
      }
    }
    if (sentimentColor) {
      if (derivedSentiment === 'positive') return 'var(--color-positive)';
      if (derivedSentiment === 'negative') return 'var(--color-negative)';
      return 'var(--color-text-secondary)';
    }
    return 'var(--color-text-primary)';
  };

  return (
    <span
      id={id}
      data-ui-v2=""
      style={{ color: getColorVar() }}
      className={cn(
        'tabular-nums inline-flex items-baseline select-text tracking-tight font-heading',
        sizeClasses[size],
        className
      )}
    >
      {animate && amount !== null && amount !== undefined ? (
        <AnimatedNumber
          value={numericAmount}
          decimals={decimals}
          compact={compact}
          showSign={showSign}
        />
      ) : (
        formatRupee(amount, {
          showSign,
          includeSymbol: true,
          compact,
          decimals,
        })
      )}
    </span>
  );
};
