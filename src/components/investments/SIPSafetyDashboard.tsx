import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Landmark,
  RefreshCw,
  Plus,
  Search,
  PieChart as PieChartIcon,
  LayoutGrid,
  Clock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { SIPRecord, SIPSafetyReport, BankAccount } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { SIPCard } from './SIPCard';
import { UpcomingPaymentRisksSection } from './UpcomingPaymentRisksSection';
import { UpcomingSIPTimeline } from './UpcomingSIPTimeline';
import { SIPAnalyticsBreakdown } from './SIPAnalyticsBreakdown';
import { formatRupee } from '../../utils/formatters';
import {
  SIPDisplayMode,
  loadSIPDisplayMode,
  saveSIPDisplayMode,
} from '../../utils/ipoSipDisplayPrefs';
import { cn } from '../../utils/cn';

interface SIPSafetyDashboardProps {
  sips: SIPRecord[];
  safetyReport: SIPSafetyReport | null;
  bankAccounts: BankAccount[];
  onAddSIP: () => void;
  onEditSIP: (sip: SIPRecord) => void;
  onToggleSIPStatus: (sip: SIPRecord) => void;
  onDeleteSIP: (sip: SIPRecord) => void;
  onViewDetailsSIP?: (sip: SIPRecord) => void;
  onRefreshSafety: () => void;
  onTransferFunds?: (bankId?: string) => void;
  onRecordSIPContribution?: (sip: SIPRecord) => void;
}

type SIPFilterStatus = 'all' | 'active' | 'stopped' | 'at_risk';

export const SIPSafetyDashboard: React.FC<SIPSafetyDashboardProps> = ({
  sips,
  safetyReport,
  bankAccounts,
  onAddSIP,
  onEditSIP,
  onToggleSIPStatus,
  onDeleteSIP,
  onViewDetailsSIP,
  onRefreshSafety,
  onTransferFunds,
  onRecordSIPContribution,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<SIPFilterStatus>('all');
  const [activeSubView, setActiveSubView] = useState<SIPDisplayMode>(() => loadSIPDisplayMode());
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleSubViewChange = (mode: SIPDisplayMode) => {
    setActiveSubView(mode);
    saveSIPDisplayMode(mode);
  };

  const handleManualCheck = async () => {
    setIsRefreshing(true);
    try {
      await onRefreshSafety();
    } finally {
      setTimeout(() => setIsRefreshing(false), 400);
    }
  };

  const activeSIPs = useMemo(() => sips.filter((s) => s.sipStatus === 'active'), [sips]);
  const stoppedSIPs = useMemo(() => sips.filter((s) => s.sipStatus === 'stopped'), [sips]);

  const totalMonthlyCommitment = useMemo(() => {
    return activeSIPs.reduce((sum, s) => {
      if (s.frequency === 'quarterly') return sum + s.amount / 3;
      if (s.frequency === 'weekly') return sum + s.amount * 4.33;
      return sum + s.amount;
    }, 0);
  }, [activeSIPs]);

  const evaluationMap = useMemo(() => {
    const map = new Map<string, any>();
    const list = safetyReport?.sipEvaluations || safetyReport?.evaluations;
    if (list && Array.isArray(list)) {
      list.forEach((ev) => map.set(ev.sipId, ev));
    }
    return map;
  }, [safetyReport]);

  const nextUpcomingEval = useMemo(() => {
    const activeEvals = Array.from(evaluationMap.values()).filter((ev) => !ev.isStopped);
    activeEvals.sort((a, b) => (a.daysUntil ?? 999) - (b.daysUntil ?? 999));
    return activeEvals[0] || null;
  }, [evaluationMap]);

  const atRiskCount = useMemo(() => {
    return activeSIPs.filter((s) => {
      const ev = evaluationMap.get(s.id);
      return (
        ev?.safetyStatus === 'AT_RISK' ||
        ev?.safetyStatus === 'CRITICAL_INSUFFICIENT' ||
        ev?.safetyStatus === 'NO_BANK_LINKED'
      );
    }).length;
  }, [activeSIPs, evaluationMap]);

  const filteredSIPs = useMemo(() => {
    return sips
      .filter((s) => {
        if (statusFilter === 'active' && s.sipStatus !== 'active') return false;
        if (statusFilter === 'stopped' && s.sipStatus !== 'stopped') return false;
        if (statusFilter === 'at_risk') {
          if (s.sipStatus !== 'active') return false;
          const ev = evaluationMap.get(s.id);
          if (
            !ev ||
            (ev.safetyStatus !== 'AT_RISK' &&
              ev.safetyStatus !== 'CRITICAL_INSUFFICIENT' &&
              ev.safetyStatus !== 'NO_BANK_LINKED')
          ) {
            return false;
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const matchFund = (s.fundName || '').toLowerCase().includes(q);
          const matchBank = (s.bankName || '').toLowerCase().includes(q);
          const matchPlatform = (s.platform || '').toLowerCase().includes(q);
          const matchFolio = (s.folioNumber || '').toLowerCase().includes(q);
          if (!matchFund && !matchBank && !matchPlatform && !matchFolio) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const evA = evaluationMap.get(a.id);
        const evB = evaluationMap.get(b.id);
        const dateA = evA?.nextDeductionDate || '9999-99-99';
        const dateB = evB?.nextDeductionDate || '9999-99-99';
        return dateA.localeCompare(dateB);
      });
  }, [sips, statusFilter, searchQuery, evaluationMap]);

  const subViews: { id: SIPDisplayMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'planner', label: 'Planner', icon: LayoutGrid },
    { id: 'schedule', label: 'Schedule', icon: Clock },
    { id: 'bank_safety', label: 'Banks', icon: ShieldCheck },
  ];

  return (
    <div id="sip-safety-dashboard" className="space-y-6">
      {/* 1. Calm Private Wealth SIP Planner Hero */}
      <section
        id="sip-planner-hero"
        className="af-hero rounded-2xl p-5 sm:p-6 space-y-5"
        aria-label="SIP Investment Planner summary"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--color-text-dim)] block">
              Recurring Wealth Cadence · Local Tracking Plans
            </span>
            <h2 className="text-2xl sm:text-[26px] font-display font-medium tracking-tight text-[var(--color-text-primary)] leading-tight">
              SIP Investment Planner
            </h2>
            <p className="text-xs text-[var(--color-text-muted)] max-w-xl leading-relaxed">
              Separates scheduled monthly commitments from actual recorded contributions. Plans
              stored here are local records, not bank-verified auto-debit mandates.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              id="btn-toggle-sip-analytics-hero"
              onClick={() => setShowAnalytics((prev) => !prev)}
              className={cn(
                'min-h-[42px] px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer',
                showAnalytics
                  ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)] text-[var(--color-accent-primary-hover)] font-semibold'
                  : 'bg-[var(--color-bg-card)] border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
              <span>{showAnalytics ? 'Hide Mix' : 'Cadence Mix'}</span>
            </button>

            <button
              type="button"
              id="btn-manual-sip-check"
              disabled={isRefreshing}
              onClick={handleManualCheck}
              className="min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isRefreshing && 'animate-spin')} />
              <span>{isRefreshing ? 'Checking…' : 'Check Balances'}</span>
            </button>

            <button
              type="button"
              id="btn-add-sip-hero"
              onClick={onAddSIP}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New SIP Plan</span>
            </button>
          </div>
        </div>

        {/* Serene Editorial Metric Row (visually calmer than IPO's 4-cell terminal grid) */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-4 border-t border-[var(--color-divider)]">
          <div className="space-y-1">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Normalized Monthly Commitment
            </span>
            <MoneyDisplay amount={totalMonthlyCommitment} size="2xl" className="font-medium" />
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums block">
              {activeSIPs.length} active · {stoppedSIPs.length} paused (scheduled only)
            </span>
          </div>

          <div className="space-y-1 sm:border-l sm:border-[var(--color-divider)] sm:pl-5">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Next Scheduled Debit
            </span>
            {nextUpcomingEval ? (
              <>
                <div className="text-lg font-display font-medium text-[var(--color-text-primary)] leading-snug truncate">
                  {nextUpcomingEval.nextDeductionFormatted || nextUpcomingEval.nextDeductionDate}
                </div>
                <span className="text-[11px] text-[var(--color-text-muted)] truncate block tabular-nums">
                  {formatRupee(nextUpcomingEval.amount ?? 0)} · {nextUpcomingEval.fundName}
                </span>
              </>
            ) : (
              <>
                <div className="text-lg font-display font-medium text-[var(--color-text-muted)]">
                  No active debit
                </div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Add or resume a SIP plan
                </span>
              </>
            )}
          </div>

          <div className="space-y-1 sm:border-l sm:border-[var(--color-divider)] sm:pl-5">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Due in Next 7 Days
            </span>
            <MoneyDisplay
              amount={safetyReport?.requiredInNext7Days ?? safetyReport?.totalDueNext7Days ?? 0}
              size="xl"
              colorOverride={atRiskCount > 0 ? 'gold' : undefined}
              className="font-medium"
            />
            <span className="text-[11px] text-[var(--color-text-muted)] block tabular-nums">
              {atRiskCount > 0
                ? `${atRiskCount} active plan${atRiskCount === 1 ? '' : 's'} need review`
                : 'No liquidity shortfall flagged'}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Funding Readiness Queue */}
      <UpcomingPaymentRisksSection
        evaluations={safetyReport?.sipEvaluations || safetyReport?.evaluations || []}
        sips={sips}
        bankAccounts={bankAccounts}
        onTransferFunds={onTransferFunds}
        onRefreshSafety={handleManualCheck}
        onEditSIP={onEditSIP}
        onViewDetailsSIP={onViewDetailsSIP}
      />

      {/* 3. Toggleable Cadence Analytics Breakdown */}
      {showAnalytics && (
        <SIPAnalyticsBreakdown
          sips={sips}
          isExpanded={showAnalytics}
          onToggleExpand={() => setShowAnalytics((prev) => !prev)}
        />
      )}

      {/* 4. Filter, Search & Persisted Display Mode Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 shrink-0">
          {[
            { key: 'all' as const, label: 'All', count: sips.length },
            { key: 'active' as const, label: 'Active', count: activeSIPs.length },
            { key: 'stopped' as const, label: 'Paused', count: stoppedSIPs.length },
            ...(atRiskCount > 0
              ? [{ key: 'at_risk' as const, label: 'Needs Review', count: atRiskCount }]
              : []),
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              id={`filter-sip-${f.key}`}
              onClick={() => setStatusFilter(f.key)}
              className={cn(
                'min-h-[40px] px-3.5 rounded-xl border text-xs font-medium whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0',
                statusFilter === f.key
                  ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-semibold'
                  : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <span>{f.label}</span>
              <span className="tabular-nums text-[11px] opacity-80">{f.count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 lg:max-w-lg">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search scheme, bank, platform, folio…"
              className="w-full pl-9 pr-9 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)]"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear SIP search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="SIP view mode"
            className="inline-flex items-center p-1 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] shrink-0 self-start sm:self-auto"
          >
            {subViews.map((m) => {
              const Icon = m.icon;
              const active = activeSubView === m.id;
              return (
                <button
                  key={m.id}
                  id={`btn-sip-mode-${m.id}`}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSubViewChange(m.id)}
                  className={cn(
                    'min-h-[34px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] font-semibold'
                      : 'text-[var(--color-text-dim)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 5. Subviews */}
      {activeSubView === 'planner' && (
        <div>
          {filteredSIPs.length === 0 ? (
            <div className="af-card rounded-2xl p-10 text-center space-y-3">
              <Calendar className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" />
              <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
                No SIP plans found
              </h3>
              <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                {searchQuery || statusFilter !== 'all'
                  ? 'No recurring SIP matches your current filter or search query.'
                  : 'Create a local SIP schedule to track monthly commitments and check bank readiness.'}
              </p>
              <button
                type="button"
                onClick={onAddSIP}
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create First SIP Plan</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSIPs.map((sip) => (
                <SIPCard
                  key={sip.id}
                  sip={sip}
                  safetyEval={evaluationMap.get(sip.id)}
                  bankAccounts={bankAccounts}
                  onEdit={onEditSIP}
                  onToggleStatus={onToggleSIPStatus}
                  onDelete={onDeleteSIP}
                  onViewDetails={onViewDetailsSIP}
                  onTransferFunds={onTransferFunds}
                  onRecordContribution={onRecordSIPContribution}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeSubView === 'schedule' && (
        <UpcomingSIPTimeline
          evaluations={safetyReport?.sipEvaluations || safetyReport?.evaluations || []}
          onEditSIP={(sipId) => {
            const found = sips.find((s) => s.id === sipId);
            if (found) onEditSIP(found);
          }}
          onToggleSIPStatus={(sipId) => {
            const found = sips.find((s) => s.id === sipId);
            if (found) onToggleSIPStatus(found);
          }}
          onAddSIP={onAddSIP}
          onTransferFunds={onTransferFunds}
        />
      )}

      {activeSubView === 'bank_safety' && (
        <section className="space-y-3" aria-label="Bank-wise SIP liquidity check">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-divider)]">
            <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
              Bank-by-Bank Liquidity Ledger
            </h3>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              Evaluated against local account balances
            </span>
          </div>

          {safetyReport?.bankEvaluations && safetyReport.bankEvaluations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {safetyReport.bankEvaluations.map((be) => {
                const isShort = be.isInsufficient;
                const bankName =
                  be.bankDisplayName || be.bankName || be.accountDisplayName || 'Bank Account';
                const totalDue = be.totalCommittedNext30Days ?? be.totalRequiredAmount ?? 0;
                const sipsList =
                  be.sipsDue ||
                  be.sips?.map((s) => ({ sipId: s.id, fundName: s.fundName, amount: s.amount })) ||
                  [];

                return (
                  <div
                    key={be.bankAccountId}
                    className={cn(
                      'af-card rounded-2xl p-4 space-y-3.5 border',
                      isShort
                        ? 'border-[var(--color-negative-border)]'
                        : 'border-[var(--color-border-subtle)]'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] shrink-0">
                          <Landmark className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                            {bankName}
                          </h4>
                          <span className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                            {be.accountNumberMasked || 'Account linked'}
                          </span>
                        </div>
                      </div>
                      <span
                        className={cn(
                          'px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase tracking-wide shrink-0',
                          isShort
                            ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                            : 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                        )}
                      >
                        {isShort ? 'Deficit' : 'Funded'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 py-2.5 border-t border-b border-[var(--color-divider)] text-xs tabular-nums">
                      <div>
                        <span className="text-[10px] text-[var(--color-text-dim)] block">
                          Balance
                        </span>
                        <span className="font-semibold text-[var(--color-text-primary)]">
                          {formatRupee(be.availableBalance)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--color-text-dim)] block">
                          Due (30d)
                        </span>
                        <span className="font-semibold text-[var(--color-text-secondary)]">
                          {formatRupee(totalDue)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[var(--color-text-dim)] block">
                          {isShort ? 'Shortfall' : 'Surplus'}
                        </span>
                        <span
                          className={cn(
                            'font-semibold',
                            isShort
                              ? 'text-[var(--color-negative)]'
                              : 'text-[var(--color-positive)]'
                          )}
                        >
                          {isShort
                            ? `−${formatRupee(be.shortfall)}`
                            : `+${formatRupee(be.availableBalance - totalDue)}`}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                        Linked Plans ({sipsList.length})
                      </span>
                      {sipsList.map((s) => (
                        <div
                          key={s.sipId}
                          className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-secondary)]"
                        >
                          <span className="truncate">{s.fundName}</span>
                          <span className="tabular-nums shrink-0">{formatRupee(s.amount)}</span>
                        </div>
                      ))}
                    </div>

                    {isShort && onTransferFunds && (
                      <button
                        type="button"
                        onClick={() => onTransferFunds(be.bankAccountId)}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold cursor-pointer"
                      >
                        Transfer Funds to {bankName}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="af-card rounded-2xl p-8 text-center text-xs text-[var(--color-text-muted)]">
              No bank accounts are linked to active SIP plans yet.
            </div>
          )}
        </section>
      )}
    </div>
  );
};
