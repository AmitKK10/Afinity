import React from 'react';
import { cn } from '../../utils/cn';

interface SkeletonProps {
  className?: string;
  variant?: 'rectangular' | 'circular' | 'card' | 'text';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = 'rectangular',
}) => {
  const variantStyles: Record<NonNullable<SkeletonProps['variant']>, string> = {
    rectangular: 'rounded-xl',
    circular: 'rounded-full',
    text: 'rounded-md h-3.5',
    card: 'rounded-[var(--card-radius)] p-5 border border-[var(--color-border-subtle)]',
  };

  return (
    <div
      data-ui-v2=""
      aria-hidden="true"
      className={cn('af-skeleton', variantStyles[variant], className)}
    />
  );
};
