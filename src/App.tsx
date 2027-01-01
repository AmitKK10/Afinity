/**
 * Afinity — Premium Personal Financial Command Center & Net-Worth PWA
 * Step 2: Financial Data Engine & Local Persistence
 */

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { HashRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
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
import { AmbientBackdrop, useMotionConfig } from './components/ui/Effects';
import { ToastNotification, ToastPayload, ToastTone } from './components/ui/Toast';
import { useSystemThemeSync } from './hooks/useSystemThemeSync';
import { hasUnsavedForms, isVaultMutationInProgress } from './utils/appSafety';
import { getPageMeta } from './utils/navigationConfig';
import { scheduleIdleRoutePreload } from './utils/routePreload';
import {
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';

import { lazyWithRetry } from './utils/lazyWithRetry';

// Route-level lazy loading with transient-failure retry to prevent stuck views
const AccountsPage = lazyWithRetry(() => import('./pages/Accounts/AccountsPage').then((m) => ({ default: m.AccountsPage })));
const InvestmentsPage = lazyWithRetry(() => import('./pages/Investments/InvestmentsPage').then((m) => ({ default: m.InvestmentsPage })));
const CreditPage = lazyWithRetry(() => import('./pages/Credit/CreditPage').then((m) => ({ default: m.CreditPage })));
const AnalysisPage = lazyWithRetry(() => import('./pages/Analysis/AnalysisPage').then((m) => ({ default: m.AnalysisPage })));
const WidgetsPage = lazyWithRetry(() => import('./pages/Widgets/WidgetsPage').then((m) => ({ default: m.WidgetsPage })));
const CategoriesPage = lazyWithRetry(() => import('./pages/Categories/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const SettingsPage = lazyWithRetry(() => import('./pages/Settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const CashflowPage = lazyWithRetry(() => import('./pages/Cashflow/CashflowPage').then((m) => ({ default: m.CashflowPage })));
const CashflowDataManagementPage = lazyWithRetry(() => import('./components/cashflow/data-management/CashflowDataManagementPage').then((m) => ({ default: m.CashflowDataManagementPage })));
const ResetRecoveryPage = lazyWithRetry(() => import('./pages/Settings/ResetRecoveryPage').then((m) => ({ default: m.ResetRecoveryPage })));
const FinancialHealthPage = lazyWithRetry(() => import('./pages/Health/FinancialHealthPage').then((m) => ({ default: m.FinancialHealthPage })));
const DataIntegrityPage = lazyWithRetry(() => import('./pages/Integrity/DataIntegrityPage').then((m) => ({ default: m.DataIntegrityPage })));
const DeveloperProfilePage = lazyWithRetry(() => import('./pages/Developer/DeveloperProfilePage').then((m) => ({ default: m.DeveloperProfilePage })));
const DesignShowcasePage = import.meta.env.DEV
  ? lazyWithRetry(() => import('./pages/DesignShowcase/DesignShowcasePage').then((m) => ({ default: m.DesignShowcasePage })))
  : null;

// Lazy-load heavy modals (PDF/jsPDF, CSV, backup/restore, import) on demand with retry
const DataBackupModal = lazyWithRetry(() => import('./components/settings/DataBackupModal').then((m) => ({ default: m.DataBackupModal })));
const CsvExportModal = lazyWithRetry(() => import('./components/settings/CsvExportModal').then((m) => ({ default: m.CsvExportModal })));
const ImportDataModal = lazyWithRetry(() => import('./components/settings/ImportDataModal').then((m) => ({ default: m.ImportDataModal })));
const PdfExportModal = lazyWithRetry(() => import('./components/settings/PdfExportModal').then((m) => ({ default: m.PdfExportModal })));
const OnboardingModal = lazyWithRetry(() => import('./components/onboarding/OnboardingModal').then((m) => ({ default: m.OnboardingModal })));
const AndroidWidgetModal = lazyWithRetry(() => import('./components/widgets/AndroidWidgetModal').then((m) => ({ default: m.AndroidWidgetModal })));
const SettingsModal = lazyWithRetry(() => import('./components/settings/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const CategoryManagementModal = lazyWithRetry(() => import('./components/categories/CategoryManagementModal').then((m) => ({ default: m.CategoryManagementModal })));

function LayoutWrapper() {
  const { appearance } = useSystemThemeSync();
  const { canAnimate } = useMotionConfig();
  const location = useLocation();
  const navigate = useNavigate();
  const { isLocked } = useSecurity();
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isQuickUpdateOpen, setIsQuickUpdateOpen] = useState<boolean>(false);
  const [isSecondaryMenuOpen, setIsSecondaryMenuOpen] = useState<boolean>(false);
  const [activeModalKey, setActiveModalKey] = useState<string | null>(null);
  const [pdfCategory, setPdfCategory] = useState<PdfReportCategory>('all');
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [waitingSwWorker, setWaitingSwWorker] = useState<ServiceWorker | null>(null);

  const { isOffline, isLoading, loadError, retryInitialLoad } = useFinancialData();

  // Clear initial boot transition guard after first frame and record startup marks
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as { __AFINITY_BOOT_MARKS__?: Record<string, number | string> };
    w.__AFINITY_BOOT_MARKS__ = w.__AFINITY_BOOT_MARKS__ || {};
    if (w.__AFINITY_BOOT_MARKS__.reactMounted === undefined) {
      w.__AFINITY_BOOT_MARKS__.reactMounted = Math.round(performance.now());
    }
    const raf = window.requestAnimationFrame(() => {
      document.documentElement.removeAttribute('data-booting');
    });
    return () => {
      window.cancelAnimationFrame(raf);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;
    const w = window as unknown as { __AFINITY_BOOT_MARKS__?: Record<string, number | string> };
    w.__AFINITY_BOOT_MARKS__ = w.__AFINITY_BOOT_MARKS__ || {};
    if (w.__AFINITY_BOOT_MARKS__.vaultReady === undefined) {
      w.__AFINITY_BOOT_MARKS__.vaultReady = Math.round(performance.now());
    }
  }, [isLoading]);

  useEffect(() => {
    if (showSplash || isLoading || typeof window === 'undefined') return;
    const w = window as unknown as { __AFINITY_BOOT_MARKS__?: Record<string, number | string> };
    w.__AFINITY_BOOT_MARKS__ = w.__AFINITY_BOOT_MARKS__ || {};
    if (w.__AFINITY_BOOT_MARKS__.firstUsableFrame === undefined) {
      w.__AFINITY_BOOT_MARKS__.firstUsableFrame = Math.round(performance.now());
    }
  }, [showSplash, isLoading]);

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

  // Controlled idle preloading of core route chunks (code only; never when locked, offline, or Save-Data)
  useEffect(() => {
    if (showSplash || isLoading || isLocked) return;
    return scheduleIdleRoutePreload({ isLocked, isOffline, initialDelayMs: 2500 });
  }, [showSplash, isLoading, isLocked, isOffline]);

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

  const showToast = useCallback((msg: string, tone?: ToastTone, durationMs = 3500) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message: msg, tone, durationMs });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, durationMs);
  }, []);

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
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--color-accent-primary)] focus:text-[var(--color-text-inverse)] focus:font-bold focus:text-xs"
      >
        Skip to main content
      </a>

      {/* 0. Passcode Lock Screen Overlay (Active when vault is locked) */}
      <PasscodeLockScreen />

      {/* 1. Initial Branded Animated Launch Screen (cold start / full reload only) */}
      {showSplash && (
        <SplashScreen
          isReady={!isLoading || Boolean(loadError)}
          onFinish={handleSplashFinish}
          launchMode={appearance.launchMode || 'cinematic'}
          effectIntensity={appearance.effectIntensity}
        />
      )}

      {/* Offline Banner */}
      {isOffline && (
        <div
          data-ui-v2=""
          role="status"
          aria-live="polite"
          className="font-semibold text-xs py-2 px-4 text-center flex items-center justify-center gap-2 sticky top-0 z-50 border-b"
          style={{
            backgroundColor: 'var(--color-warning-soft)',
            borderBottomColor: 'var(--color-warning-border)',
            color: 'var(--color-warning)',
            backdropFilter: 'blur(var(--af-glass-blur, 10px))',
          }}
        >
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Offline Mode — All updates save safely to local IndexedDB storage.</span>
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
        <div className="flex-1 flex flex-col min-w-0 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-12">
          {/* Top Sticky Header */}
          <TopHeader
            title={pageMeta.title}
            subtitle={pageMeta.subtitle}
            onOpenMenu={() => setIsSecondaryMenuOpen(true)}
            onQuickUpdateClick={() => setIsQuickUpdateOpen(true)}
            onOpenSettings={() => setActiveModalKey('settings')}
          />

          {/* Page View Container */}
          <main id="main-content" tabIndex={-1} className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-7 outline-none">
            <ErrorBoundary>
              {isLocked ? (
                <div className="min-h-[40vh]" aria-hidden="true" />
              ) : isLoading ? (
                <PageSkeleton />
              ) : loadError ? (
                <VaultLoadError message={loadError} onRetry={() => { void retryInitialLoad(); }} />
              ) : (
              <Suspense fallback={<PageSkeleton />}>
              <motion.div
                key={location.pathname}
                initial={canAnimate ? { opacity: 0, y: 8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: canAnimate ? 0.2 : 0, ease: [0.16, 1, 0.3, 1] }}
              >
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
              <Route
                path="/categories/money-categories"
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
              <Route
                path="/cashflow/comparison"
                element={<CashflowPage initialTab="comparison" onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/cashflow/annual"
                element={<CashflowPage initialTab="annual" onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/cashflow/reports"
                element={<CashflowPage initialTab="reports" onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/cashflow/data-management"
                element={<CashflowDataManagementPage />}
              />

              {/* Financial Health & Smart Insights (Task 16) */}
              <Route path="/health" element={<FinancialHealthPage />} />
              <Route path="/financial-health" element={<FinancialHealthPage />} />
              <Route path="/insights" element={<FinancialHealthPage />} />

              {/* Financial Data Integrity & Reconciliation (Task 17) */}
              <Route path="/integrity" element={<DataIntegrityPage />} />
              <Route path="/data-integrity" element={<DataIntegrityPage />} />
              <Route path="/reconciliation" element={<DataIntegrityPage />} />

              {/* Personalization Atelier & Settings Studio (UI 16) */}
              <Route
                path="/settings"
                element={
                  <SettingsPage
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
                }
              />
              <Route
                path="/settings/reset-recovery"
                element={
                  <ResetRecoveryPage
                    onOpenRestoreModal={() => setActiveModalKey('backup')}
                    onSuccessToast={(msg) => showToast(msg)}
                  />
                }
              />
              <Route
                path="/appearance"
                element={
                  <SettingsPage
                    initialSection="appearance"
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
                }
              />
              <Route
                path="/personalization"
                element={
                  <SettingsPage
                    initialSection="appearance"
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
                }
              />
              {/* Official Developer Profile (UI 18.1 — lazy loaded) */}
              <Route
                path="/developer"
                element={<DeveloperProfilePage onToast={(msg) => showToast(msg)} />}
              />
              <Route
                path="/about-developer"
                element={<DeveloperProfilePage onToast={(msg) => showToast(msg)} />}
              />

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
              </motion.div>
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

        {/* Lazy-mounted heavy modals wrapped in ErrorBoundary so chunk load failures never go uncaught */}
        {activeModalKey !== null && (
        <ErrorBoundary
          key={activeModalKey}
          modalOverlay
          showHomeButton={false}
          fallbackTitle="Unable to open this dialog"
          fallbackMessage="This module could not be loaded right now. Reload the page to refresh your connection, or close and try again."
          onReset={() => setActiveModalKey(null)}
        >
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
        </ErrorBoundary>
        )}

        {/* Non-intrusive Service Worker Update Banner */}
        {waitingSwWorker && (
          <div
            data-ui-v2=""
            role="status"
            aria-live="polite"
            className="af-glass-strong fixed z-40 left-3 right-3 bottom-[96px] md:bottom-6 md:left-auto md:right-6 md:max-w-sm rounded-2xl border shadow-[var(--card-shadow-elevated)] px-4 py-3 flex items-center gap-3 text-xs"
            style={{
              borderColor: 'var(--color-border-highlight)',
              color: 'var(--color-text-primary)',
            }}
          >
            <RefreshCw
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--color-accent-primary)' }}
            />
            <div className="flex-1 min-w-0">
              <p className="font-bold font-heading" style={{ color: 'var(--color-text-primary)' }}>
                Update ready
              </p>
              <p className="text-[11px]" style={{ color: 'var(--color-text-secondary)' }}>
                Reload safely when you finish your current task.
              </p>
            </div>
            <button
              type="button"
              onClick={handleApplySwUpdate}
              className="af-btn-primary px-3 min-h-[38px] rounded-xl font-bold text-[11px] shrink-0 cursor-pointer"
            >
              Update
            </button>
            <button
              type="button"
              aria-label="Dismiss update notification"
              onClick={() => setWaitingSwWorker(null)}
              className="af-shell-icon-btn !min-w-[34px] !min-h-[34px] !bg-transparent !border-transparent cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Global Semantic Toast Notification */}
        <ToastNotification
          toast={toast}
          privacyMode={appearance.privacyMode}
          onDismiss={() => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
            setToast(null);
          }}
        />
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
