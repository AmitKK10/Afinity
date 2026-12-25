import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { useSecurity } from '../../context/SecurityContext';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatLastSyncedTime } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface DesktopSidebarProps {
  onQuickUpdateClick: () => void;
  onOpenSecondaryModal?: (key: string) => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  onQuickUpdateClick,
  onOpenSecondaryModal,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isPasscodeConfigured, lockVault } = useSecurity();
  const { lastSyncedAt, isSyncing } = useFinancialData();
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const prevSyncedRef = useRef<number | null>(lastSyncedAt ? new Date(lastSyncedAt).getTime() : null);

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
    if (prevSyncedRef.current !== null && cur !== null && cur !== prevSyncedRef.current) {
      setIsSpinning(true);
      const timer = setTimeout(() => setIsSpinning(false), 800);
      prevSyncedRef.current = cur;
      return () => clearTimeout(timer);
    }
    prevSyncedRef.current = cur;
  }, [lastSyncedAt]);

  const isSyncActive = isSyncing || isSpinning;

  const mainNav = [
    { key: 'home', label: 'Home', path: '/', icon: LayoutDashboard, matchPaths: ['/', '/dashboard', '/home'] },
    { key: 'health', label: 'Financial Health', path: '/health', icon: ShieldCheck, matchPaths: ['/health', '/financial-health', '/insights'] },
    { key: 'accounts', label: 'Accounts & Cash', path: '/accounts', icon: WalletCards, matchPaths: ['/accounts', '/banks', '/cash', '/cash-denominations', '/wallets', '/khatabook', '/dues-receivables'] },
    { key: 'cashflow', label: 'Cashflow', path: '/cashflow', icon: ArrowLeftRight, matchPaths: ['/cashflow', '/cashflow/upcoming', '/cashflow/analytics'] },
    { key: 'investments', label: 'Investments', path: '/investments', icon: TrendingUp, matchPaths: ['/investments', '/portfolio', '/ipo', '/ipo-tracker'] },
    { key: 'credit', label: 'Credit Cards', path: '/credit', icon: CreditCard, matchPaths: ['/credit', '/credit-cards', '/creditcards'] },
    { key: 'analysis', label: 'Analytics', path: '/analysis', icon: PieChart, matchPaths: ['/analysis', '/analytics', '/snapshots'] },
  ];

  const secondaryNav = [
    { key: 'integrity', label: 'Data Integrity', path: '/integrity', icon: ShieldAlert },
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
      className="hidden md:flex flex-col w-64 lg:w-[272px] border-r p-5 h-screen sticky top-0 flex-shrink-0 z-30 select-none"
      style={{
        backgroundColor: 'var(--color-bg-sidebar)',
        borderRightColor: 'var(--color-border-subtle)',
      }}
    >
      {/* Brand */}
      <div className="pb-5 border-b" style={{ borderBottomColor: 'var(--color-border-subtle)' }}>
        <AfinityLogo
          size="md"
          showWordmark
          showTagline
          onClick={() => navigate('/')}
        />
      </div>

      {/* Primary Action */}
      <div className="my-5">
        <button
          type="button"
          id="sidebar-quick-update-btn"
          onClick={onQuickUpdateClick}
          className="af-btn-primary w-full py-2.5 px-4 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer font-heading shadow-sm"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Quick Update</span>
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto space-y-6 pr-1">
        <div>
          <span
            className="text-xs font-medium px-3 block mb-2 font-heading"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Overview
          </span>
          <nav aria-label="Primary navigation" className="space-y-0.5">
            {mainNav.map((item) => {
              const Icon = item.icon;
              const isActive = item.matchPaths.includes(location.pathname);
              return (
                <button
                  key={item.key}
                  type="button"
                  id={`sidebar-nav-${item.key}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => navigate(item.path)}
                  className={cn(
                    'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer text-left font-heading whitespace-nowrap',
                    isActive ? 'font-semibold border' : 'font-medium hover:bg-[var(--color-bg-hover)]'
                  )}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--color-accent-primary-soft)',
                          color: 'var(--color-accent-primary-hover)',
                          borderColor: 'var(--color-info-border)',
                        }
                      : { color: 'var(--color-text-secondary)' }
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <span
            className="text-xs font-medium px-3 block mb-2 font-heading"
            style={{ color: 'var(--color-text-muted)' }}
          >
            Tools & Ledgers
          </span>
          <div className="space-y-0.5">
            {secondaryNav.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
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
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-normal hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer text-left whitespace-nowrap"
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  <Icon className="w-4 h-4 shrink-0 opacity-70" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Vault Footer */}
      <div
        className="pt-4 border-t mt-auto flex items-center gap-2"
        style={{ borderTopColor: 'var(--color-border-subtle)' }}
      >
        <button
          type="button"
          onClick={() => onOpenSecondaryModal?.('settings')}
          className="af-card-subtle flex-1 flex items-center gap-3 p-2.5 hover:bg-[var(--color-bg-hover)] transition-colors text-left cursor-pointer min-w-0"
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center text-white font-semibold text-xs shrink-0"
            style={{ background: 'var(--gradient-cta)' }}
          >
            AF
          </div>
          <div className="min-w-0 flex-1">
            <p
              className="text-xs font-semibold truncate font-heading"
              style={{ color: 'var(--color-text-primary)' }}
            >
              Personal Vault
            </p>
            <div
              className="flex items-center gap-1.5 text-[11px] font-medium truncate"
              style={{ color: 'var(--color-positive)' }}
            >
              {isSyncActive && <RefreshCw className="w-3 h-3 animate-spin shrink-0" />}
              <span className="truncate tabular-nums">
                {isSyncActive ? 'Syncing' : `Synced ${formatLastSyncedTime(lastSyncedAt)}`}
              </span>
            </div>
          </div>
        </button>

        {isPasscodeConfigured && (
          <button
            type="button"
            onClick={lockVault}
            title="Lock Financial Vault Now"
            aria-label="Lock Financial Vault Now"
            className="af-btn-secondary min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl cursor-pointer shrink-0 hover:text-rose-400"
          >
            <Lock className="w-4 h-4" />
          </button>
        )}
      </div>
    </aside>
  );
};
