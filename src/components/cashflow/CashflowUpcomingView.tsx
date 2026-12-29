import React, { useMemo, useRef, useState } from 'react';
import { Search, RotateCcw, AlertCircle } from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  CashflowTransaction,
  RecurringCommitment,
  ScheduledEventOccurrence,
} from '../../types';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
} from '../../services/recurringCommitmentsService';
import {
  addLocalDays,
  evaluateAggregateFundingSafety,
  formatLocalDateFull,
  getCommitmentHistory,
  getMonthWindowKeys,
  HorizonDisplayMode,
  loadHorizonDisplayMode,
  saveHorizonDisplayMode,
  summarizeHorizonMetrics,
  toLocalDateKey,
  computeNextCommitmentOccurrence,
} from '../../utils/financialHorizon';
import { HorizonHero, HorizonPeriodPreset } from './horizon/HorizonHero';
import { HorizonCalendarPanel } from './horizon/HorizonCalendarPanel';
import { HorizonTimelinePanel } from './horizon/HorizonTimelinePanel';
import { HorizonFundingSafetyPanel } from './horizon/HorizonFundingSafetyPanel';
import {
  CommitmentDetailModal,
  HorizonDossiersPanel,
} from './horizon/HorizonDossiersPanel';
import { cn } from '../../utils/cn';

interface CashflowUpcomingViewProps {
  onRecordExpense?: (occurrence: ScheduledEventOccurrence) => void;
  onRecordIncome?: (occurrence: ScheduledEventOccurrence) => void;
  onRecordTransfer?: (occurrence: ScheduledEventOccurrence) => void;
  onRecordCardPayment?: (occurrence: ScheduledEventOccurrence) => void;
  onRecordInvestment?: (occurrence: ScheduledEventOccurrence) => void;
  onInspectTransaction?: (transaction: CashflowTransaction) => void;
  onOpenManageCommitments?: () => void;
}

type StatusFilter = 'ALL' | 'ACTIONABLE' | 'OVERDUE' | 'RECORDED' | 'SKIPPED';

interface DetailDossierState {
  commitmentId: string;
  name: string;
  type: RecurringCommitment['type'];
  amount: number;
  frequency: RecurringCommitment['frequency'];
  statusLabel: string;
  accountLabel: string;
  nextDateLabel?: string;
  policyNote?: string | null;
  notes?: string;
  isEditableRule?: boolean;
}

export const CashflowUpcomingView: React.FC<CashflowUpcomingViewProps> = ({
  onRecordExpense,
  onRecordIncome,
  onRecordTransfer,
  onRecordCardPayment,
  onRecordInvestment,
  onInspectTransaction,
  onOpenManageCommitments,
}) => {
  const {
    recurringCommitments,
    skippedOccurrences,
    markOccurrenceSkipped,
    unmarkOccurrenceSkipped,
    sips,
    creditCards,
    bankAccounts,
    cashHoldings,
    wallets,
    cashflowTransactions,
  } = useFinancialData();

  const fundingRef = useRef<HTMLDivElement | null>(null);
  const now = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toLocalDateKey(now), [now]);

  // Persisted 4 Display Modes (sanitized)
  const [displayMode, setDisplayMode] = useState<HorizonDisplayMode>(() =>
    loadHorizonDisplayMode()
  );

  // Period & calendar browsing state (strictly local calendar dates)
  const [periodPreset, setPeriodPreset] = useState<HorizonPeriodPreset>('current_month');
  const [browseMonth, setBrowseMonth] = useState<{ year: number; month: number }>(() => ({
    year: now.getFullYear(),
    month: now.getMonth(),
  }));
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [customStartDate, setCustomStartDate] = useState<string>(
    () => getMonthWindowKeys(now.getFullYear(), now.getMonth()).startDate
  );
  const [customEndDate, setCustomEndDate] = useState<string>(
    () => getMonthWindowKeys(now.getFullYear(), now.getMonth()).endDate
  );

  // Filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Detail modal state (conditionally mounted)
  const [activeDossier, setActiveDossier] = useState<DetailDossierState | null>(null);

  const handleDisplayModeChange = (next: HorizonDisplayMode) => {
    setDisplayMode(next);
    saveHorizonDisplayMode(next);
  };

  const handlePrevMonth = () => {
    setBrowseMonth((prev) => {
      const d = new Date(prev.year, prev.month - 1, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
    if (periodPreset === 'next_30_days' || periodPreset === 'custom') {
      setPeriodPreset('current_month');
    }
  };

  const handleNextMonth = () => {
    setBrowseMonth((prev) => {
      const d = new Date(prev.year, prev.month + 1, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
    if (periodPreset === 'next_30_days' || periodPreset === 'custom') {
      setPeriodPreset('current_month');
    }
  };

  const handleJumpToday = () => {
    setBrowseMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDateKey(todayKey);
    setPeriodPreset('current_month');
  };

  const handlePeriodPresetChange = (preset: HorizonPeriodPreset) => {
    setPeriodPreset(preset);
    if (preset === 'current_month') {
      setBrowseMonth({ year: now.getFullYear(), month: now.getMonth() });
    } else if (preset === 'next_month') {
      const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      setBrowseMonth({ year: next.getFullYear(), month: next.getMonth() });
    }
  };

  // Effective date window (local calendar semantics — zero UTC shift)
  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (displayMode === 'calendar' || periodPreset === 'current_month' || periodPreset === 'next_month') {
      const win = getMonthWindowKeys(browseMonth.year, browseMonth.month);
      return {
        startDate: win.startDate,
        endDate: win.endDate,
        periodLabel: win.label,
      };
    }

    if (periodPreset === 'next_30_days') {
      const end = addLocalDays(todayKey, 30);
      return {
        startDate: todayKey,
        endDate: end,
        periodLabel: `Next 30 Days (${formatLocalDateFull(todayKey)} – ${formatLocalDateFull(end)})`,
      };
    }

    const safeStart = customStartDate || getMonthWindowKeys(now.getFullYear(), now.getMonth()).startDate;
    const safeEnd = customEndDate && customEndDate >= safeStart ? customEndDate : addLocalDays(safeStart, 30);
    return {
      startDate: safeStart,
      endDate: safeEnd,
      periodLabel: `${formatLocalDateFull(safeStart)} – ${formatLocalDateFull(safeEnd)}`,
    };
  }, [displayMode, periodPreset, browseMonth, todayKey, customStartDate, customEndDate, now]);

  const effectiveCommitments = useMemo(
    () => getEffectiveRecurringCommitments({ recurringCommitments } as any),
    [recurringCommitments]
  );

  // Authoritative scheduled occurrence generation (O(N) pre-indexed)
  const occurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    return generateScheduledOccurrences({
      commitments: effectiveCommitments,
      sips: sips || [],
      creditCards: creditCards || [],
      bankAccounts: bankAccounts || [],
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      startDate,
      endDate,
      refDate: now,
    });
  }, [
    effectiveCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    startDate,
    endDate,
    now,
  ]);

  const metrics = useMemo(
    () => summarizeHorizonMetrics(occurrences, todayKey),
    [occurrences, todayKey]
  );

  // Authoritative aggregate funding safety (zero double counting, excludes expected income)
  const fundingReport = useMemo(
    () =>
      evaluateAggregateFundingSafety({
        occurrences,
        bankAccounts: bankAccounts || [],
        cashHoldings: cashHoldings || [],
        wallets: wallets || [],
        creditCards: creditCards || [],
        sips: sips || [],
        refDate: now,
      }),
    [occurrences, bankAccounts, cashHoldings, wallets, creditCards, sips, now]
  );

  // Filtered Occurrences
  const filteredOccurrences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return occurrences.filter((item) => {
      if (statusFilter === 'ACTIONABLE' && (item.status === 'RECORDED' || item.status === 'SKIPPED')) {
        return false;
      }
      if (statusFilter === 'OVERDUE' && !item.isOverdue) {
        return false;
      }
      if (statusFilter === 'RECORDED' && item.status !== 'RECORDED') {
        return false;
      }
      if (statusFilter === 'SKIPPED' && item.status !== 'SKIPPED') {
        return false;
      }
      if (typeFilter !== 'ALL' && item.type !== typeFilter) {
        return false;
      }
      if (q) {
        const hay = `${item.name} ${item.sourceName || ''} ${item.destinationName || ''} ${item.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [occurrences, statusFilter, typeFilter, searchQuery]);

  const activeFilterCount =
    (statusFilter !== 'ALL' ? 1 : 0) + (typeFilter !== 'ALL' ? 1 : 0) + (searchQuery.trim() ? 1 : 0);

  const handleResetFilters = () => {
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setSearchQuery('');
  };

  // Action Dispatchers (preserve occurrence IDs & duplicate checks in CashflowPage)
  const handleRecord = (occ: ScheduledEventOccurrence) => {
    if (occ.type === 'INCOME') onRecordIncome?.(occ);
    else if (occ.type === 'TRANSFER') onRecordTransfer?.(occ);
    else if (occ.type === 'CARD_PAYMENT') onRecordCardPayment?.(occ);
    else if (occ.type === 'SIP') onRecordInvestment?.(occ);
    else onRecordExpense?.(occ);
  };

  const handleSkip = async (occ: ScheduledEventOccurrence) => {
    setActionError(null);
    try {
      await markOccurrenceSkipped(occ.id, 'Skipped via Financial Horizon');
    } catch (err: any) {
      setActionError(err?.message || 'Could not skip this occurrence.');
    }
  };

  const handleUnskip = async (occ: ScheduledEventOccurrence) => {
    setActionError(null);
    try {
      await unmarkOccurrenceSkipped(occ.id);
    } catch (err: any) {
      setActionError(err?.message || 'Could not restore this occurrence.');
    }
  };

  const handleInspectOccurrenceTx = (occ: ScheduledEventOccurrence) => {
    if (!occ.linkedTransactionId) return;
    const tx = (cashflowTransactions || []).find((t) => t.id === occ.linkedTransactionId);
    if (tx) onInspectTransaction?.(tx);
  };

  const handleOpenOccurrenceDetails = (occ: ScheduledEventOccurrence) => {
    const matchedRule = effectiveCommitments.find((c) => c.id === occ.commitmentId);
    const nextInfo = matchedRule
      ? computeNextCommitmentOccurrence(
          {
            frequency: matchedRule.frequency || 'MONTHLY',
            dayOfMonth: matchedRule.dayOfMonth,
            startDate: matchedRule.startDate,
          },
          now
        )
      : null;

    setActiveDossier({
      commitmentId: occ.commitmentId,
      name: occ.name,
      type: occ.type,
      amount: occ.amount,
      frequency: occ.frequency || 'MONTHLY',
      statusLabel:
        occ.status === 'RECORDED'
          ? 'Recorded'
          : occ.status === 'SKIPPED'
          ? 'Skipped'
          : occ.isOverdue
          ? 'Overdue'
          : 'Scheduled',
      accountLabel:
        occ.type === 'INCOME'
          ? occ.destinationName || 'Unassigned account'
          : occ.type === 'TRANSFER'
          ? `${occ.sourceName || 'Unassigned'} → ${occ.destinationName || 'Unassigned'}`
          : occ.sourceName || 'Unassigned account',
      nextDateLabel: nextInfo?.formattedDate || formatLocalDateFull(occ.date),
      policyNote: nextInfo?.policyNote,
      notes: occ.notes,
      isEditableRule: Boolean(matchedRule),
    });
  };

  const activeDossierHistory = useMemo(() => {
    if (!activeDossier) return [];
    return getCommitmentHistory({
      commitmentId: activeDossier.commitmentId,
      cashflowTransactions: cashflowTransactions || [],
      skippedOccurrences: skippedOccurrences || {},
      windowOccurrences: occurrences,
    });
  }, [activeDossier, cashflowTransactions, skippedOccurrences, occurrences]);

  const handleScrollToFunding = () => {
    if (displayMode === 'ledger') {
      handleDisplayModeChange('horizon');
    }
    setTimeout(() => {
      fundingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const statusTabs: Array<{ key: StatusFilter; label: string; count: number }> = [
    { key: 'ALL', label: 'All', count: metrics.totalCount },
    { key: 'ACTIONABLE', label: 'Pending', count: metrics.pendingCount },
    { key: 'OVERDUE', label: 'Overdue', count: metrics.overdueCount },
    { key: 'RECORDED', label: 'Recorded', count: metrics.recordedCount },
    { key: 'SKIPPED', label: 'Skipped', count: metrics.skippedCount },
  ];

  return (
    <div id="financial-horizon-root" data-ui-v2="true" className="space-y-5 min-w-0">
      {/* 1. Signature Editorial Horizon Hero + 4 Display Mode Switcher */}
      <HorizonHero
        metrics={metrics}
        fundingReport={fundingReport}
        displayMode={displayMode}
        onDisplayModeChange={handleDisplayModeChange}
        periodPreset={periodPreset}
        periodLabel={periodLabel}
        onPeriodPresetChange={handlePeriodPresetChange}
        onPrevMonth={handlePrevMonth}
        onNextMonth={handleNextMonth}
        onJumpToday={handleJumpToday}
        customStartDate={customStartDate}
        customEndDate={customEndDate}
        onCustomStartChange={setCustomStartDate}
        onCustomEndChange={setCustomEndDate}
        onOpenManageCommitments={onOpenManageCommitments}
        onScrollToFunding={handleScrollToFunding}
      />

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl border text-xs flex items-center gap-2"
          style={{
            backgroundColor: 'var(--color-negative-soft)',
            borderColor: 'var(--color-negative-border)',
            color: 'var(--color-negative)',
          }}
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 2. Search & Filter Bar (hidden only in Commitment Ledger mode) */}
      {displayMode !== 'ledger' && (
        <div className="af-card rounded-2xl p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer af-tabular-num',
                    active
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {tab.label} ({tab.count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
            <select
              aria-label="Filter by commitment type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="min-h-[38px] max-w-full px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
            >
              <option value="ALL">All Types</option>
              <option value="EXPENSE">Bills &amp; Expenses</option>
              <option value="CARD_PAYMENT">Card Repayments</option>
              <option value="SIP">SIP Mandates</option>
              <option value="INCOME">Expected Income</option>
              <option value="TRANSFER">Transfers</option>
            </select>

            <div className="relative flex-1 min-w-0 sm:w-52">
              <Search
                className="w-3.5 h-3.5 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search commitments..."
                aria-label="Search commitments"
                className="w-full min-h-[38px] pl-8 pr-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="af-btn-secondary min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. Active Flagship Display Mode */}
      {displayMode === 'horizon' && (
        <div className="space-y-5">
          <HorizonCalendarPanel
            year={browseMonth.year}
            monthIndex={browseMonth.month}
            occurrences={filteredOccurrences}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onJumpToday={handleJumpToday}
            onRecord={handleRecord}
            onSkip={handleSkip}
            onUnskip={handleUnskip}
            onInspectTransaction={handleInspectOccurrenceTx}
            onOpenDetails={handleOpenOccurrenceDetails}
          />
          <HorizonTimelinePanel
            occurrences={filteredOccurrences}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            showWeeklyStrip={false}
            onRecord={handleRecord}
            onSkip={handleSkip}
            onUnskip={handleUnskip}
            onInspectTransaction={handleInspectOccurrenceTx}
            onOpenDetails={handleOpenOccurrenceDetails}
          />
          <div ref={fundingRef}>
            <HorizonFundingSafetyPanel report={fundingReport} />
          </div>
        </div>
      )}

      {displayMode === 'calendar' && (
        <div className="space-y-5">
          <HorizonCalendarPanel
            year={browseMonth.year}
            monthIndex={browseMonth.month}
            occurrences={filteredOccurrences}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onJumpToday={handleJumpToday}
            onRecord={handleRecord}
            onSkip={handleSkip}
            onUnskip={handleUnskip}
            onInspectTransaction={handleInspectOccurrenceTx}
            onOpenDetails={handleOpenOccurrenceDetails}
          />
          <div ref={fundingRef}>
            <HorizonFundingSafetyPanel report={fundingReport} />
          </div>
        </div>
      )}

      {displayMode === 'agenda' && (
        <div className="space-y-5">
          <HorizonTimelinePanel
            occurrences={filteredOccurrences}
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDate={setSelectedDateKey}
            showWeeklyStrip
            onRecord={handleRecord}
            onSkip={handleSkip}
            onUnskip={handleUnskip}
            onInspectTransaction={handleInspectOccurrenceTx}
            onOpenDetails={handleOpenOccurrenceDetails}
          />
          <div ref={fundingRef}>
            <HorizonFundingSafetyPanel report={fundingReport} />
          </div>
        </div>
      )}

      {displayMode === 'ledger' && (
        <div className="space-y-5">
          <HorizonDossiersPanel
            commitments={effectiveCommitments}
            sips={sips || []}
            creditCards={creditCards || []}
            refDate={now}
            onOpenManageCommitments={onOpenManageCommitments}
            onSelectDossier={(d) => setActiveDossier(d)}
          />
          <div ref={fundingRef}>
            <HorizonFundingSafetyPanel report={fundingReport} />
          </div>
        </div>
      )}

      {/* Conditionally Mounted Commitment Detail Modal with real occurrence history */}
      {Boolean(activeDossier) && (
        <CommitmentDetailModal
          isOpen={Boolean(activeDossier)}
          onClose={() => setActiveDossier(null)}
          dossier={activeDossier}
          history={activeDossierHistory}
          onInspectTransaction={onInspectTransaction}
          onOpenManageRules={onOpenManageCommitments}
        />
      )}
    </div>
  );
};
