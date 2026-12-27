import React from 'react';
import { cn } from '../../utils/cn';

interface AfinityLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  showTagline?: boolean;
  className?: string;
  onClick?: () => void;
}

const AfinityMonogram: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Hairline architectural diamond crest */}
    <path
      d="M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z"
      stroke="var(--color-border-strong)"
      strokeWidth="1.25"
    />
    {/* Refined editorial A-arch glyph */}
    <path
      d="M11.75 24.5L18 10.25L24.25 24.5"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
    {/* Burnished bronze apex crossbar */}
    <path
      d="M13.9 20.4H22.1"
      stroke="var(--color-accent-primary-hover)"
      strokeWidth="1.9"
      strokeLinecap="square"
    />
    <circle
      cx="18"
      cy="6.75"
      r="1.35"
      fill="var(--color-accent-primary-hover)"
    />
  </svg>
);

export const AfinityLogo: React.FC<AfinityLogoProps> = ({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  className,
  onClick,
}) => {
  if (size === 'xl') {
    return (
      <div
        id="afinity-brand-logo-xl"
        data-ui-v2=""
        onClick={onClick}
        className={cn(
          'flex flex-col items-center justify-center gap-4 select-none isolate',
          onClick && 'cursor-pointer',
          className
        )}
      >
        <div
          className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border flex items-center justify-center"
          style={{
            backgroundColor: 'var(--color-bg-elevated)',
            borderColor: 'var(--color-border-default)',
            color: 'var(--color-text-primary)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          <AfinityMonogram className="w-16 h-16 sm:w-20 sm:h-20" />
        </div>
        <div className="text-center space-y-1.5">
          <span
            className="block text-4xl sm:text-5xl font-medium tracking-[-0.02em] font-heading leading-none"
            style={{ color: 'var(--color-text-primary)' }}
          >
            Afinity
          </span>
          <span className="block af-editorial-eyebrow">
            Track · Analyze · Grow
          </span>
        </div>
      </div>
    );
  }

  const badgeSizes = {
    sm: 'w-8 h-8 rounded-lg p-1',
    md: 'w-9 h-9 sm:w-10 sm:h-10 rounded-xl p-1',
    lg: 'w-12 h-12 rounded-2xl p-1.5',
    xl: 'w-24 h-24',
  };

  const titleSizes = {
    sm: 'text-[19px] sm:text-[21px]',
    md: 'text-[22px] sm:text-[24px]',
    lg: 'text-3xl',
    xl: 'text-4xl',
  };

  return (
    <div
      id="afinity-brand-logo"
      data-ui-v2=""
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2.5 select-none isolate',
        onClick && 'cursor-pointer',
        className
      )}
    >
      <div
        className={cn(
          'flex-shrink-0 flex items-center justify-center border shadow-[var(--shadow-sm)]',
          badgeSizes[size]
        )}
        style={{
          backgroundColor: 'var(--color-bg-elevated)',
          borderColor: 'var(--color-border-default)',
          color: 'var(--color-text-primary)',
        }}
      >
        <AfinityMonogram className="w-full h-full" />
      </div>

      {showWordmark && (
        <div className="flex flex-col justify-center min-w-0">
          <span
            className={cn(
              'font-medium tracking-[-0.025em] font-heading leading-none',
              titleSizes[size]
            )}
            style={{ color: 'var(--color-text-primary)' }}
          >
            <span style={{ color: 'var(--color-accent-primary-hover)' }}>A</span>
            <span>finity</span>
          </span>

          {showTagline && (
            <span
              className="text-[9px] font-semibold tracking-[0.2em] uppercase mt-1 whitespace-nowrap"
              style={{ color: 'var(--color-text-muted)' }}
            >
              Private Wealth Ledger
            </span>
          )}
        </div>
      )}
    </div>
  );
};
