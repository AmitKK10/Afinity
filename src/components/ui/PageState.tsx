import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Skeleton } from './Skeleton';

export const PageSkeleton: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    aria-label="Loading financial vault data"
    className="space-y-5 py-2"
  >
    <span className="sr-only">Loading your local financial vault...</span>
    {/* Hero Summary Skeleton */}
    <div className="rounded-3xl bg-[#0e1629]/70 border border-slate-800/80 p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-7 w-20 rounded-full" />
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
      <div className="rounded-2xl bg-[#0e1629]/60 border border-slate-800/70 p-5 space-y-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <div className="rounded-2xl bg-[#0e1629]/60 border border-slate-800/70 p-5 space-y-3">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-3 w-1/2" />
      </div>
    </div>

    {/* List Rows Skeleton */}
    <div className="rounded-2xl bg-[#0e1629]/60 border border-slate-800/70 p-4 space-y-3">
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
      <Skeleton className="h-11 w-full" />
    </div>
  </div>
);

interface VaultLoadErrorProps {
  message: string;
  onRetry: () => void;
}

export const VaultLoadError: React.FC<VaultLoadErrorProps> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col items-center justify-center p-8 sm:p-12 text-center rounded-3xl bg-[#0e1629]/80 border border-rose-500/35 my-6 max-w-lg mx-auto"
  >
    <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mb-4">
      <AlertTriangle className="w-7 h-7" />
    </div>
    <h2 className="text-lg font-bold text-white font-heading">
      Unable to Load Local Vault
    </h2>
    <p className="text-xs sm:text-sm text-slate-300 mt-2 mb-6 leading-relaxed">
      {message} Your saved data has not been deleted or reset. Try reloading the local database.
    </p>
    <button
      type="button"
      onClick={onRetry}
      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-cyan-900/30 transition-all active:scale-95 cursor-pointer font-heading"
    >
      <RefreshCw className="w-4 h-4" />
      <span>Retry Loading Vault</span>
    </button>
  </div>
);
