import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, AlertTriangle, CalendarClock, CreditCard, Wallet, Target } from 'lucide-react';
import { FinancialHealthFullReport } from '../../types';
import { EmergencyReserveAnalysis } from '../../utils/integrityMetadata';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface FinancialPrioritiesPanelProps {
  report: FinancialHealthFullReport;
  emergency: EmergencyReserveAnalysis;
  className?: string;
}

interface PriorityItem {
  id: string;
  level: 'HIGH' | 'MODERATE' | 'INFO';
  title: string;
  evidence: string;
  actionLabel: string;
  route: string;
  icon: React.FC<{ className?: string }>;
}

export const FinancialPrioritiesPanel: React.FC<FinancialPrioritiesPanelProps> = ({
  report,
  emergency,
  className,
}) => {
  const navigate = useNavigate();

  const items: PriorityItem[] = [];

  if (report.liquidity.status === 'DEFICIT') {
    items.push({
      id: 'prio_liquidity_deficit',
      level: 'HIGH',
      title: 'Cover near-term 30-day obligations shortfall',
      evidence: `Liquid funds (${formatRupee(report.liquidity.totalLiquid)}) trail 30-day dues (${formatRupee(report.pressure.totalNext30Days)}) by ${formatRupee(Math.abs(report.liquidity.netBuffer30Days))}.`,
      actionLabel: 'Open Upcoming Dues',
      route: '/cashflow/upcoming',
      icon: CalendarClock,
    });
  } else if (report.liquidity.status === 'TIGHT') {
    items.push({
      id: 'prio_liquidity_tight',
      level: 'MODERATE',
      title: 'Monitor 30-day cash buffer closely',
      evidence: `Coverage ratio stands at ${report.liquidity.coverage30Days ?? 'N/A'}× (below the 1.5× surplus threshold).`,
      actionLabel: 'Review Horizon',
      route: '/cashflow/upcoming',
      icon: CalendarClock,
    });
  }

  if (report.creditHealth.totalLimit > 0 && report.creditHealth.utilizationPct > 30) {
    items.push({
      id: 'prio_credit_util',
      level: report.creditHealth.utilizationPct > 50 ? 'HIGH' : 'MODERATE',
      title: 'Elevated credit limit utilization',
      evidence: `${formatRupee(report.creditHealth.totalOutstanding)} outstanding against ${formatRupee(report.creditHealth.totalLimit)} unique limit (${report.creditHealth.utilizationPct}%).`,
      actionLabel: 'Open Credit Hub',
      route: '/credit',
      icon: CreditCard,
    });
  }

  if (report.budgetHealth.overCount > 0) {
    items.push({
      id: 'prio_over_budget',
      level: 'MODERATE',
      title: `${report.budgetHealth.overCount} category budget${report.budgetHealth.overCount > 1 ? 's' : ''} exceeded`,
      evidence: `Top overrun: ${report.budgetHealth.overBudgetCategories[0]?.name || 'Budget'} (+${formatRupee(report.budgetHealth.overBudgetCategories[0]?.overAmount || 0)} over limit).`,
      actionLabel: 'Inspect Budgets',
      route: '/budgets',
      icon: Target,
    });
  }

  if (emergency.status === 'SHORTFALL' && emergency.shortfall !== null) {
    items.push({
      id: 'prio_emergency_shortfall',
      level: 'MODERATE',
      title: 'Strengthen emergency reserve below 3 months',
      evidence: `Current runway is ${emergency.monthsOfCoverage} months; ${formatRupee(emergency.shortfall)} needed to reach ${emergency.targetMonths}-month target.`,
      actionLabel: 'View Cash & Banks',
      route: '/accounts',
      icon: Wallet,
    });
  }

  if (report.pressure.khatabookPayablesNext7Days > 0) {
    items.push({
      id: 'prio_khatabook_due',
      level: 'INFO',
      title: 'Upcoming peer payables within 7 days',
      evidence: `${formatRupee(report.pressure.khatabookPayablesNext7Days)} due to counterparties in the next week.`,
      actionLabel: 'Open Khatabook',
      route: '/accounts?tab=khatabook',
      icon: Wallet,
    });
  }

  return (
    <section
      id="financial-priorities-panel"
      aria-label="Evidence-Based Priorities"
      className={cn(
        'af-card rounded-2xl p-5 sm:p-6 border border-[var(--color-border-default)] space-y-4',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--color-border-subtle)]">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-info)]">
            Deterministic Action Queue
          </span>
          <h2 className="text-lg sm:text-xl font-semibold text-[var(--color-text-primary)] font-heading tracking-tight mt-0.5">
            Key Priorities
          </h2>
        </div>
        <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
          {items.length === 0 ? 'No urgent flags' : `${items.length} item${items.length > 1 ? 's' : ''} derived from records`}
        </span>
      </div>

      {items.length === 0 ? (
        <div className="af-card-subtle p-5 rounded-xl border border-[var(--color-positive-border)] flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-[var(--color-positive)] shrink-0 mt-0.5" />
          <div className="space-y-0.5 text-xs">
            <p className="font-semibold text-[var(--color-text-primary)]">
              No immediate financial pressure detected in current records
            </p>
            <p className="text-[var(--color-text-secondary)]">
              All liquidity, budget, and credit utilization thresholds appear within conservative operating bounds.
            </p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-[var(--color-border-subtle)]">
          {items.map((item) => {
            const Icon = item.icon;
            const tone =
              item.level === 'HIGH'
                ? 'text-[var(--color-negative)]'
                : item.level === 'MODERATE'
                ? 'text-[var(--color-warning)]'
                : 'text-[var(--color-info)]';
            const dot =
              item.level === 'HIGH'
                ? 'bg-[var(--color-negative)]'
                : item.level === 'MODERATE'
                ? 'bg-[var(--color-warning)]'
                : 'bg-[var(--color-info)]';

            return (
              <div
                key={item.id}
                className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center shrink-0 mt-0.5">
                    {item.level === 'HIGH' ? (
                      <AlertTriangle className={cn('w-4 h-4', tone)} />
                    ) : (
                      <Icon className={cn('w-4 h-4', tone)} />
                    )}
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wider">
                      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dot)} />
                      <span className={tone}>{item.level}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[var(--color-text-primary)] leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                      {item.evidence}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(item.route)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[var(--color-info)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] transition-colors cursor-pointer shrink-0 self-start sm:self-center whitespace-nowrap"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
