import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  TrendingDown,
  TrendingUp,
  ArrowLeftRight,
  CreditCard as CreditCardIcon,
  Coins,
  Building2,
  Wallet,
  Banknote,
  Search,
  Filter,
  Layers,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  Sparkles,
  Settings2,
  RotateCcw,
  Check,
  X,
  FileText,
  ExternalLink,
  Info,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  ScheduledEventOccurrence,
  RecurringCommitmentType,
  ScheduledOccurrenceStatus,
  CashflowTransaction,
} from '../../types';
import {
  generateScheduledOccurrences,
  getEffectiveRecurringCommitments,
} from '../../services/recurringCommitmentsService';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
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

type PeriodPreset = 'current_month' | 'next_month' | 'next_30_days' | 'custom';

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
    cashflowTransactions,
  } = useFinancialData();

  const now = useMemo(() => new Date(), []);

  // Period State
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>('current_month');
  const [currentBrowseDate, setCurrentBrowseDate] = useState<Date>(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [customStartDate, setCustomStartDate] = useState<string>(() => {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  });
  const [customEndDate, setCustomEndDate] = useState<string>(() => {
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-${String(lastDay).padStart(2, '0')}`;
  });

  // Filters
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIONABLE' | 'RECORDED' | 'SKIPPED'>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Calculate effective start and end dates
  const { startDate, endDate, periodLabel } = useMemo(() => {
    if (periodPreset === 'current_month') {
      const y = now.getFullYear();
      const m = now.getMonth();
      const lastDay = new Date(y, m + 1, 0).getDate();
      const mm = String(m + 1).padStart(2, '0');
      const monthName = now.toLocaleString('default', { month: 'long', year: 'numeric' });
      return {
        startDate: `${y}-${mm}-01`,
        endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
        periodLabel: `Current Month (${monthName})`,
      };
    }

    if (periodPreset === 'next_month') {
      const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      const y = nextMonthDate.getFullYear();
      const m = nextMonthDate.getMonth();
      const lastDay = new Date(y, m + 1, 0).getDate();
      const mm = String(m + 1).padStart(2, '0');
      const monthName = nextMonthDate.toLocaleString('default', { month: 'long', year: 'numeric' });
      return {
        startDate: `${y}-${mm}-01`,
        endDate: `${y}-${mm}-${String(lastDay).padStart(2, '0')}`,
        periodLabel: `Next Month (${monthName})`,
      };
    }

    if (periodPreset === 'next_30_days') {
      const start = now.toISOString().split('T')[0];
      const thirtyDaysLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const end = thirtyDaysLater.toISOString().split('T')[0];
      return {
        startDate: start,
        endDate: end,
        periodLabel: 'Next 30 Days Timeline',
      };
    }

    // Custom
    return {
      startDate: customStartDate || `${now.getFullYear()}-01-01`,
      endDate: customEndDate || `${now.getFullYear()}-12-31`,
      periodLabel: `Custom Range (${customStartDate} to ${customEndDate})`,
    };
  }, [periodPreset, now, customStartDate, customEndDate]);

  // Generate concrete scheduled occurrences
  const occurrences = useMemo<ScheduledEventOccurrence[]>(() => {
    const commitments = getEffectiveRecurringCommitments({ recurringCommitments } as any);
    return generateScheduledOccurrences({
      commitments,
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
    recurringCommitments,
    sips,
    creditCards,
    bankAccounts,
    cashflowTransactions,
    skippedOccurrences,
    startDate,
    endDate,
    now,
  ]);

  // Aggregate Expected Metrics (Non-recorded vs Recorded)
  const metrics = useMemo(() => {
    let expectedInflows = 0;
    let expectedOutflows = 0;
    let recordedInflows = 0;
    let recordedOutflows = 0;
    let dueCount = 0;
    let upcomingCount = 0;
    let recordedCount = 0;
    let skippedCount = 0;

    occurrences.forEach((occ) => {
      const amt = Number(occ.amount || 0);

      if (occ.status === 'RECORDED') {
        recordedCount += 1;
        if (occ.type === 'INCOME') recordedInflows += amt;
        else if (occ.type === 'EXPENSE' || occ.type === 'SIP') recordedOutflows += amt;
      } else if (occ.status === 'SKIPPED') {
        skippedCount += 1;
      } else {
        // UPCOMING or DUE
        if (occ.isDue) dueCount += 1;
        else upcomingCount += 1;

        if (occ.type === 'INCOME') {
          expectedInflows += amt;
        } else if (occ.type === 'EXPENSE' || occ.type === 'SIP' || occ.type === 'CARD_PAYMENT') {
          expectedOutflows += amt;
        } else if (occ.type === 'TRANSFER') {
          // Internal transfers are balance-neutral movements
        }
      }
    });

    const netExpectedCashflow = expectedInflows - expectedOutflows;

    return {
      expectedInflows,
      expectedOutflows,
      netExpectedCashflow,
      recordedInflows,
      recordedOutflows,
      dueCount,
      upcomingCount,
      recordedCount,
      skippedCount,
      totalCount: occurrences.length,
    };
  }, [occurrences]);

  // Filtered Occurrences
  const filteredOccurrences = useMemo(() => {
    return occurrences.filter((item) => {
      // Status filter
      if (statusFilter === 'ACTIONABLE' && (item.status === 'RECORDED' || item.status === 'SKIPPED')) {
        return false;
      }
      if (statusFilter === 'RECORDED' && item.status !== 'RECORDED') {
        return false;
      }
      if (statusFilter === 'SKIPPED' && item.status !== 'SKIPPED') {
        return false;
      }

      // Type filter
      if (typeFilter !== 'ALL' && item.type !== typeFilter) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.name.toLowerCase().includes(q);
        const matchSource = (item.sourceName || '').toLowerCase().includes(q);
        const matchDest = (item.destinationName || '').toLowerCase().includes(q);
        const matchCat = (item.categoryName || '').toLowerCase().includes(q);
        if (!matchName && !matchSource && !matchDest && !matchCat) return false;
      }

      return true;
    });
  }, [occurrences, statusFilter, typeFilter, searchQuery]);

  // Action Dispatchers
  const handleRecord = (occ: ScheduledEventOccurrence) => {
    if (occ.type === 'INCOME') {
      onRecordIncome?.(occ);
    } else if (occ.type === 'TRANSFER') {
      onRecordTransfer?.(occ);
    } else if (occ.type === 'CARD_PAYMENT') {
      onRecordCardPayment?.(occ);
    } else if (occ.type === 'SIP') {
      onRecordInvestment?.(occ);
    } else {
      // EXPENSE
      onRecordExpense?.(occ);
    }
  };

  const handleSkip = async (occ: ScheduledEventOccurrence) => {
    try {
      await markOccurrenceSkipped(occ.id, 'User skipped via Upcoming view');
    } catch (err) {
      console.error('Failed to skip occurrence:', err);
    }
  };

  const handleUnskip = async (occ: ScheduledEventOccurrence) => {
    try {
      await unmarkOccurrenceSkipped(occ.id);
    } catch (err) {
      console.error('Failed to unskip occurrence:', err);
    }
  };

  const handleInspect = (occ: ScheduledEventOccurrence) => {
    if (!occ.linkedTransactionId) return;
    const tx = (cashflowTransactions || []).find((t) => t.id === occ.linkedTransactionId);
    if (tx) {
      onInspectTransaction?.(tx);
    }
  };

  const getTypeIcon = (type: RecurringCommitmentType) => {
    switch (type) {
      case 'INCOME':
        return <TrendingUp className="w-4 h-4 text-emerald-400" />;
      case 'EXPENSE':
        return <TrendingDown className="w-4 h-4 text-rose-400" />;
      case 'TRANSFER':
        return <ArrowLeftRight className="w-4 h-4 text-purple-400" />;
      case 'CARD_PAYMENT':
        return <CreditCardIcon className="w-4 h-4 text-blue-400" />;
      case 'SIP':
        return <Coins className="w-4 h-4 text-cyan-400" />;
      default:
        return <Calendar className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Period Control Panel */}
      <div className="bg-slate-850/80 rounded-2xl border border-slate-700/80 p-5 shadow-lg backdrop-blur-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                Scheduled Commitments & Recurring
              </span>
              <span className="text-xs text-slate-400">
                {periodLabel}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-heading text-white tracking-tight mt-1">
              Upcoming Cashflow Queue
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>Predictable inflows & outflows based on recurring commitments, SIP mandates & card statements.</span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                <ShieldCheck className="w-3 h-3" /> Expected ≠ Actual (₹0 Balance Impact)
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              id="manage-recurring-rules-btn"
              onClick={onOpenManageCommitments}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer shadow-sm"
            >
              <Settings2 className="w-4 h-4 text-cyan-400" />
              <span>Manage Rules</span>
            </button>
          </div>
        </div>

        {/* Period Preset Switcher */}
        <div className="mt-5 pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800 overflow-x-auto">
            <button
              type="button"
              onClick={() => setPeriodPreset('current_month')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                periodPreset === 'current_month'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )}
            >
              Current Month
            </button>
            <button
              type="button"
              onClick={() => setPeriodPreset('next_month')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                periodPreset === 'next_month'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )}
            >
              Next Month
            </button>
            <button
              type="button"
              onClick={() => setPeriodPreset('next_30_days')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                periodPreset === 'next_30_days'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )}
            >
              Next 30 Days
            </button>
            <button
              type="button"
              onClick={() => setPeriodPreset('custom')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                periodPreset === 'custom'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )}
            >
              Custom Range
            </button>
          </div>

          {periodPreset === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
              <span className="text-slate-500 text-xs">to</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
              />
            </div>
          )}
        </div>
      </div>

      {/* 2. Top Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Expected Inflows */}
        <div className="bg-slate-850/80 rounded-2xl border border-slate-700/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Expected Inflows</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-emerald-400">
            +₹{formatRupee(metrics.expectedInflows)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Upcoming Income</span>
            {metrics.recordedInflows > 0 && (
              <span className="text-emerald-500 font-medium">
                (Recorded: ₹{formatRupee(metrics.recordedInflows)})
              </span>
            )}
          </div>
        </div>

        {/* Expected Outflows */}
        <div className="bg-slate-850/80 rounded-2xl border border-slate-700/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Expected Outflows</span>
            <div className="w-7 h-7 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <TrendingDown className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-white">
            ₹{formatRupee(metrics.expectedOutflows)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Expenses, SIPs & Dues</span>
            {metrics.recordedOutflows > 0 && (
              <span className="text-slate-400">
                (Recorded: ₹{formatRupee(metrics.recordedOutflows)})
              </span>
            )}
          </div>
        </div>

        {/* Net Expected Cashflow */}
        <div className="bg-slate-850/80 rounded-2xl border border-slate-700/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Net Expected Cashflow</span>
            <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Coins className="w-3.5 h-3.5" />
            </div>
          </div>
          <div
            className={cn(
              'mt-2 text-2xl font-bold font-mono',
              metrics.netExpectedCashflow >= 0 ? 'text-cyan-400' : 'text-amber-400'
            )}
          >
            {metrics.netExpectedCashflow >= 0 ? '+' : ''}₹{formatRupee(metrics.netExpectedCashflow)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {metrics.netExpectedCashflow >= 0 ? 'Projected Surplus' : 'Projected Deficit'}
          </div>
        </div>

        {/* Action Status Overview */}
        <div className="bg-slate-850/80 rounded-2xl border border-slate-700/80 p-4 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Queue Status</span>
            <div className="w-7 h-7 rounded-lg bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {metrics.dueCount + metrics.upcomingCount}
            </span>
            <span className="text-xs text-slate-400">Pending</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-2">
            {metrics.dueCount > 0 && (
              <span className="text-amber-400 font-semibold">{metrics.dueCount} Due</span>
            )}
            <span className="text-emerald-400">{metrics.recordedCount} Recorded</span>
            {metrics.skippedCount > 0 && <span>{metrics.skippedCount} Skipped</span>}
          </div>
        </div>
      </div>

      {/* 3. Filters & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-900/60 p-3.5 rounded-2xl border border-slate-800">
        {/* Status Filter */}
        <div className="flex items-center gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'ALL'
                ? 'bg-slate-800 text-white font-semibold shadow-sm'
                : 'text-slate-400 hover:text-white'
            )}
          >
            All ({occurrences.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('ACTIONABLE')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'ACTIONABLE'
                ? 'bg-amber-500/20 text-amber-300 font-semibold border border-amber-500/30'
                : 'text-slate-400 hover:text-white'
            )}
          >
            Due & Upcoming ({metrics.dueCount + metrics.upcomingCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('RECORDED')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'RECORDED'
                ? 'bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30'
                : 'text-slate-400 hover:text-white'
            )}
          >
            Recorded ({metrics.recordedCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('SKIPPED')}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
              statusFilter === 'SKIPPED'
                ? 'bg-slate-700 text-slate-200 font-semibold'
                : 'text-slate-400 hover:text-white'
            )}
          >
            Skipped ({metrics.skippedCount})
          </button>
        </div>

        {/* Right side: Type selector & Search */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-850 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Types</option>
            <option value="INCOME">Income</option>
            <option value="EXPENSE">Expense</option>
            <option value="CARD_PAYMENT">Card Payment</option>
            <option value="SIP">SIP / Investment</option>
            <option value="TRANSFER">Transfer</option>
          </select>

          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search commitment..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-850 border border-slate-700 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>
      </div>

      {/* 4. Scheduled Occurrences List */}
      {filteredOccurrences.length === 0 ? (
        <div className="text-center py-16 px-4 bg-slate-850/40 rounded-2xl border border-dashed border-slate-800">
          <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-300">No scheduled events in this period</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
            Try adjusting your period filter or create a new recurring rule for salary, rent, or bill payments.
          </p>
          <button
            type="button"
            onClick={onOpenManageCommitments}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-950/30 transition-all cursor-pointer inline-flex items-center gap-1.5"
          >
            <Settings2 className="w-4 h-4" />
            <span>Configure Recurring Commitments</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOccurrences.map((occ) => {
            const isRecorded = occ.status === 'RECORDED';
            const isSkipped = occ.status === 'SKIPPED';
            const isDue = occ.status === 'DUE';
            const isUpcoming = occ.status === 'UPCOMING';

            return (
              <div
                key={occ.id}
                className={cn(
                  'p-4 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4',
                  isRecorded
                    ? 'bg-slate-900/40 border-slate-800/60 opacity-85'
                    : isSkipped
                    ? 'bg-slate-900/30 border-slate-800/40 opacity-60'
                    : isDue
                    ? 'bg-gradient-to-r from-amber-950/20 via-slate-850/80 to-slate-850/80 border-amber-600/40 shadow-sm'
                    : 'bg-slate-850/80 border-slate-700/80 hover:border-slate-600'
                )}
              >
                {/* Left: Icon & Details */}
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border mt-0.5 shadow-sm',
                      occ.type === 'INCOME'
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                        : occ.type === 'TRANSFER'
                        ? 'bg-purple-500/10 border-purple-500/30 text-purple-400'
                        : occ.type === 'CARD_PAYMENT'
                        ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                        : occ.type === 'SIP'
                        ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                    )}
                  >
                    {getTypeIcon(occ.type)}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm sm:text-base text-white">{occ.name}</span>

                      {/* Type Badge */}
                      <span
                        className={cn(
                          'text-[10px] font-bold px-2 py-0.5 rounded tracking-wide uppercase',
                          occ.type === 'INCOME'
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                            : occ.type === 'TRANSFER'
                            ? 'bg-purple-500/15 text-purple-300 border border-purple-500/20'
                            : occ.type === 'CARD_PAYMENT'
                            ? 'bg-blue-500/15 text-blue-300 border border-blue-500/20'
                            : occ.type === 'SIP'
                            ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/20'
                            : 'bg-rose-500/15 text-rose-300 border border-rose-500/20'
                        )}
                      >
                        {occ.type === 'CARD_PAYMENT' ? 'CARD PAYMENT' : occ.type}
                      </span>

                      {/* Status Badge */}
                      {isRecorded && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                          <CheckCircle2 className="w-3 h-3" /> RECORDED
                        </span>
                      )}
                      {isSkipped && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                          SKIPPED
                        </span>
                      )}
                      {isDue && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
                          <AlertTriangle className="w-3 h-3" /> {occ.relativeLabel}
                        </span>
                      )}
                      {isUpcoming && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/10 text-cyan-300 border border-blue-500/20">
                          {occ.relativeLabel}
                        </span>
                      )}
                    </div>

                    {/* Metadata line */}
                    <div className="flex items-center gap-3 text-xs text-slate-400 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 text-slate-300">
                        <Calendar className="w-3 h-3 text-cyan-400" />
                        {formatFinancialDate(occ.date)}
                      </span>

                      {occ.frequency && (
                        <span className="text-slate-400">
                          • {occ.frequency}
                        </span>
                      )}

                      {occ.categoryName && (
                        <span className="text-slate-400">
                          • {occ.categoryName} {occ.subcategoryName ? `› ${occ.subcategoryName}` : ''}
                        </span>
                      )}

                      {occ.sourceName && (
                        <span className="text-slate-400">
                          • Source: <span className="text-slate-300">{occ.sourceName}</span>
                        </span>
                      )}

                      {occ.destinationName && (
                        <span className="text-slate-400">
                          • Destination: <span className="text-slate-300">{occ.destinationName}</span>
                        </span>
                      )}
                    </div>

                    {occ.notes && (
                      <p className="text-[11px] text-slate-500 mt-1 italic">
                        "{occ.notes}"
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Amount & Action buttons */}
                <div className="flex items-center justify-between md:justify-end gap-4 shrink-0 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800">
                  <div className="text-left md:text-right">
                    <div
                      className={cn(
                        'text-base sm:text-lg font-bold font-mono',
                        occ.type === 'INCOME' ? 'text-emerald-400' : 'text-white'
                      )}
                    >
                      {occ.type === 'INCOME' ? '+' : ''}₹{formatRupee(occ.amount)}
                    </div>
                    <div className="text-[10px] text-slate-500 uppercase tracking-wider">
                      {isRecorded ? 'Recorded into Cashflow' : 'Expected Amount'}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {/* Action buttons based on status */}
                    {!isRecorded && !isSkipped && (
                      <>
                        <button
                          type="button"
                          id={`record-occ-btn-${occ.id}`}
                          onClick={() => handleRecord(occ)}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-xl text-xs font-bold shadow-md shadow-cyan-950/40 transition-all cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Record Now</span>
                        </button>
                        <button
                          type="button"
                          title="Skip this month"
                          onClick={() => handleSkip(occ)}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                        >
                          Skip
                        </button>
                      </>
                    )}

                    {isSkipped && (
                      <button
                        type="button"
                        onClick={() => handleUnskip(occ)}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Unskip</span>
                      </button>
                    )}

                    {isRecorded && occ.linkedTransactionId && (
                      <button
                        type="button"
                        onClick={() => handleInspect(occ)}
                        className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        <span>View Audit</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
