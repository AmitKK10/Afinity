import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  WalletCards,
  TrendingUp,
  CreditCard,
  PieChart,
  Plus,
  Banknote,
  Smartphone,
  BookOpen,
  Settings,
  Database,
  History,
  ShieldCheck,
  ShieldAlert,
  Lock,
  RefreshCw,
  UploadCloud,
  FileText,
  Calendar,
  Tags,
  ArrowLeftRight,
  LineChart,
  Eye,
  EyeOff,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { useSecurity } from '../../context/SecurityContext';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  getSystemThemePreference,
  useSystemThemeSync,
} from '../../hooks/useSystemThemeSync';
import { extractPortableAppearance } from '../../services/themeEngine';
import { useMotionConfig } from '../ui/Effects';
import { SIDEBAR_GROUPS, isRouteActive } from '../../utils/navigationConfig';
import { preloadRouteByPath } from '../../utils/routePreload';
import { formatLastSyncedTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DesktopSidebarProps {
  onQuickUpdateClick: () => void;
  onOpenSecondaryModal?: (key: string) => void;
}

const SIDEBAR_ICON_MAP: Record<string, React.FC<{ className?: string }>> = {
  LayoutDashboard,
  WalletCards,
  TrendingUp,
  CreditCard,
  PieChart,
  ArrowLeftRight,
  ShieldCheck,
  ShieldAlert,
};

const SIDEBAR_COLLAPSED_STORAGE_KEY = 'afinity_sidebar_collapsed';

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  onQuickUpdateClick,
  onOpenSecondaryModal,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isPasscodeConfigured, lockVault } = useSecurity();
  const { lastSyncedAt, isSyncing, isOffline, updateUserSettings } = useFinancialData();
  const { appearance, updateAppearance } = useSystemThemeSync();
  const { canAnimate } = useMotionConfig();
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const prevSyncedRef = useRef<number | null>(
    lastSyncedAt ? new Date(lastSyncedAt).getTime() : null
  );

  useEffect(() => {
    if (isSyncing) {
      setIsSpinning(true);
    } else {
      const timer = setTimeout(() => setIsSpinning(false), 650);
      return () => clearTimeout(timer);
    }
  }, [isSyncing]);

  useEffect(() => {
    const cur = lastSyncedAt ? new Date(lastSyncedAt).getTime() : null;
    if (
      prevSyncedRef.current !== null &&
      cur !== null &&
      cur !== prevSyncedRef.current
    ) {
      setIsSpinning(true);
      const timer = setTimeout(() => setIsSpinning(false), 800);
      prevSyncedRef.current = cur;
      return () => clearTimeout(timer);
    }
    prevSyncedRef.current = cur;
  }, [lastSyncedAt]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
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
      // Visual masking remains active locally
    });
  };

  const isSyncActive = isSyncing || isSpinning;

  const secondaryNav = [
    { key: 'sips', label: 'SIPs & Safety', path: '/investments?tab=sips', icon: Calendar },
    { key: 'pdf_export', label: 'PDF Statements', icon: FileText },
    { key: 'cash', label: 'Cash Denominations', icon: Banknote },
    { key: 'khatabook', label: 'Dues & Receivables', icon: BookOpen },
    { key: 'ipo', label: 'IPO Tracker', icon: LineChart },
    { key: 'widgets', label: 'Android Widgets', path: '/widgets', icon: Smartphone },
    { key: 'categories', label: 'Categories', icon: Tags },
    { key: 'snapshots', label: 'Snapshots', icon: History },
    { key: 'import_data', label: 'Import Data', icon: UploadCloud },
    { key: 'backup', label: 'Backup & Restore', icon: Database },
    { key: 'settings', label: 'Settings & Security', icon: Settings },
  ];

  return (
    <aside
      id="afinity-desktop-sidebar"
      data-ui-v2=""
      className={cn(
        'af-sidebar-surface hidden md:flex flex-col h-screen sticky top-0 flex-shrink-0 z-30 select-none',
        collapsed ? 'w-[78px] px-3 py-4' : 'w-64 lg:w-[272px] p-4'
      )}
    >
      {/* Brand + Collapse Toggle */}
      <div
        className={cn(
          'pb-4 border-b flex items-center',
          collapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
        )}
        style={{ borderBottomColor: 'var(--color-border-subtle)' }}
      >
        <AfinityLogo
          size="md"
          showWordmark={!collapsed}
          showTagline={!collapsed}
          onClick={() => navigate('/')}
        />
        <button
          type="button"
          id="sidebar-collapse-toggle"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="af-shell-icon-btn !min-w-[34px] !min-h-[34px] !rounded-lg cursor-pointer shrink-0"
        >
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Primary Action */}
      <div className="my-4">
        <button
          type="button"
          id="sidebar-quick-update-btn"
          onClick={onQuickUpdateClick}
          aria-label="Quick Update Financials"
          title="Quick Update"
          className={cn(
            'af-btn-primary w-full font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer font-heading shadow-sm',
            collapsed ? 'min-h-[44px] px-0 rounded-xl' : 'py-2.5 px-4'
          )}
        >
          <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
          {!collapsed && <span>Quick Update</span>}
        </button>
      </div>

      {/* Grouped Navigation */}
      <div className="flex-1 overflow-y-auto space-y-5 pr-0.5 no-scrollbar">
        {SIDEBAR_GROUPS.map((group) => (
          <div key={group.id}>
            {!collapsed && (
              <span className="af-editorial-eyebrow px-3 block mb-1.5">
                {group.title}
              </span>
            )}
            <nav aria-label={group.title} className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = SIDEBAR_ICON_MAP[item.iconName] ?? LayoutDashboard;
                const isActive = isRouteActive(location.pathname, item.matchPaths);
                return (
                  <button
                    key={item.key}
                    type="button"
                    id={`sidebar-nav-${item.key}`}
                    aria-current={isActive ? 'page' : undefined}
                    aria-label={item.label}
                    title={collapsed ? item.label : undefined}
                    onPointerEnter={() => preloadRouteByPath(item.path)}
                    onFocus={() => preloadRouteByPath(item.path)}
                    onClick={() => navigate(item.path)}
                    className={cn(
                      'relative w-full flex items-center rounded-xl text-[13.5px] transition-colors cursor-pointer whitespace-nowrap',
                      collapsed
                        ? 'justify-center min-h-[42px] px-0'
                        : 'gap-3 px-3 py-2.5 text-left',
                      isActive ? 'font-semibold' : 'font-medium hover:bg-[var(--color-bg-hover)]'
                    )}
                    style={{
                      color: isActive
                        ? 'var(--color-accent-primary-hover)'
                        : 'var(--color-text-secondary)',
                    }}
                  >
                    {isActive &&
                      (canAnimate ? (
                        <motion.span
                          layoutId="af-sidebar-active"
                          aria-hidden="true"
                          transition={{ type: 'spring', stiffness: 460, damping: 36, mass: 0.7 }}
                          className="af-nav-active-pill absolute inset-0 rounded-xl -z-0"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="af-nav-active-pill absolute inset-0 rounded-xl -z-0"
                        />
                      ))}

                    <Icon className="relative z-10 w-[18px] h-[18px] shrink-0" />
                    {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                  </button>
                );
              })}
            </nav>
          </div>
        ))}

        {/* Tools & Ledgers */}
        <div>
          {!collapsed && (
            <span className="af-editorial-eyebrow px-3 block mb-1.5">
              Tools &amp; Ledgers
            </span>
          )}
          <div className="space-y-0.5">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => {
                    if (item.key === 'sips') {
                      navigate('/investments?tab=sips');
                    } else if (item.key === 'cash') {
                      navigate('/cash-denominations');
                    } else if (item.key === 'khatabook') {
                      navigate('/dues-receivables');
                    } else if (item.key === 'ipo') {
                      navigate('/ipo-tracker');
                    } else if (item.key === 'snapshots') {
                      navigate('/analysis');
                    } else {
                      onOpenSecondaryModal?.(item.key);
                    }
                  }}
                  className={cn(
                    'w-full flex items-center rounded-xl text-[13px] font-medium hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer whitespace-nowrap',
                    collapsed
                      ? 'justify-center min-h-[38px] px-0'
                      : 'gap-3 px-3 py-2 text-left'
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-75" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Privacy Mode & Vault Footer */}
      <div
        className="pt-3.5 mt-3 border-t space-y-2"
        style={{ borderTopColor: 'var(--color-border-subtle)' }}
      >
        <button
          type="button"
          id="sidebar-privacy-toggle"
          onClick={handleTogglePrivacy}
          aria-pressed={appearance.privacyMode}
          title={appearance.privacyMode ? 'Disable Privacy Mode' : 'Enable Privacy Mode'}
          className={cn(
            'w-full flex items-center rounded-xl border text-xs font-semibold transition-colors cursor-pointer',
            collapsed
              ? 'justify-center min-h-[40px] px-0'
              : 'justify-between px-3 py-2'
          )}
          style={
            appearance.privacyMode
              ? {
                  backgroundColor: 'var(--color-accent-primary-soft)',
                  borderColor: 'var(--color-border-highlight)',
                  color: 'var(--color-accent-primary)',
                }
              : {
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                  color: 'var(--color-text-secondary)',
                }
          }
        >
          <span className="flex items-center gap-2 min-w-0">
            {appearance.privacyMode ? (
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Eye className="w-3.5 h-3.5 shrink-0" />
            )}
            {!collapsed && <span className="truncate">Privacy Mode</span>}
          </span>
          {!collapsed && (
            <span className="text-[10px] font-bold uppercase tracking-wide shrink-0">
              {appearance.privacyMode ? 'On' : 'Off'}
            </span>
          )}
        </button>

        <div className={cn('flex items-center gap-1.5', collapsed && 'flex-col')}>
          <button
            type="button"
            onClick={() => onOpenSecondaryModal?.('settings')}
            title="Personal Vault Preferences"
            className={cn(
              'af-card-subtle flex items-center gap-2.5 p-2 hover:bg-[var(--color-bg-hover)] transition-colors text-left cursor-pointer min-w-0',
              collapsed ? 'w-full justify-center' : 'flex-1'
            )}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 font-heading"
              style={{
                background: 'var(--gradient-cta)',
                color: 'var(--color-accent-contrast)',
              }}
            >
              AF
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p
                  className="text-xs font-semibold truncate font-heading"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Personal Vault
                </p>
                <div
                  className="flex items-center gap-1 text-[10px] font-semibold truncate"
                  style={{
                    color: isSyncActive
                      ? 'var(--color-info)'
                      : isOffline
                      ? 'var(--color-warning)'
                      : 'var(--color-positive)',
                  }}
                >
                  {isSyncActive && <RefreshCw className="w-2.5 h-2.5 animate-spin shrink-0" />}
                  <span className="truncate tabular-nums">
                    {isSyncActive
                      ? 'Syncing'
                      : isOffline
                      ? 'Offline Vault'
                      : `Synced ${formatLastSyncedTime(lastSyncedAt)}`}
                  </span>
                </div>
              </div>
            )}
          </button>

          {isPasscodeConfigured && (
            <button
              type="button"
              id="sidebar-lock-btn"
              onClick={lockVault}
              title="Lock Financial Vault Now"
              aria-label="Lock Financial Vault Now"
              className={cn(
                'af-shell-icon-btn cursor-pointer shrink-0 hover:!text-[var(--color-negative)] hover:!border-[var(--color-negative-border)]',
                collapsed && 'w-full'
              )}
            >
              <Lock className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
