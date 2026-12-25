import React, { useState, useEffect, useRef } from 'react';
import { Menu, Plus, RefreshCw, Lock, CheckCircle2, CloudOff } from 'lucide-react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { GlobalSearchBar } from './GlobalSearchBar';
import { useSecurity } from '../../context/SecurityContext';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatLastSyncedTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface TopHeaderProps {
  onOpenMenu: () => void;
  onQuickUpdateClick: () => void;
  title?: string;
  subtitle?: string;
  className?: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onOpenMenu,
  onQuickUpdateClick,
  title,
  subtitle,
  className,
}) => {
  const { isPasscodeConfigured, lockVault } = useSecurity();
  const { lastSyncedAt, isSyncing, refreshAllData, isOffline } = useFinancialData();
  const [, setTick] = useState<number>(0);
  const [justRefreshed, setJustRefreshed] = useState<boolean>(false);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const prevLastSyncedRef = useRef<number | null>(lastSyncedAt ? new Date(lastSyncedAt).getTime() : null);

  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (isSyncing) {
      setIsSpinning(true);
    } else {
      const timer = setTimeout(() => {
        setIsSpinning(false);
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [isSyncing]);

  useEffect(() => {
    const currentTime = lastSyncedAt ? new Date(lastSyncedAt).getTime() : null;
    if (prevLastSyncedRef.current !== null && currentTime !== null && currentTime !== prevLastSyncedRef.current) {
      setIsSpinning(true);
      setJustRefreshed(true);
      const spinTimer = setTimeout(() => setIsSpinning(false), 800);
      const refreshTimer = setTimeout(() => setJustRefreshed(false), 2400);
      prevLastSyncedRef.current = currentTime;
      return () => {
        clearTimeout(spinTimer);
        clearTimeout(refreshTimer);
      };
    }
    prevLastSyncedRef.current = currentTime;
  }, [lastSyncedAt]);

  const handleManualSync = async () => {
    if (isSyncing || isSpinning) return;
    setIsSpinning(true);
    await refreshAllData();
    setJustRefreshed(true);
    setTimeout(() => setJustRefreshed(false), 2400);
  };

  const syncedText = formatLastSyncedTime(lastSyncedAt);
  const isSyncActive = isSyncing || isSpinning;

  return (
    <header
      id="afinity-top-header"
      className={cn(
        'sticky top-0 z-30 w-full backdrop-blur-xl border-b px-3 sm:px-6 py-2.5 sm:py-3 transition-colors pt-safe',
        className
      )}
      style={{
        backgroundColor: 'var(--color-bg-header)',
        borderBottomColor: 'var(--color-border-subtle)',
      }}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4 max-w-6xl mx-auto min-w-0">
        {/* Left: Brand Logo & Optional Contextual Title */}
        <div className="flex items-center gap-3 flex-shrink-0 min-w-0">
          <AfinityLogo size="sm" showWordmark={true} />

          {title && (
            <div
              className="hidden lg:flex items-center gap-2 pl-3 border-l min-w-0"
              style={{ borderColor: 'var(--color-border-default)' }}
            >
              <div className="min-w-0">
                <h1
                  className="text-sm sm:text-base font-semibold font-heading tracking-tight truncate"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs truncate" style={{ color: 'var(--color-text-muted)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Center: Global Search */}
        <div className="flex-1 flex justify-end md:justify-center max-w-xs md:max-w-sm lg:max-w-md mx-1 sm:mx-2 min-w-0">
          <GlobalSearchBar />
        </div>

        {/* Right: Sync Action, Security Lock, Quick Update, Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
          <button
            type="button"
            id="top-header-last-synced-indicator"
            onClick={handleManualSync}
            disabled={isSyncActive}
            title={`Local Vault Storage: ${isOffline ? 'Offline IndexedDB' : 'Synchronized'}. Click to refresh.`}
            aria-label={isSyncActive ? 'Syncing local storage data' : `Refresh local storage data. Last synced ${syncedText}`}
            className={cn(
              'group flex items-center gap-1.5 px-2.5 py-2 min-h-[40px] rounded-xl border text-xs font-medium transition-colors cursor-pointer select-none whitespace-nowrap shrink-0 active:scale-[0.98]',
              isSyncActive
                ? 'bg-sky-500/12 border-sky-500/35 text-sky-400'
                : justRefreshed
                ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400'
                : isOffline
                ? 'bg-amber-500/12 border-amber-500/35 text-amber-400'
                : 'af-btn-secondary'
            )}
          >
            {isSyncActive ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : justRefreshed ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : isOffline ? (
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 opacity-75 group-hover:opacity-100 transition-transform duration-300 group-hover:rotate-90" />
            )}

            <span className="hidden min-[420px]:inline tabular-nums">
              {isSyncActive ? 'Syncing' : justRefreshed ? 'Synced' : isOffline ? 'Offline' : syncedText}
            </span>
          </button>

          {isPasscodeConfigured && (
            <button
              type="button"
              id="top-header-lock-btn"
              onClick={lockVault}
              title="Lock Vault"
              aria-label="Lock Vault"
              className="af-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl cursor-pointer shrink-0"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            id="top-header-quick-update"
            onClick={onQuickUpdateClick}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 min-h-[40px] af-btn-primary text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Update</span>
          </button>

          <button
            type="button"
            id="top-header-menu-btn"
            onClick={onOpenMenu}
            aria-label="Open Secondary Menu"
            className="af-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};
