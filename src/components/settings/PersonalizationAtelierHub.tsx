import React, { Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Compass,
  Database,
  Gauge,
  Info,
  LayoutGrid,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { PasscodeSetupModal } from '../security/PasscodeSetupModal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { AppearanceAtelierPanel } from './AppearanceAtelierPanel';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { cn } from '../../utils/cn';

const NavigationStudioPanel = lazyWithRetry(() =>
  import('./NavigationStudioPanel').then((m) => ({ default: m.NavigationStudioPanel }))
);
const DashboardComposerPanel = lazyWithRetry(() =>
  import('./DashboardComposerPanel').then((m) => ({ default: m.DashboardComposerPanel }))
);
const FinancialPreferencesPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.FinancialPreferencesPanel }))
);
const PrivacySecurityPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.PrivacySecurityPanel }))
);
const DataBackupPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.DataBackupPanel }))
);
const MarketIntegrationsPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.MarketIntegrationsPanel }))
);
const PerformanceAccessibilityPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.PerformanceAccessibilityPanel }))
);
const AppInfoResetsPanel = lazyWithRetry(() =>
  import('./SettingsSectionPanels').then((m) => ({ default: m.AppInfoResetsPanel }))
);

export type AtelierSectionKey =
  | 'appearance'
  | 'navigation'
  | 'dashboard'
  | 'financial'
  | 'security'
  | 'data'
  | 'market'
  | 'performance'
  | 'about';

export interface PersonalizationAtelierHubProps {
  initialSection?: AtelierSectionKey;
  onCloseParent: () => void;
  onOpenBackupModal: () => void;
  onOpenCsvModal?: () => void;
  onOpenImportModal?: () => void;
  onOpenPdfModal?: () => void;
  onOpenCategories?: () => void;
  onOpenOnboarding: () => void;
  onSuccessToast: (msg: string) => void;
}

const ATELIER_SECTIONS: ReadonlyArray<{
  key: AtelierSectionKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    key: 'appearance',
    label: 'Appearance Atelier',
    shortLabel: 'Appearance',
    subtitle: 'Curated presets, 9 themes, accents, typography, surfaces & effect intensity',
    icon: Palette,
  },
  {
    key: 'navigation',
    label: 'Navigation Studio',
    shortLabel: 'Navigation',
    subtitle: 'Mobile dock style, labels, pinned destinations & Quick Update order',
    icon: Compass,
  },
  {
    key: 'dashboard',
    label: 'Dashboard Composer',
    shortLabel: 'Dashboard',
    subtitle: 'Arrange, toggle & apply presets across all 20 Home sections',
    icon: LayoutGrid,
  },
  {
    key: 'financial',
    label: 'Financial Preferences',
    shortLabel: 'Financial',
    subtitle: 'Currency, numbering format, default recording mode & reporting horizon',
    icon: SlidersHorizontal,
  },
  {
    key: 'security',
    label: 'Privacy & Security',
    shortLabel: 'Security',
    subtitle: 'Privacy Mode masking, PBKDF2 passcode lock, biometrics & auto-lock',
    icon: ShieldCheck,
  },
  {
    key: 'data',
    label: 'Data & Backup',
    shortLabel: 'Data',
    subtitle: 'JSON/CSV imports, PDF statements, vault snapshots & portable preferences',
    icon: Database,
  },
  {
    key: 'market',
    label: 'Market Data & Sync',
    shortLabel: 'Market',
    subtitle: 'Refresh cadence, manual sync & price provenance states',
    icon: RefreshCw,
  },
  {
    key: 'performance',
    label: 'Performance & Access',
    shortLabel: 'Access',
    subtitle: 'Effect intensity, reduced-motion compliance, high contrast & offline status',
    icon: Gauge,
  },
  {
    key: 'about',
    label: 'App Info & Resets',
    shortLabel: 'About',
    subtitle: 'Vault version, PWA install, widgets, tour & 5 separated reset safeguards',
    icon: Info,
  },
];

/**
 * Shared progressive-navigation Personalization Atelier hub.
 * Only mounts the SINGLE active section panel at a time for fast navigation and low memory.
 * Defaults to Appearance Atelier so users immediately see the flagship live preview.
 */
export const PersonalizationAtelierHub: React.FC<PersonalizationAtelierHubProps> = ({
  initialSection = 'appearance',
  onCloseParent,
  onOpenBackupModal,
  onOpenCsvModal,
  onOpenImportModal,
  onOpenPdfModal,
  onOpenCategories,
  onOpenOnboarding,
  onSuccessToast,
}) => {
  const navigate = useNavigate();
  const { clearAllData, resetToDemoData } = useFinancialData();

  const [activeSection, setActiveSection] = useState<AtelierSectionKey>(initialSection);
  const [passcodeModalMode, setPasscodeModalMode] = useState<'setup' | 'change' | 'disable' | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const currentMeta =
    ATELIER_SECTIONS.find((s) => s.key === activeSection) || ATELIER_SECTIONS[0];

  const handleConfirmClear = async () => {
    setIsClearing(true);
    try {
      await clearAllData();
      setIsClearConfirmOpen(false);
      onCloseParent();
      onSuccessToast('✓ All records cleared. Ready for your real data!');
    } catch {
      onSuccessToast('Clear failed');
    } finally {
      setIsClearing(false);
    }
  };

  const handleConfirmResetDemo = async () => {
    setIsResetting(true);
    try {
      await resetToDemoData();
      setIsResetConfirmOpen(false);
      onCloseParent();
      onSuccessToast('✓ Sample demo dataset loaded');
    } catch {
      onSuccessToast('Load demo data failed');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div id="personalization-atelier-hub" data-ui-v2="" className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-5 items-start">
        {/* Destination Rail: Horizontal scroll strip on mobile, editorial rail on desktop */}
        <nav
          aria-label="Personalization Atelier sections"
          className="w-full lg:w-56 shrink-0 flex lg:flex-col overflow-x-auto lg:overflow-visible no-scrollbar gap-1 pb-2 lg:pb-0 border-b lg:border-b-0 lg:border-r border-[var(--color-border-subtle)] lg:pr-4"
        >
          {ATELIER_SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.key;
            return (
              <button
                key={sec.key}
                id={`settings-nav-${sec.key}`}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setActiveSection(sec.key)}
                className={cn(
                  'shrink-0 lg:w-full min-h-[44px] px-3 py-2 rounded-xl text-left flex items-center gap-2.5 text-xs font-semibold cursor-pointer transition-colors border',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-transparent border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0',
                    active ? 'text-[var(--color-accent-primary-hover)]' : 'text-[var(--color-text-dim)]'
                  )}
                />
                <span className="whitespace-nowrap lg:hidden">{sec.shortLabel}</span>
                <span className="hidden lg:inline truncate">{sec.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Section Stage (Strictly ONE panel mounted at a time) */}
        <section
          aria-label={currentMeta.label}
          className="flex-1 min-w-0 w-full space-y-4"
        >
          <header className="pb-3 border-b border-[var(--color-border-subtle)]">
            <h3 className="text-lg sm:text-xl font-semibold font-heading tracking-tight text-[var(--color-text-primary)]">
              {currentMeta.label}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
              {currentMeta.subtitle}
            </p>
          </header>

          <Suspense
            fallback={
              <div className="py-10 text-center text-xs text-[var(--color-text-muted)]">
                Loading section…
              </div>
            }
          >
            {activeSection === 'appearance' && (
              <AppearanceAtelierPanel onSuccessToast={onSuccessToast} />
            )}

            {activeSection === 'navigation' && (
              <NavigationStudioPanel onSuccessToast={onSuccessToast} />
            )}

            {activeSection === 'dashboard' && (
              <DashboardComposerPanel onSuccessToast={onSuccessToast} />
            )}

            {activeSection === 'financial' && (
              <FinancialPreferencesPanel
                onOpenCategories={onOpenCategories}
                onCloseParent={onCloseParent}
                onSuccessToast={onSuccessToast}
              />
            )}

            {activeSection === 'security' && (
              <PrivacySecurityPanel
                onOpenPasscodeModal={(mode) => setPasscodeModalMode(mode)}
                onCloseParent={onCloseParent}
                onSuccessToast={onSuccessToast}
              />
            )}

            {activeSection === 'data' && (
              <DataBackupPanel
                onOpenBackupModal={onOpenBackupModal}
                onOpenCsvModal={onOpenCsvModal}
                onOpenImportModal={onOpenImportModal}
                onOpenPdfModal={onOpenPdfModal}
                onCloseParent={onCloseParent}
                onSuccessToast={onSuccessToast}
              />
            )}

            {activeSection === 'market' && (
              <MarketIntegrationsPanel onSuccessToast={onSuccessToast} />
            )}

            {activeSection === 'performance' && (
              <PerformanceAccessibilityPanel
                onNavigateTab={(tab) => setActiveSection(tab)}
                onSuccessToast={onSuccessToast}
              />
            )}

            {activeSection === 'about' && (
              <AppInfoResetsPanel
                onOpenOnboarding={onOpenOnboarding}
                onNavigateWidgets={() => navigate('/widgets')}
                onNavigateDeveloper={() => navigate('/developer')}
                onOpenClearDataConfirm={() => setIsClearConfirmOpen(true)}
                onOpenDemoDataConfirm={() => setIsResetConfirmOpen(true)}
                onCloseParent={onCloseParent}
                onSuccessToast={onSuccessToast}
              />
            )}
          </Suspense>
        </section>
      </div>

      {/* Subtle Developer Attribution Footer */}
      <footer className="mt-6 pt-3 border-t border-[var(--color-border-subtle)] text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
        <span>
          Developed &amp; Maintained by{' '}
          <button
            type="button"
            onClick={() => {
              onCloseParent();
              navigate('/developer');
            }}
            className="font-semibold text-[var(--color-text-primary)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer"
          >
            Amit Kiran Kar
          </button>
        </span>
        <span className="text-[var(--color-text-dim)]">Afinity Personal Wealth Vault</span>
      </footer>

      {/* Passcode Setup / Change / Disable Modal */}
      {passcodeModalMode && (
        <PasscodeSetupModal
          isOpen={Boolean(passcodeModalMode)}
          mode={passcodeModalMode}
          onClose={() => setPasscodeModalMode(null)}
          onSuccess={(msg) => {
            onSuccessToast(msg);
            setPasscodeModalMode(null);
          }}
        />
      )}

      {/* Confirmation Modal: Clear All Data */}
      <Modal
        isOpen={isClearConfirmOpen}
        onClose={() => setIsClearConfirmOpen(false)}
        title="Start Fresh With Empty Vault"
        subtitle="Remove all financial records to start from zero"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--color-warning)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              This deletes all accounts, cards, investments, Khatabook entries, and Cashflow records inside IndexedDB. Export a JSON backup first if you have real data.
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(false)}
              className="flex-1 min-h-[44px] rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isClearing}
              onClick={() => void handleConfirmClear()}
              className="flex-1 min-h-[44px] rounded-xl bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              {isClearing ? 'Clearing…' : 'Clear All Data'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirmation Modal: Load Demo Data */}
      <Modal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        title="Load Sample Demo Data"
        subtitle="Replaces existing vault records with sample data"
      >
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--color-negative)] shrink-0 mt-0.5" />
            <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
              Loading sample demo data overwrites your current balances, investments, cards, Khatabook entries, and Cashflow transactions. Export a JSON backup first if you have real data.
            </p>
          </div>
          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => setIsResetConfirmOpen(false)}
              className="flex-1 min-h-[44px] rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isResetting}
              onClick={() => void handleConfirmResetDemo()}
              className="flex-1 min-h-[44px] rounded-xl bg-[var(--color-negative)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isResetting ? 'Loading…' : 'Load Demo Data'}</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
