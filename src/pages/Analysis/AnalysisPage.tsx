import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Camera, ChevronDown, ChevronRight, Scale, Sparkles } from 'lucide-react';
import { ErrorBoundary } from '../../components/ui/ErrorBoundary';
import { useFinancialData } from '../../context/FinancialDataContext';
import type { FinancialSnapshot, SnapshotLabel, SnapshotType } from '../../types';
import {
  INTELLIGENCE_SECTION_ORDER,
  computeComprehensiveFinancialIntelligence,
  exportIntelligenceSummaryCsv,
  loadIntelligencePrefs,
  resolveReportingPeriodRange,
  saveIntelligencePrefs,
  stepReportingAnchor,
  type IntelligencePeriodPreset,
  type IntelligenceSectionId,
  type ReportingScope,
} from '../../utils/financialIntelligence';
import { toLocalDateKey } from '../../utils/financialHorizon';
import { IntelligenceHero } from '../../components/analysis/intelligence/IntelligenceHero';
import { IntelligenceOverviewPanel } from '../../components/analysis/intelligence/IntelligenceOverviewPanel';
import { cn } from '../../utils/cn';

// Progressively lazy-loaded sections so opening Analytics never parses/mounts all 12 trees simultaneously
const IntelligenceNetWorthPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceNetWorthPanel').then((m) => ({
    default: m.IntelligenceNetWorthPanel,
  }))
);
const IntelligenceIncomePanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceIncomePanel').then((m) => ({
    default: m.IntelligenceIncomePanel,
  }))
);
const IntelligenceSpendingPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceSpendingPanel').then((m) => ({
    default: m.IntelligenceSpendingPanel,
  }))
);
const IntelligenceCashflowPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceCashflowPanel').then((m) => ({
    default: m.IntelligenceCashflowPanel,
  }))
);
const IntelligenceWealthPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceWealthPanel').then((m) => ({
    default: m.IntelligenceWealthPanel,
  }))
);
const IntelligenceInvestmentPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceInvestmentPanel').then((m) => ({
    default: m.IntelligenceInvestmentPanel,
  }))
);
const IntelligenceCreditPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceCreditPanel').then((m) => ({
    default: m.IntelligenceCreditPanel,
  }))
);
const IntelligenceRelationshipsPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceRelationshipsPanel').then((m) => ({
    default: m.IntelligenceRelationshipsPanel,
  }))
);
const IntelligenceSmartSplitPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceSmartSplitPanel').then((m) => ({
    default: m.IntelligenceSmartSplitPanel,
  }))
);
const IntelligenceAdjustmentsPanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceAdjustmentsPanel').then((m) => ({
    default: m.IntelligenceAdjustmentsPanel,
  }))
);
const IntelligenceTimelinePanel = lazy(() =>
  import('../../components/analysis/intelligence/IntelligenceTimelinePanel').then((m) => ({
    default: m.IntelligenceTimelinePanel,
  }))
);

const TakeSnapshotModal = lazy(() =>
  import('../../components/analysis/TakeSnapshotModal').then((m) => ({
    default: m.TakeSnapshotModal,
  }))
);
const CompareSnapshotsModal = lazy(() =>
  import('../../components/analysis/CompareSnapshotsModal').then((m) => ({
    default: m.CompareSnapshotsModal,
  }))
);
const SnapshotBrowser = lazy(() =>
  import('../../components/analysis/SnapshotBrowser').then((m) => ({
    default: m.SnapshotBrowser,
  }))
);
const HistoricalMilestonesCard = lazy(() =>
  import('../../components/analysis/HistoricalMilestonesCard').then((m) => ({
    default: m.HistoricalMilestonesCard,
  }))
);

const SectionLoadingFallback: React.FC = () => (
  <div className="p-6 text-xs text-[var(--color-text-muted)] text-center">
    Loading section analytics…
  </div>
);

export const AnalysisPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isWealthArchiveRoute = location.pathname === '/snapshots';
  const {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    investments,
    ipoApplications,
    creditCards,
    creditLimitGroups,
    creditCardPayments,
    khatabookEntries,
    sips,
    transfers,
    snapshots,
    walletTransactions,
    cashflowTransactions,
    recurringCommitments,
    financialGoals,
    totalAssets,
    totalLiabilities,
    netWorth,
    createSnapshot,
    deleteSnapshot,
  } = useFinancialData();

  const initialPrefs = useMemo(() => loadIntelligencePrefs(), []);
  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);

  const [periodPreset, setPeriodPreset] = useState<IntelligencePeriodPreset>(initialPrefs.periodPreset);
  const [anchorDateKey, setAnchorDateKey] = useState<string>(todayKey);
  const [customStart, setCustomStart] = useState<string>(initialPrefs.customStart);
  const [customEnd, setCustomEnd] = useState<string>(initialPrefs.customEnd);
  const [reportingScope, setReportingScope] = useState<ReportingScope>(initialPrefs.reportingScope);

  // Only Section 01 opens by default for instant first paint & low DOM count (PERF 01)
  const [expandedSections, setExpandedSections] = useState<Record<IntelligenceSectionId, boolean>>({
    overview: true,
    net_worth: false,
    income: false,
    spending: false,
    cashflow: false,
    wealth: false,
    investments: false,
    credit: false,
    relationships: false,
    smart_split: false,
    adjustments: false,
    timeline: false,
  });

  const [isTakeSnapshotOpen, setIsTakeSnapshotOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [customCompareSnapA, setCustomCompareSnapA] = useState<FinancialSnapshot | null>(null);
  const [customCompareSnapB, setCustomCompareSnapB] = useState<FinancialSnapshot | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    saveIntelligencePrefs({ periodPreset, reportingScope, customStart, customEnd });
  }, [periodPreset, reportingScope, customStart, customEnd]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const periodRange = useMemo(
    () =>
      resolveReportingPeriodRange({
        preset: periodPreset,
        anchorDateKey,
        customStart,
        customEnd,
        todayKey,
      }),
    [periodPreset, anchorDateKey, customStart, customEnd, todayKey]
  );

  const intelligence = useMemo(
    () =>
      computeComprehensiveFinancialIntelligence({
        bankAccounts,
        fixedDeposits,
        cashHoldings,
        wallets,
        investments,
        ipoApplications,
        creditCards,
        creditLimitGroups,
        creditCardPayments,
        khatabookEntries,
        sips,
        transfers,
        snapshots,
        walletTransactions,
        cashflowTransactions,
        recurringCommitments,
        financialGoals,
        period: periodRange,
        reportingScope,
        todayKey,
      }),
    [
      bankAccounts,
      fixedDeposits,
      cashHoldings,
      wallets,
      investments,
      ipoApplications,
      creditCards,
      creditLimitGroups,
      creditCardPayments,
      khatabookEntries,
      sips,
      transfers,
      snapshots,
      walletTransactions,
      cashflowTransactions,
      recurringCommitments,
      financialGoals,
      periodRange,
      reportingScope,
      todayKey,
    ]
  );

  const toggleSection = useCallback((id: IntelligenceSectionId) => {
    setExpandedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const jumpToSection = useCallback((id: IntelligenceSectionId) => {
    setExpandedSections((prev) => ({ ...prev, [id]: true }));
    window.setTimeout(() => {
      const el = document.getElementById(`intel-section-${id}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }, []);

  const handleExpandAll = useCallback(() => {
    const next: Record<IntelligenceSectionId, boolean> = {
      overview: true,
      net_worth: true,
      income: true,
      spending: true,
      cashflow: true,
      wealth: true,
      investments: true,
      credit: true,
      relationships: true,
      smart_split: true,
      adjustments: true,
      timeline: true,
    };
    setExpandedSections(next);
  }, []);

  const handleCollapseAll = useCallback(() => {
    setExpandedSections({
      overview: true,
      net_worth: false,
      income: false,
      spending: false,
      cashflow: false,
      wealth: false,
      investments: false,
      credit: false,
      relationships: false,
      smart_split: false,
      adjustments: false,
      timeline: false,
    });
  }, []);

  const handleStepPeriod = useCallback(
    (dir: -1 | 1) => {
      setAnchorDateKey((cur) => stepReportingAnchor(periodPreset, cur, dir));
    },
    [periodPreset]
  );

  const handleSaveSnapshot = useCallback(
    async (options: { label: SnapshotLabel; note?: string; snapshotType: SnapshotType }) => {
      try {
        const snap = await createSnapshot({
          label: options.label,
          note: options.note,
          snapshotType: options.snapshotType,
        });
        showToast(`Valuation snapshot recorded (${snap.dateString || snap.date})`);
      } catch {
        showToast('Failed to record snapshot');
      }
    },
    [createSnapshot, showToast]
  );

  const handleOpenManualComparison = useCallback((snapA: FinancialSnapshot, snapB: FinancialSnapshot) => {
    setCustomCompareSnapA(snapA);
    setCustomCompareSnapB(snapB);
    setIsCompareModalOpen(true);
  }, []);

  const handleExportCsv = useCallback(() => {
    const csv = exportIntelligenceSummaryCsv(intelligence, { respectPrivacyMode: true });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `afinity-intelligence-${todayKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Financial intelligence CSV exported');
  }, [intelligence, todayKey, showToast]);

  const handleViewTransactions = useCallback(
    (categoryName: string, subcategoryName?: string) => {
      const q = subcategoryName || categoryName;
      navigate(`/cashflow?search=${encodeURIComponent(q)}`);
    },
    [navigate]
  );

  const renderSectionBody = (id: IntelligenceSectionId) => {
    switch (id) {
      case 'overview':
        return <IntelligenceOverviewPanel data={intelligence} onJumpToSection={jumpToSection} />;
      case 'net_worth':
        return (
          <IntelligenceNetWorthPanel
            data={intelligence}
            snapshots={snapshots}
            onTakeSnapshot={() => setIsTakeSnapshotOpen(true)}
            onCompareSnapshots={handleOpenManualComparison}
            onDeleteSnapshot={deleteSnapshot}
          />
        );
      case 'income':
        return <IntelligenceIncomePanel data={intelligence} />;
      case 'spending':
        return (
          <IntelligenceSpendingPanel
            data={intelligence}
            onViewTransactions={handleViewTransactions}
          />
        );
      case 'cashflow':
        return <IntelligenceCashflowPanel data={intelligence} />;
      case 'wealth':
        return <IntelligenceWealthPanel data={intelligence} />;
      case 'investments':
        return <IntelligenceInvestmentPanel data={intelligence} />;
      case 'credit':
        return <IntelligenceCreditPanel data={intelligence} />;
      case 'relationships':
        return <IntelligenceRelationshipsPanel data={intelligence} />;
      case 'smart_split':
        return <IntelligenceSmartSplitPanel data={intelligence} />;
      case 'adjustments':
        return <IntelligenceAdjustmentsPanel data={intelligence} />;
      case 'timeline':
        return <IntelligenceTimelinePanel data={intelligence} />;
      default:
        return null;
    }
  };

  const allExpanded = INTELLIGENCE_SECTION_ORDER.every((s) => expandedSections[s.id]);

  return (
    <div id="afinity-analysis-page" data-ui-v2="true" className="space-y-4 sm:space-y-5 min-w-0">
      {/* Dedicated Flagship Wealth Archive Header & Browser on /snapshots */}
      {isWealthArchiveRoute && (
        <section
          id="afinity-wealth-archive-view"
          className="space-y-4 sm:space-y-5"
        >
          <div className="rounded-3xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] p-5 sm:p-7 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--color-accent-primary-hover)]">
                Historical Ledger · Point-in-Time Checkpoints
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold font-heading tracking-tight text-[var(--color-text-primary)]">
                Wealth Archive
              </h2>
              <p className="text-sm text-[var(--color-text-muted)] leading-relaxed">
                Browse, compare, and preserve balance-sheet snapshots across time. Archived checkpoints are immutable reference points and never modify your live accounts.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCustomCompareSnapA(null);
                  setCustomCompareSnapB(null);
                  setIsCompareModalOpen(true);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-accent-primary)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Scale className="w-4 h-4" />
                <span>Compare Snapshots</span>
              </button>
              <button
                type="button"
                onClick={() => setIsTakeSnapshotOpen(true)}
                className="af-btn-primary min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>Capture Snapshot</span>
              </button>
            </div>
          </div>

          <Suspense fallback={<SectionLoadingFallback />}>
            <HistoricalMilestonesCard snapshots={snapshots} currentNetWorth={netWorth} />
            <SnapshotBrowser
              snapshots={snapshots}
              onTakeSnapshot={() => setIsTakeSnapshotOpen(true)}
              onCompareTwoSnapshots={handleOpenManualComparison}
              onDeleteSnapshot={deleteSnapshot}
            />
          </Suspense>
        </section>
      )}

      {/* Flagship Financial Intelligence Hero + Global Period + Scope + Insights */}
      {!isWealthArchiveRoute && (
      <IntelligenceHero
        data={intelligence}
        customStart={customStart}
        customEnd={customEnd}
        onPeriodPresetChange={(preset) => {
          setPeriodPreset(preset);
          if (preset !== 'custom') setAnchorDateKey(todayKey);
        }}
        onStepPeriod={handleStepPeriod}
        onJumpCurrent={() => setAnchorDateKey(todayKey)}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        onScopeChange={setReportingScope}
        onTakeSnapshot={() => setIsTakeSnapshotOpen(true)}
        onCompareSnapshots={() => {
          setCustomCompareSnapA(null);
          setCustomCompareSnapB(null);
          setIsCompareModalOpen(true);
        }}
        onExportCsv={handleExportCsv}
        onExportPdf={() => {
          window.dispatchEvent(new CustomEvent('afinity-open-pdf-export', { detail: { category: 'all' } }));
        }}
        onJumpToSection={jumpToSection}
      />
      )}

      {/* Compact Section Jump Strip */}
      {!isWealthArchiveRoute && (
      <nav
        aria-label="Financial Intelligence sections"
        className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 min-w-0"
      >
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] max-w-full min-w-0 flex-1">
          {INTELLIGENCE_SECTION_ORDER.map((sec) => {
            const open = expandedSections[sec.id];
            return (
              <button
                key={sec.id}
                type="button"
                id={`intel-nav-${sec.id}`}
                onClick={() => jumpToSection(sec.id)}
                className={cn(
                  'min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1',
                  open
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)]'
                )}
              >
                <span className="opacity-75">{sec.code}</span>
                <span>{sec.shortLabel}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          id="intel-toggle-all-sections"
          onClick={allExpanded ? handleCollapseAll : handleExpandAll}
          className="af-btn-secondary min-h-[36px] px-3 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer self-end sm:self-auto"
        >
          {allExpanded ? 'Collapse' : 'Expand All'}
        </button>
      </nav>
      )}

      {/* 12 Progressive / Lazily Mounted Intelligence Sections */}
      {!isWealthArchiveRoute && (
      <div className="space-y-3.5 min-w-0">
        {INTELLIGENCE_SECTION_ORDER.map((sec) => {
          const isOpen = expandedSections[sec.id];
          return (
            <section
              key={sec.id}
              id={`intel-section-${sec.id}`}
              aria-labelledby={`intel-heading-${sec.id}`}
              className="af-card rounded-2xl overflow-hidden scroll-mt-20 min-w-0"
            >
              <button
                type="button"
                id={`intel-trigger-${sec.id}`}
                aria-expanded={isOpen}
                aria-controls={`intel-content-${sec.id}`}
                onClick={() => toggleSection(sec.id)}
                className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-heading text-xs font-semibold text-[var(--color-text-muted)] af-tabular-num shrink-0">
                    {sec.code}
                  </span>
                  <h2
                    id={`intel-heading-${sec.id}`}
                    className="font-heading text-sm sm:text-base font-semibold text-[var(--color-text-primary)] truncate"
                  >
                    {sec.label}
                  </h2>
                </div>
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-[var(--color-text-muted)] shrink-0" aria-hidden="true" />
                )}
              </button>

              {isOpen && (
                <div
                  id={`intel-content-${sec.id}`}
                  className="px-4 sm:px-5 pb-5 pt-2 border-t border-[var(--color-divider)] min-w-0"
                >
                  <ErrorBoundary compact fallbackTitle={`${sec.label} unavailable`}>
                    {sec.id === 'overview' ? (
                      renderSectionBody(sec.id)
                    ) : (
                      <Suspense fallback={<SectionLoadingFallback />}>
                        {renderSectionBody(sec.id)}
                      </Suspense>
                    )}
                  </ErrorBoundary>
                </div>
              )}
            </section>
          );
        })}
      </div>
      )}

      {/* Conditionally Lazy-Mounted Modals */}
      <Suspense fallback={null}>
        {isTakeSnapshotOpen && (
          <TakeSnapshotModal
            isOpen={true}
            onClose={() => setIsTakeSnapshotOpen(false)}
            onConfirm={handleSaveSnapshot}
            currentNetWorth={netWorth}
            totalAssets={totalAssets}
            totalLiabilities={totalLiabilities}
          />
        )}
        {isCompareModalOpen && (
          <CompareSnapshotsModal
            isOpen={true}
            onClose={() => setIsCompareModalOpen(false)}
            snapshots={snapshots}
            initialSnapA={customCompareSnapA}
            initialSnapB={customCompareSnapB}
          />
        )}
      </Suspense>

      {/* Theme-Aware Floating Notification Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="af-glass-strong fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border border-[var(--color-border-highlight)] shadow-[var(--card-shadow-elevated)] text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-2 max-w-[92vw]"
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--color-info)] shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};
