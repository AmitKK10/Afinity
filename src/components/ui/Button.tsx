import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'icon' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'af-btn-primary border border-transparent font-semibold',
  secondary: 'af-btn-secondary font-semibold',
  ghost: 'af-btn-ghost border border-transparent font-medium',
  icon: 'af-btn-secondary inline-flex items-center justify-center p-0 shrink-0',
  destructive: 'af-btn-destructive font-semibold',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[38px] sm:min-h-[36px] px-3 text-xs gap-1.5',
  md: 'min-h-[44px] px-4 text-sm gap-2',
  lg: 'min-h-[48px] px-5 text-sm sm:text-base gap-2.5',
};

const iconSizeClasses: Record<ButtonSize, string> = {
  sm: 'w-9 h-9 min-w-[36px] min-h-[36px]',
  md: 'w-11 h-11 min-w-[44px] min-h-[44px]',
  lg: 'w-12 h-12 min-w-[48px] min-h-[48px]',
};

/**
 * Shared Theme-Aware Button System (V2)
 * Minimum 44px mobile touch targets for default/large buttons, accessible focus rings,
 * crisp press scaling, and explicit loading state preventing double-submission.
 */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      loading = false,
      fullWidth = false,
      leftIcon,
      rightIcon,
      disabled,
      className,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;
    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        data-ui-v2=""
        aria-busy={loading || undefined}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer font-heading transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100',
          variantClasses[variant],
          variant === 'icon' ? iconSizeClasses[size] : sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          leftIcon && <span className="shrink-0 flex items-center">{leftIcon}</span>
        )}
        {variant === 'icon' ? children : children && <span className="truncate">{children}</span>}
        {!loading && rightIcon && (
          <span className="shrink-0 flex items-center">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';

export interface FloatingActionButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  label?: string;
}

/** Mobile thumb-zone floating action button (minimum 56x56 touch target). */
export const FloatingActionButton: React.FC<FloatingActionButtonProps> = ({
  icon,
  label,
  className,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    data-ui-v2=""
    aria-label={label || 'Quick action'}
    className={cn(
      'af-btn-primary inline-flex items-center justify-center gap-2 rounded-full shadow-[var(--card-shadow-elevated)] font-heading font-semibold text-sm cursor-pointer active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50 disabled:cursor-not-allowed',
      label ? 'h-14 px-5' : 'w-14 h-14',
      className
    )}
    {...props}
  >
    <span className="shrink-0 flex items-center">{icon}</span>
    {label && <span className="whitespace-nowrap">{label}</span>}
  </button>
);
