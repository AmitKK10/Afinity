import React, { useState, useEffect, useRef } from 'react';
import {
  Menu,
  Plus,
  RefreshCw,
  Lock,
  CheckCircle2,
  CloudOff,
  Eye,
  EyeOff,
  Settings,
} from 'lucide-react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { GlobalSearchBar } from './GlobalSearchBar';
import { useSecurity } from '../../context/SecurityContext';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  getSystemThemePreference,
  useSystemThemeSync,
} from '../../hooks/useSystemThemeSync';
import { extractPortableAppearance } from '../../services/themeEngine';
import { formatLastSyncedTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface TopHeaderProps {
  onOpenMenu: () => void;
  onQuickUpdateClick: () => void;
  onOpenSettings?: () => void;
  title?: string;
  subtitle?: string;
  className?: string;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onOpenMenu,
  onQuickUpdateClick,
  onOpenSettings,
  title,
  subtitle,
  className,
}) => {
  const { isPasscodeConfigured, lockVault } = useSecurity();
  const { lastSyncedAt, isSyncing, refreshAllData, isOffline, updateUserSettings } =
    useFinancialData();
  const { appearance, updateAppearance } = useSystemThemeSync();
  const [, setTick] = useState<number>(0);
  const [justRefreshed, setJustRefreshed] = useState<boolean>(false);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const prevLastSyncedRef = useRef<number | null>(
    lastSyncedAt ? new Date(lastSyncedAt).getTime() : null
  );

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
    if (
      prevLastSyncedRef.current !== null &&
      currentTime !== null &&
      currentTime !== prevLastSyncedRef.current
    ) {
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

  const handleTogglePrivacy = () => {
    const next = updateAppearance({ privacyMode: !appearance.privacyMode });
    const portable = extractPortableAppearance(next);
    const sysPref = getSystemThemePreference();
    const legacyTheme =
      next.themeId === 'high_contrast_light'
        ? 'light_contrast'
        : next.themeId === 'pearl_light'
        ? 'light'
        : next.themeId === 'system'
        ? sysPref
        : next.themeId;

    void updateUserSettings({
      theme: legacyTheme,
      numberingSystem: next.numberingSystem,
      appearance: portable,
    }).catch(() => {
      // Visual preference stays applied locally even if storage write is busy.
    });
  };

  const syncedText = formatLastSyncedTime(lastSyncedAt);
  const isSyncActive = isSyncing || isSpinning;

  const syncButtonStyle: React.CSSProperties | undefined = isSyncActive
    ? {
        backgroundColor: 'var(--color-info-soft)',
        borderColor: 'var(--color-info-border)',
        color: 'var(--color-info)',
      }
    : justRefreshed
    ? {
        backgroundColor: 'var(--color-positive-soft)',
        borderColor: 'var(--color-positive-border)',
        color: 'var(--color-positive)',
      }
    : isOffline
    ? {
        backgroundColor: 'var(--color-warning-soft)',
        borderColor: 'var(--color-warning-border)',
        color: 'var(--color-warning)',
      }
    : undefined;

  return (
    <header
      id="afinity-top-header"
      data-ui-v2=""
      className={cn(
        'af-header-surface sticky top-0 z-30 w-full px-2.5 sm:px-6 py-2 sm:py-2.5 pt-safe',
        className
      )}
    >
      <div className="flex items-center justify-between gap-1.5 sm:gap-3.5 max-w-6xl mx-auto min-w-0">
        {/* Left: Mobile Brand Logo & Desktop Contextual Page Title */}
        <div className="flex items-center gap-2.5 flex-shrink-0 min-w-0">
          <div className="md:hidden">
            <div className="min-[360px]:hidden">
              <AfinityLogo size="sm" showWordmark={false} />
            </div>
            <div className="hidden min-[360px]:block">
              <AfinityLogo size="sm" showWordmark={true} />
            </div>
          </div>

          {title && (
            <div className="hidden md:flex items-center gap-2 min-w-0">
              <div className="min-w-0">
                <h1
                  className="text-sm lg:text-base font-bold font-heading tracking-tight truncate leading-tight"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  {title}
                </h1>
                {subtitle && (
                  <p
                    className="hidden lg:block text-[11px] truncate leading-tight mt-0.5"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Center: Global Search */}
        <div className="flex-1 flex justify-end md:justify-center max-w-[200px] sm:max-w-xs md:max-w-sm lg:max-w-md mx-0.5 sm:mx-2 min-w-0">
          <GlobalSearchBar />
        </div>

        {/* Right: Privacy, Sync, Lock, Settings, Quick Update, Menu */}
        <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
          <button
            type="button"
            id="top-header-privacy-btn"
            onClick={handleTogglePrivacy}
            aria-pressed={appearance.privacyMode}
            title={
              appearance.privacyMode
                ? 'Privacy Mode is ON (balances masked). Click to show amounts.'
                : 'Privacy Mode is OFF. Click to mask financial amounts.'
            }
            aria-label={
              appearance.privacyMode ? 'Disable Privacy Mode' : 'Enable Privacy Mode'
            }
            className="af-shell-icon-btn cursor-pointer shrink-0"
            style={
              appearance.privacyMode
                ? {
                    backgroundColor: 'var(--color-accent-primary-soft)',
                    borderColor: 'var(--color-border-highlight)',
                    color: 'var(--color-accent-primary)',
                  }
                : undefined
            }
          >
            {appearance.privacyMode ? (
              <EyeOff className="w-[17px] h-[17px]" />
            ) : (
              <Eye className="w-[17px] h-[17px]" />
            )}
          </button>

          <button
            type="button"
            id="top-header-last-synced-indicator"
            onClick={handleManualSync}
            disabled={isSyncActive}
            title={`Local Vault Storage: ${
              isOffline ? 'Offline IndexedDB' : 'Synchronized'
            }. Click to refresh.`}
            aria-label={
              isSyncActive
                ? 'Syncing local storage data'
                : `Refresh local storage data. Last synced ${syncedText}`
            }
            className={cn(
              'group inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2 sm:px-2.5 rounded-xl border text-xs font-medium cursor-pointer select-none whitespace-nowrap shrink-0 active:scale-[0.96] transition-all',
              !isSyncActive && !justRefreshed && !isOffline && 'af-shell-icon-btn'
            )}
            style={syncButtonStyle}
          >
            {isSyncActive ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : justRefreshed ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : isOffline ? (
              <CloudOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 opacity-80 group-hover:opacity-100 transition-transform duration-300 group-hover:rotate-90" />
            )}

            <span className="hidden xl:inline tabular-nums text-[11px] font-semibold">
              {isSyncActive
                ? 'Syncing'
                : justRefreshed
                ? 'Synced'
                : isOffline
                ? 'Offline'
                : syncedText}
            </span>
          </button>

          {isPasscodeConfigured && (
            <button
              type="button"
              id="top-header-lock-btn"
              onClick={lockVault}
              title="Lock Vault"
              aria-label="Lock Vault"
              className="af-shell-icon-btn cursor-pointer shrink-0"
            >
              <Lock className="w-4 h-4" />
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              id="top-header-settings-btn"
              onClick={onOpenSettings}
              title="Preferences & Appearance"
              aria-label="Open Preferences and Appearance"
              className="hidden min-[410px]:inline-flex af-shell-icon-btn cursor-pointer shrink-0"
            >
              <Settings className="w-[17px] h-[17px]" />
            </button>
          )}

          <button
            type="button"
            id="top-header-quick-update"
            onClick={onQuickUpdateClick}
            className="hidden lg:inline-flex items-center gap-1.5 px-3.5 min-h-[40px] af-btn-primary text-xs font-semibold cursor-pointer font-heading whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Update</span>
          </button>

          <button
            type="button"
            id="top-header-menu-btn"
            onClick={onOpenMenu}
            aria-label="Open Secondary Menu"
            className="af-shell-icon-btn cursor-pointer shrink-0"
          >
            <Menu className="w-[18px] h-[18px]" />
          </button>
        </div>
      </div>
    </header>
  );
};
