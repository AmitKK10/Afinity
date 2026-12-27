import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  TrendingUp,
  CreditCard,
  CalendarClock,
  Repeat,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  ArrowRight,
  Smartphone,
  ChevronRight,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';
import {
  findNextUpcomingCommitment,
  calculateWidgetPaymentSafety,
} from '../../services/widgetDataService';
import {
  calculateTotalInvestmentProfitLoss,
  calculateTotalInvestmentValue,
} from '../../services/calculations';
import { cn } from '../../utils/cn';

interface QuickFinancialSnapshotProps {
  className?: string;
  onQuickUpdateClick?: () => void;
  onOpenWidgetCompanion?: () => void;
}

export const QuickFinancialSnapshot: React.FC<QuickFinancialSnapshotProps> = ({
  className,
  onQuickUpdateClick,
  onOpenWidgetCompanion,
}) => {
  const navigate = useNavigate();
  const {
    netWorth,
    totalAssets,
    totalLiabilities,
    bankAccounts,
    creditCards,
    sips,
    investments,
    creditPosition,
    bankPosition,
    sipSafetyReport,
    isSyncing,
    refreshAllData,
  } = useFinancialData();

  const [isMasked, setIsMasked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('afinity_widget_mask') === 'true';
    } catch {
      return false;
    }
  });

  const toggleMask = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextVal = !isMasked;
    setIsMasked(nextVal);
    try {
      localStorage.setItem('afinity_widget_mask', String(nextVal));
    } catch {
      // ignore
    }
  };

  const activeBanks = useMemo(
    () => (bankAccounts || []).filter((b) => b?.status === 'active'),
    [bankAccounts]
  );
  const availableBankBalance = useMemo(() => {
    if (bankPosition?.totalPositiveAssets !== undefined && bankPosition.totalPositiveAssets > 0) {
      return bankPosition.totalPositiveAssets;
    }
    return activeBanks.reduce((sum, b) => sum + Math.max(0, Number(b?.balance || 0)), 0);
  }, [bankPosition, activeBanks]);

  const activeInvs = useMemo(
    () => (investments || []).filter((i) => i?.status === 'active' || i?.status !== 'archived'),
    [investments]
  );
  const investmentValuation = useMemo(
    () => calculateTotalInvestmentProfitLoss(activeInvs),
    [activeInvs]
  );
  const investmentValue = useMemo(() => {
    return investmentValuation.totalCurrent > 0
      ? investmentValuation.totalCurrent
      : calculateTotalInvestmentValue(activeInvs);
  }, [investmentValuation, activeInvs]);

  const activeCards = useMemo(
    () => (creditCards || []).filter((c) => c?.status !== 'archived' && c?.status !== 'closed'),
    [creditCards]
  );
  const creditOutstanding = useMemo(() => {
    if (creditPosition?.totalCreditLiability !== undefined && creditPosition.totalCreditLiability > 0) {
      return creditPosition.totalCreditLiability;
    }
    return activeCards.reduce(
      (sum, c) =>
        sum + Math.max(0, Number(c?.outstanding !== undefined ? c.outstanding : c?.outstandingBalance || 0)),
      0
    );
  }, [creditPosition, activeCards]);

  const nextCommitment = useMemo(
    () => findNextUpcomingCommitment(sips || [], creditCards || [], 'auto'),
    [sips, creditCards]
  );

  const paymentSafety = useMemo(
    () =>
      calculateWidgetPaymentSafety(
        availableBankBalance,
        nextCommitment,
        creditPosition,
        sipSafetyReport
      ),
    [availableBankBalance, nextCommitment, creditPosition, sipSafetyReport]
  );

  const isSafe = paymentSafety.status === 'SAFE';
  const isWarning = paymentSafety.status === 'WARNING';
  const isCritical = paymentSafety.status === 'CRITICAL';

  const val = (formatted: string) => (isMasked ? '••••••' : formatted);

  return (
    <section
      id="quick-financial-snapshot-panel"
      data-ui-v2=""
      aria-label="Quick Financial Snapshot"
      className={cn(
        'af-hero relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-colors space-y-5',
        className
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block mb-1">
            Glanceable Summary
          </span>
          <h2 className="font-heading text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] tracking-tight">
            Quick Financial Snapshot
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            id="widget-payment-safety-pill"
            onClick={() => navigate(nextCommitment?.deepLinkRoute || '/credit')}
            title={paymentSafety.description}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-opacity hover:opacity-90 cursor-pointer"
            style={{
              backgroundColor: isSafe
                ? 'var(--color-positive-soft)'
                : isWarning
                ? 'var(--color-warning-soft)'
                : 'var(--color-negative-soft)',
              borderColor: isSafe
                ? 'var(--color-positive-border)'
                : isWarning
                ? 'var(--color-warning-border)'
                : 'var(--color-negative-border)',
              color: isSafe
                ? 'var(--color-positive)'
                : isWarning
                ? 'var(--color-warning)'
                : 'var(--color-negative)',
            }}
          >
            {isSafe && <CheckCircle2 className="w-3.5 h-3.5" />}
            {isWarning && <AlertTriangle className="w-3.5 h-3.5" />}
            {isCritical && <AlertCircle className="w-3.5 h-3.5" />}
            <span>{paymentSafety.label}</span>
          </button>

          <button
            type="button"
            id="widget-privacy-toggle-btn"
            onClick={toggleMask}
            title={isMasked ? 'Reveal numbers' : 'Hide numbers'}
            className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer"
          >
            {isMasked ? (
              <EyeOff className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            id="widget-refresh-btn"
            onClick={() => refreshAllData()}
            disabled={isSyncing}
            title="Refresh financial state"
            className="p-2 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Net Worth Hero Row */}
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[var(--color-divider)]">
        <div>
          <span className="text-[11px] font-medium text-[var(--color-text-muted)] block">
            Current Net Worth
          </span>
          <div className="font-heading text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--color-text-primary)] af-tabular-num mt-0.5">
            {val(formatRupee(netWorth))}
          </div>
          {totalAssets > 0 && (
            <span className="text-[11px] text-[var(--color-text-dim)] af-tabular-num block mt-1">
              Assets {val(formatRupee(totalAssets, { compact: true }))} − Liabilities{' '}
              {val(formatRupee(totalLiabilities, { compact: true }))}
            </span>
          )}
        </div>

        {onQuickUpdateClick && (
          <button
            type="button"
            onClick={onQuickUpdateClick}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-accent-primary)] hover:underline cursor-pointer self-start sm:self-auto"
          >
            <span>Update Balances</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 3 Hairline Metric Columns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--color-divider)]">
        <button
          id="widget-tile-bank"
          type="button"
          onClick={() => navigate('/accounts')}
          className="py-3 sm:pr-4 text-left group cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span className="flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              Bank Balance
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
          </div>
          <div className="font-heading text-xl font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1.5">
            {val(formatRupee(availableBankBalance))}
          </div>
          <div className="text-[11px] text-[var(--color-text-dim)] mt-0.5">
            {activeBanks.length} active bank{activeBanks.length === 1 ? '' : 's'}
          </div>
        </button>

        <button
          id="widget-tile-investments"
          type="button"
          onClick={() => navigate('/investments')}
          className="py-3 sm:px-4 text-left group cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              Investments
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
          </div>
          <div className="font-heading text-xl font-semibold text-[var(--color-text-primary)] af-tabular-num mt-1.5">
            {val(formatRupee(investmentValue))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-dim)] mt-0.5">
            <span>{activeInvs.length} holding{activeInvs.length === 1 ? '' : 's'}</span>
            {investmentValuation.profitLoss !== 0 && (
              <span
                className="font-semibold af-tabular-num"
                style={{
                  color:
                    investmentValuation.profitLoss >= 0
                      ? 'var(--color-positive)'
                      : 'var(--color-negative)',
                }}
              >
                {investmentValuation.profitLoss >= 0 ? '+' : ''}
                {val(formatRupee(investmentValuation.profitLoss, { compact: true }))}
              </span>
            )}
          </div>
        </button>

        <button
          id="widget-tile-credit"
          type="button"
          onClick={() => navigate('/credit')}
          className="py-3 sm:pl-4 text-left group cursor-pointer"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--color-text-muted)]">
            <span className="flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[var(--color-negative)]" />
              Credit Outstanding
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
          </div>
          <div className="font-heading text-xl font-semibold text-[var(--color-negative)] af-tabular-num mt-1.5">
            {val(formatRupee(creditOutstanding))}
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--color-text-dim)] mt-0.5">
            <span>{activeCards.length} active card{activeCards.length === 1 ? '' : 's'}</span>
            <span className="af-tabular-num">{creditPosition.totalUtilization}% used</span>
          </div>
        </button>
      </div>

      {/* Next Commitment Strip */}
      {nextCommitment ? (
        <div
          id="widget-next-commitment-strip"
          onClick={() => navigate(nextCommitment.deepLinkRoute)}
          className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
              {nextCommitment.type === 'sip' ? (
                <Repeat className="w-4 h-4" />
              ) : (
                <CalendarClock className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
                  {nextCommitment.categoryLabel}
                </span>
                <span
                  className="text-[10px] font-semibold"
                  style={{
                    color: nextCommitment.isDueSoon
                      ? 'var(--color-warning)'
                      : 'var(--color-text-muted)',
                  }}
                >
                  {nextCommitment.badgeText}
                </span>
              </div>
              <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate mt-0.5">
                {nextCommitment.title}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
            <div className="text-left sm:text-right">
              <span className="text-[10px] text-[var(--color-text-dim)] block">Due</span>
              <span className="font-heading text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {val(nextCommitment.formattedAmount)}
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-[var(--color-text-dim)] group-hover:text-[var(--color-accent-primary)] transition-colors" />
          </div>
        </div>
      ) : (
        <div
          id="widget-all-clear-strip"
          className="p-3 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-between text-xs text-[var(--color-text-muted)]"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span>No immediate SIP deductions or credit card dues pending.</span>
          </div>
          <span className="text-[11px] text-[var(--color-positive)] font-semibold hidden sm:inline">
            Clear
          </span>
        </div>
      )}

      {/* Footer */}
      <div className="pt-3 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--color-text-muted)]">
        <span className="truncate">{paymentSafety.description}</span>
        {onOpenWidgetCompanion && (
          <button
            type="button"
            onClick={onOpenWidgetCompanion}
            className="inline-flex items-center gap-1 text-[var(--color-text-secondary)] hover:text-[var(--color-accent-primary)] transition-colors cursor-pointer shrink-0"
          >
            <Smartphone className="w-3 h-3" />
            <span>Android Widget</span>
          </button>
        )}
      </div>
    </section>
  );
};
