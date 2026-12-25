import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Skeleton } from './Skeleton';

export const PageSkeleton: React.FC = () => (
  <div
    data-ui-v2=""
    role="status"
    aria-live="polite"
    aria-label="Loading financial vault data"
    className="space-y-5 py-2"
  >
    <span className="sr-only">Loading your local financial vault...</span>

    {/* Hero Summary Skeleton */}
    <div className="af-card p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-20 rounded-lg" />
      </div>
      <Skeleton className="h-10 w-56 max-w-full" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    </div>

    {/* Secondary Cards Grid */}
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="af-card p-5 space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <div className="af-card p-5 space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>

    {/* List Rows Skeleton */}
    <div className="af-card p-4 space-y-3">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-12 w-full" />
    </div>
  </div>
);

interface VaultLoadErrorProps {
  message: string;
  onRetry: () => void;
}

export const VaultLoadError: React.FC<VaultLoadErrorProps> = ({ message, onRetry }) => (
  <div
    data-ui-v2=""
    role="alert"
    className="af-card-elevated flex flex-col items-center justify-center p-8 sm:p-12 text-center border-[var(--color-negative-border)] my-6 max-w-lg mx-auto"
  >
    <div className="w-14 h-14 rounded-2xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] mb-4">
      <AlertTriangle className="w-7 h-7" aria-hidden="true" />
    </div>
    <h2 className="text-lg font-bold text-[var(--color-text-primary)] font-heading">
      Unable to Load Local Vault
    </h2>
    <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] mt-2 mb-6 leading-relaxed">
      {message} Your saved data has not been deleted or reset. Try reloading the local database.
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="af-btn-primary inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold cursor-pointer font-heading"
    >
      <RefreshCw className="w-4 h-4" aria-hidden="true" />
      <span>Retry Loading Vault</span>
    </button>
  </div>
);
