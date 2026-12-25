/**
 * Afinity — Premium Personal Financial Command Center & Net-Worth PWA
 * Step 2: Financial Data Engine & Local Persistence
 */

import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { HashRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { DesktopSidebar } from './components/navigation/DesktopSidebar';
import { BottomNav } from './components/navigation/BottomNav';
import { TopHeader } from './components/navigation/TopHeader';
import { SecondaryMenuSheet } from './components/navigation/SecondaryMenuSheet';
import { QuickUpdateSheet } from './components/financial/QuickUpdateSheet';
import { SplashScreen } from './components/splash/SplashScreen';
import type { PdfReportCategory } from './components/settings/PdfExportModal';
import { HomePage } from './pages/Home/HomePage';
import { FinancialDataProvider, useFinancialData } from './context/FinancialDataContext';
import { SecurityProvider, useSecurity } from './context/SecurityContext';
import { PasscodeLockScreen } from './components/security/PasscodeLockScreen';
import { PwaInstallBanner } from './components/pwa/PwaInstallBanner';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { PageSkeleton, VaultLoadError } from './components/ui/PageState';
import { AmbientBackdrop } from './components/ui/Effects';
import { useSystemThemeSync } from './hooks/useSystemThemeSync';
import { isVaultMutationInProgress } from './services/backupRestoreService';
import { hasUnsavedForms } from './utils/appSafety';
import {
  CheckCircle2,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';

// Route-level lazy loading to reduce initial startup bundle
const AccountsPage = lazy(() => import('./pages/Accounts/AccountsPage').then((m) => ({ default: m.AccountsPage })));
const InvestmentsPage = lazy(() => import('./pages/Investments/InvestmentsPage').then((m) => ({ default: m.InvestmentsPage })));
const CreditPage = lazy(() => import('./pages/Credit/CreditPage').then((m) => ({ default: m.CreditPage })));
const AnalysisPage = lazy(() => import('./pages/Analysis/AnalysisPage').then((m) => ({ default: m.AnalysisPage })));
const WidgetsPage = lazy(() => import('./pages/Widgets/WidgetsPage').then((m) => ({ default: m.WidgetsPage })));
const CategoriesPage = lazy(() => import('./pages/Categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const CashflowPage = lazy(() => import('./pages/Cashflow/CashflowPage').then((m) => ({ default: m.CashflowPage })));
const FinancialHealthPage = lazy(() => import('./pages/Health/FinancialHealthPage').then((m) => ({ default: m.FinancialHealthPage })));
const DataIntegrityPage = lazy(() => import('./pages/Integrity/DataIntegrityPage').then((m) => ({ default: m.DataIntegrityPage })));
const DesignShowcasePage = import.meta.env.DEV
  ? lazy(() => import('./pages/DesignShowcase/DesignShowcasePage').then((m) => ({ default: m.DesignShowcasePage })))
  : null;

// Lazy-load heavy modals (PDF/jsPDF, CSV, backup/restore, import, settings) on demand
const SettingsModal = lazy(() => import('./components/settings/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const DataBackupModal = lazy(() => import('./components/settings/DataBackupModal').then((m) => ({ default: m.DataBackupModal })));
const CsvExportModal = lazy(() => import('./components/settings/CsvExportModal').then((m) => ({ default: m.CsvExportModal })));
const ImportDataModal = lazy(() => import('./components/settings/ImportDataModal').then((m) => ({ default: m.ImportDataModal })));
const PdfExportModal = lazy(() => import('./components/settings/PdfExportModal').then((m) => ({ default: m.PdfExportModal })));
const OnboardingModal = lazy(() => import('./components/onboarding/OnboardingModal').then((m) => ({ default: m.OnboardingModal })));
const AndroidWidgetModal = lazy(() => import('./components/widgets/AndroidWidgetModal').then((m) => ({ default: m.AndroidWidgetModal })));
const CategoryManagementModal = lazy(() => import('./components/categories/CategoryManagementModal').then((m) => ({ default: m.CategoryManagementModal })));

function LayoutWrapper() {
  useSystemThemeSync();
  const location = useLocation();
  const navigate = useNavigate();
  const { isLocked } = useSecurity();
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isQuickUpdateOpen, setIsQuickUpdateOpen] = useState<boolean>(false);
  const [isSecondaryMenuOpen, setIsSecondaryMenuOpen] = useState<boolean>(false);
  const [activeModalKey, setActiveModalKey] = useState<string | null>(null);
  const [pdfCategory, setPdfCategory] = useState<PdfReportCategory>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [waitingSwWorker, setWaitingSwWorker] = useState<ServiceWorker | null>(null);

  const { isOffline, isLoading, loadError, retryInitialLoad } = useFinancialData();

  // Listen for external open PDF events across views
  useEffect(() => {
    const handleOpenPdf = (e: any) => {
      const cat = e?.detail?.category || 'all';
      setPdfCategory(cat);
      setActiveModalKey('pdf_export');
    };
    window.addEventListener('afinity-open-pdf-export', handleOpenPdf);
    return () => window.removeEventListener('afinity-open-pdf-export', handleOpenPdf);
  }, []);

  // Listen for non-intrusive service worker update notifications
  useEffect(() => {
    const handleSwUpdate = (e: Event) => {
      const worker = (e as CustomEvent<{ worker?: ServiceWorker }>)?.detail?.worker;
      if (worker) {
        setWaitingSwWorker(worker);
      }
    };
    window.addEventListener('afinity-sw-update-available', handleSwUpdate);
    return () => window.removeEventListener('afinity-sw-update-available', handleSwUpdate);
  }, []);

  // Wire PWA shortcut ?action=quick_update (supports both hash query and root search) safely when unlocked
  useEffect(() => {
    if (showSplash || isLocked) return;
    const hashParams = new URLSearchParams(location.search);
    const rootParams = new URLSearchParams(window.location.search);
    const action = hashParams.get('action') || rootParams.get('action');
    if (action === 'quick_update') {
      setIsQuickUpdateOpen(true);
      if (hashParams.has('action')) {
        hashParams.delete('action');
        const nextSearch = hashParams.toString();
        navigate(`${location.pathname}${nextSearch ? `?${nextSearch}` : ''}`, { replace: true });
      }
      if (rootParams.has('action')) {
        rootParams.delete('action');
        const nextRootSearch = rootParams.toString();
        const nextUrl = `${window.location.pathname}${nextRootSearch ? `?${nextRootSearch}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    }
  }, [showSplash, isLocked, location.pathname, location.search, navigate]);

  // Onboarding auto-check
  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
    const hasCompletedOnboarding = localStorage.getItem('afinity_onboarding_completed');
    if (!hasCompletedOnboarding) {
      setActiveModalKey('onboarding');
    }
  }, []);

  const getPageMeta = (pathname: string) => {
    switch (pathname) {
      case '/':
      case '/dashboard':
      case '/home':
        return { title: 'Executive Command Center', subtitle: 'Overview of assets, liabilities & net-worth' };
      case '/accounts':
        return { title: 'Accounts & Liquid Cash', subtitle: 'Bank accounts, FDs, lockers & Dues & Receivables' };
      case '/cash':
      case '/cash-denominations':
        return { title: 'Physical Cash Vault', subtitle: 'Cash denominations, currency breakdown & locker notes' };
      case '/dues-receivables':
      case '/khatabook':
        return { title: 'Dues & Receivables Ledger', subtitle: 'Lending, borrowing & peer-to-peer receivables' };
      case '/banks':
        return { title: 'Bank Accounts & FDs', subtitle: 'Savings, salary, current accounts & fixed deposits' };
      case '/wallets':
        return { title: 'Digital Wallets & Balances', subtitle: 'Prepaid wallets, gift cards & cashback rewards' };
      case '/investments':
      case '/portfolio':
        return { title: 'Investment Portfolio', subtitle: 'Mutual funds, direct equities, gold & IPOs' };
      case '/ipo':
      case '/ipo-tracker':
        return { title: 'IPO Applications Tracker', subtitle: 'Active bids, blocked funds & allotment status' };
      case '/credit':
      case '/credit-cards':
      case '/creditcards':
        return { title: 'Credit Cards & Limits', subtitle: 'Outstanding dues, billing cycles & shared limit pools' };
      case '/analysis':
      case '/analytics':
      case '/snapshots':
        return { title: 'Portfolio Analytics', subtitle: 'Historical snapshots, trajectory & solvency' };
      case '/widgets':
      case '/android-widgets':
        return { title: 'Android Home Screen Widgets', subtitle: 'Live native widget companion & deep-link hub' };
      case '/categories':
      case '/money-categories':
        return { title: 'Cashflow Categories', subtitle: 'Manage income & expense categories for Cashflow' };
      case '/cashflow':
        return { title: 'CASHFLOW', subtitle: 'Track your income, expenses & money movement' };
      case '/cashflow/upcoming':
        return { title: 'Upcoming & Recurring Commitments', subtitle: 'Scheduled events, recurring commitments & expected cash movements' };
      case '/cashflow/analytics':
        return { title: 'Cashflow Analytics & Audit Trail', subtitle: 'Spending trends, category breakdown & transaction auditability' };
      case '/health':
      case '/financial-health':
      case '/insights':
        return { title: 'Financial Health & Insights', subtitle: 'Savings rate, emergency runway & personalized financial checks' };
      case '/integrity':
      case '/data-integrity':
      case '/reconciliation':
        return { title: 'Data Integrity & Reconciliation', subtitle: 'Audit checks, cross-ledger consistency & vault diagnostics' };
      case '/design-showcase':
        return { title: 'Design System Showcase', subtitle: 'Development-only V2 theme, typography & component laboratory' };
      default:
        return { title: 'Afinity Command Center', subtitle: 'Personal financial vault' };
    }
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleApplySwUpdate = () => {
    if (!waitingSwWorker) return;
    if (isVaultMutationInProgress()) {
      showToast('Please wait for the active backup, restore, or import to finish before updating.');
      return;
    }
    if (hasUnsavedForms()) {
      showToast('Save or close open financial forms before reloading for the update.');
      return;
    }
    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange, { once: true });
    waitingSwWorker.postMessage({ type: 'SKIP_WAITING' });
    setWaitingSwWorker(null);
  };

  const pageMeta = getPageMeta(location.pathname);

  useEffect(() => {
    document.title = `${pageMeta.title} — Afinity`;
  }, [pageMeta.title]);

  return (
    <>
      {/* Accessible skip link for keyboard users */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--color-accent-primary)] focus:text-[var(--color-accent-contrast)] focus:font-bold focus:text-xs"
      >
        Skip to main content
      </a>

      {/* 0. Passcode Lock Screen Overlay (Active when vault is locked) */}
      <PasscodeLockScreen />

      {/* 1. Initial Branded Splash Screen */}
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}

      {/* Offline Banner */}
      {isOffline && (
        <div
          role="status"
          aria-live="polite"
          className="bg-[var(--color-warning)] text-slate-950 font-bold text-xs py-1.5 px-4 text-center flex items-center justify-center gap-2 sticky top-0 z-50"
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Offline Mode Active — All financial data is being read and saved to local IndexedDB storage.</span>
        </div>
      )}

      {/* 2. Main Application App Shell */}
      <div className="relative min-h-screen bg-[var(--color-bg-base)] text-[var(--color-text-primary)] flex flex-col md:flex-row antialiased">
        <AmbientBackdrop />
        {/* Desktop Sidebar / Navigation Rail */}
        <DesktopSidebar
          onQuickUpdateClick={() => setIsQuickUpdateOpen(true)}
          onOpenSecondaryModal={(key) => setActiveModalKey(key)}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-12">
          {/* Top Sticky Header */}
          <TopHeader
            title={pageMeta.title}
            subtitle={pageMeta.subtitle}
            onOpenMenu={() => setIsSecondaryMenuOpen(true)}
            onQuickUpdateClick={() => setIsQuickUpdateOpen(true)}
          />

          {/* Page View Container */}
          <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 outline-none">
            <ErrorBoundary>
              {isLoading ? (
                <PageSkeleton />
              ) : loadError ? (
                <VaultLoadError message={loadError} onRetry={() => { void retryInitialLoad(); }} />
              ) : (
              <Suspense fallback={<PageSkeleton />}>
              <Routes>
                {/* Home & Executive Dashboard */}
              <Route
                path="/"
                element={<HomePage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/dashboard"
                element={<HomePage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/home"
                element={<HomePage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />

              {/* Accounts, Cash & Dues */}
              <Route
                path="/accounts"
                element={<AccountsPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/cash"
                element={<AccountsPage initialTab="cash" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/cash-denominations"
                element={<AccountsPage initialTab="cash" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/dues-receivables"
                element={<AccountsPage initialTab="khatabook" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/khatabook"
                element={<AccountsPage initialTab="khatabook" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/banks"
                element={<AccountsPage initialTab="banks" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/wallets"
                element={<AccountsPage initialTab="wallets" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />

              {/* Investments & Portfolio */}
              <Route
                path="/investments"
                element={<InvestmentsPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/portfolio"
                element={<InvestmentsPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/ipo"
                element={<InvestmentsPage initialTab="ipo" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/ipo-tracker"
                element={<InvestmentsPage initialTab="ipo" onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />

              {/* Credit Cards & Limits */}
              <Route
                path="/credit"
                element={<CreditPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/credit-cards"
                element={<CreditPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
              <Route
                path="/creditcards"
                element={<CreditPage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />

              {/* Portfolio Analytics & Historical Snapshots */}
              <Route path="/analysis" element={<AnalysisPage />} />
              <Route path="/analytics" element={<AnalysisPage />} />
              <Route path="/snapshots" element={<AnalysisPage />} />

              {/* Android Home Screen Widgets Companion */}
              <Route path="/widgets" element={<WidgetsPage />} />
              <Route path="/android-widgets" element={<WidgetsPage />} />

              {/* Money Manager Category Foundation */}
              <Route
                path="/categories"
                element={<CategoriesPage onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/money-categories"
                element={<CategoriesPage onToast={(msg) => showToast(msg)} />}
              />

              {/* Dedicated Cashflow Section (Task 2 & 10) */}
              <Route
                path="/cashflow"
                element={<CashflowPage onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/cashflow/upcoming"
                element={<CashflowPage initialTab="upcoming" onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/cashflow/analytics"
                element={<CashflowPage initialTab="analytics" onToast={(msg) => showToast(msg)} />}
              />

              {/* Financial Health & Smart Insights (Task 16) */}
              <Route path="/health" element={<FinancialHealthPage />} />
              <Route path="/financial-health" element={<FinancialHealthPage />} />
              <Route path="/insights" element={<FinancialHealthPage />} />

              {/* Financial Data Integrity & Reconciliation (Task 17) */}
              <Route path="/integrity" element={<DataIntegrityPage />} />
              <Route path="/data-integrity" element={<DataIntegrityPage />} />
              <Route path="/reconciliation" element={<DataIntegrityPage />} />

              {/* Dev-only Design System Showcase (tree-shaken in production builds) */}
              {import.meta.env.DEV && DesignShowcasePage && (
                <Route path="/design-showcase" element={<DesignShowcasePage />} />
              )}

              {/* Fallback to prevent black-screen on unknown routes */}
              <Route
                path="*"
                element={<HomePage onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />}
              />
            </Routes>
              </Suspense>
              )}
            </ErrorBoundary>
          </main>
        </div>

        {/* Mobile Bottom Navigation */}
        <BottomNav onQuickUpdateClick={() => setIsQuickUpdateOpen(true)} />

        {/* PWA Install Banner */}
        <PwaInstallBanner />

        {/* Quick Update Slide-up Sheet */}
        <QuickUpdateSheet
          isOpen={isQuickUpdateOpen}
          onClose={() => setIsQuickUpdateOpen(false)}
          onSuccess={(_type, msg) => showToast(msg)}
        />

        {/* Secondary Navigation / Modules Sheet */}
        <SecondaryMenuSheet
          isOpen={isSecondaryMenuOpen}
          onClose={() => setIsSecondaryMenuOpen(false)}
          onOpenSettings={() => {
            setIsSecondaryMenuOpen(false);
            setActiveModalKey('settings');
          }}
          onExportData={() => {
            setIsSecondaryMenuOpen(false);
            setActiveModalKey('backup');
          }}
          onImportData={() => {
            setIsSecondaryMenuOpen(false);
            setActiveModalKey('import_data');
          }}
          onOpenPdfModal={() => {
            setIsSecondaryMenuOpen(false);
            setPdfCategory('all');
            setActiveModalKey('pdf_export');
          }}
          onOpenCategories={() => {
            setIsSecondaryMenuOpen(false);
            setActiveModalKey('categories');
          }}
        />

        {/* Lazy-mounted heavy modals so PDF/backup/import libraries load strictly on demand */}
        <Suspense fallback={null}>
          {activeModalKey === 'settings' && (
            <SettingsModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              onOpenBackupModal={() => setActiveModalKey('backup')}
              onOpenCsvModal={() => setActiveModalKey('csv_export')}
              onOpenImportModal={() => setActiveModalKey('import_data')}
              onOpenPdfModal={() => {
                setPdfCategory('all');
                setActiveModalKey('pdf_export');
              }}
              onOpenCategories={() => setActiveModalKey('categories')}
              onOpenOnboarding={() => setActiveModalKey('onboarding')}
              onSuccessToast={(msg) => showToast(msg)}
            />
          )}

          {activeModalKey === 'backup' && (
            <DataBackupModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              onOpenCsvModal={() => setActiveModalKey('csv_export')}
              onOpenImportModal={() => setActiveModalKey('import_data')}
              onOpenPdfModal={() => {
                setPdfCategory('all');
                setActiveModalKey('pdf_export');
              }}
              onSuccessToast={(msg) => showToast(msg)}
            />
          )}

          {activeModalKey === 'csv_export' && (
            <CsvExportModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              onOpenPdfModal={() => {
                setPdfCategory('all');
                setActiveModalKey('pdf_export');
              }}
              onSuccessToast={(msg) => showToast(msg)}
            />
          )}

          {activeModalKey === 'pdf_export' && (
            <PdfExportModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              initialCategory={pdfCategory}
              onSuccessToast={(msg) => showToast(msg)}
            />
          )}

          {activeModalKey === 'import_data' && (
            <ImportDataModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              onSuccessToast={(msg) => showToast(msg)}
              onOpenCsvModal={() => setActiveModalKey('csv_export')}
            />
          )}

          {activeModalKey === 'onboarding' && (
            <OnboardingModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
            />
          )}

          {activeModalKey === 'widgets' && (
            <AndroidWidgetModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
            />
          )}

          {activeModalKey === 'categories' && (
            <CategoryManagementModal
              isOpen={true}
              onClose={() => setActiveModalKey(null)}
              onToast={(msg) => showToast(msg)}
            />
          )}
        </Suspense>

        {/* Non-intrusive Service Worker Update Banner */}
        {waitingSwWorker && (
          <div
            role="status"
            aria-live="polite"
            className="fixed z-40 left-3 right-3 bottom-[78px] md:bottom-6 md:left-auto md:right-6 md:max-w-sm rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-highlight)] shadow-[var(--shadow-lg)] px-4 py-3 flex items-center gap-3 text-xs text-[var(--color-text-primary)]"
          >
            <RefreshCw className="w-4 h-4 text-[var(--color-accent-primary-hover)] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-bold text-[var(--color-text-primary)] font-heading">Update ready</p>
              <p className="text-[11px] text-[var(--color-text-secondary)]">Reload safely when you finish your current task.</p>
            </div>
            <button
              type="button"
              onClick={handleApplySwUpdate}
              className="af-btn-primary px-3 min-h-[36px] rounded-xl font-bold text-[11px] shrink-0 cursor-pointer"
            >
              Update
            </button>
            <button
              type="button"
              aria-label="Dismiss update notification"
              onClick={() => setWaitingSwWorker(null)}
              className="min-w-[32px] min-h-[32px] flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Global Toast Notification */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-5 left-1/2 -translate-x-1/2 max-w-[calc(100vw-2rem)] z-50 px-4 py-2.5 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-highlight)] shadow-[var(--shadow-lg)] flex items-center gap-2.5 text-xs font-semibold text-[var(--color-text-primary)] animate-in slide-in-from-top-4 duration-300"
          >
            <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] flex-shrink-0" />
            <span className="truncate sm:whitespace-normal">{toastMessage}</span>
          </div>
        )}
      </div>
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <FinancialDataProvider>
        <SecurityProvider>
          <LayoutWrapper />
        </SecurityProvider>
      </FinancialDataProvider>
    </HashRouter>
  );
}
