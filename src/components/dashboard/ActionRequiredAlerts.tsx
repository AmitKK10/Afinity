import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { useFinancialData } from '../../context/FinancialDataContext';
import { creditSafetyService } from '../../services/creditSafetyService';
import { sipSafetyService } from '../../services/sipSafetyService';
import { calculateCardBillingCycle } from '../../services/calculations';
import { cn } from '../../utils/cn';

export interface ActionItem {
  id: string;
  type: 'CC_SHORTFALL' | 'SIP_SHORTFALL' | 'MAB_SHORTFALL' | 'DUE_SOON' | 'LOW_LIQUIDITY';
  severity: 'CRITICAL' | 'WARNING';
  title: string;
  description: string;
  amount?: number;
  impactedAccount: string;
  dueDateFormatted?: string;
  actionText: string;
  route: string;
}

interface ActionRequiredAlertsProps {
  className?: string;
}

export const ActionRequiredAlerts: React.FC<ActionRequiredAlertsProps> = ({ className }) => {
  const navigate = useNavigate();
  const { bankAccounts, sips, creditCards } = useFinancialData();

  const actionItems = useMemo<ActionItem[]>(() => {
    const items: ActionItem[] = [];
    const activeBanks = (bankAccounts || []).filter((b) => !b.status || b.status.toLowerCase() === 'active');
    const activeCards = (creditCards || []).filter(
      (c) => c.status !== 'archived' && c.status !== 'closed'
    );
    const activeSips = (sips || []).filter(
      (s) => s.sipStatus === 'active' && s.status !== 'archived'
    );

    const ccReport = creditSafetyService.evaluateCreditCardSafety(activeCards, activeBanks);
    ccReport.evaluations.forEach((evalItem) => {
      if (evalItem.isInsufficient && evalItem.shortfall > 0) {
        items.push({
          id: `cc-shortfall-${evalItem.cardId}`,
          type: 'CC_SHORTFALL',
          severity: 'CRITICAL',
          title: `${evalItem.cardDisplayName} Auto-Pay Deficit`,
          description: `Linked bank (${evalItem.bankName}) has ${formatRupee(evalItem.availableBalance)}, needs ${formatRupee(evalItem.requiredAmount)}. Shortfall of ${formatRupee(evalItem.shortfall)}.`,
          amount: evalItem.shortfall,
          impactedAccount: evalItem.bankName,
          dueDateFormatted: evalItem.dueDateFormatted,
          actionText: 'Fund Bank',
          route: `/credit?card=${evalItem.cardId}`,
        });
      } else if (evalItem.isOverdue && evalItem.outstanding > 0) {
        items.push({
          id: `cc-overdue-${evalItem.cardId}`,
          type: 'CC_SHORTFALL',
          severity: 'CRITICAL',
          title: `${evalItem.cardDisplayName} Payment Overdue`,
          description: `Statement of ${formatRupee(evalItem.outstanding)} was due on ${evalItem.dueDateFormatted}. Pay promptly to avoid finance charges.`,
          amount: evalItem.outstanding,
          impactedAccount: evalItem.bankName,
          dueDateFormatted: evalItem.dueDateFormatted,
          actionText: 'Pay Card',
          route: `/credit?card=${evalItem.cardId}`,
        });
      }
    });

    const sipReport = sipSafetyService.evaluatePaymentSafety(activeSips, activeBanks);
    sipReport.evaluations.forEach((evalItem) => {
      if (evalItem.isInsufficient && evalItem.shortfall > 0) {
        items.push({
          id: `sip-shortfall-${evalItem.sipId}`,
          type: 'SIP_SHORTFALL',
          severity: 'CRITICAL',
          title: `${evalItem.fundName} SIP Shortfall`,
          description: `Linked bank (${evalItem.bankName}) balance of ${formatRupee(evalItem.availableBalance)} cannot cover SIP installment of ${formatRupee(evalItem.amount)}.`,
          amount: evalItem.shortfall,
          impactedAccount: evalItem.bankName,
          dueDateFormatted: evalItem.nextDeductionFormatted,
          actionText: 'Top Up',
          route: `/investments?tab=sips&sip=${evalItem.sipId}`,
        });
      }
    });

    activeBanks.forEach((bank) => {
      const requirement = Number(
        bank.averageBalanceRequirement ||
          bank.requiredAverageBalance ||
          bank.minimumBalanceRequirement ||
          0
      );
      if (requirement > 0) {
        const currentBalance = Number(bank.balance || 0);
        const actualAvg = Number(bank.actualAverageBalance ?? currentBalance);
        const effectiveBal = Math.min(currentBalance, actualAvg);

        if (effectiveBal < requirement) {
          const deficit = requirement - effectiveBal;
          items.push({
            id: `mab-shortfall-${bank.id}`,
            type: 'MAB_SHORTFALL',
            severity: 'WARNING',
            title: `${bank.displayName || bank.name} MAB Deficit`,
            description: `Required monthly average is ${formatRupee(requirement)}, current effective balance is ${formatRupee(effectiveBal)}.`,
            amount: deficit,
            impactedAccount: bank.displayName || bank.name,
            actionText: 'Add Funds',
            route: `/banks?account=${bank.id}`,
          });
        }
      }
    });

    const now = new Date();
    activeCards.forEach((card) => {
      const outstanding = Number(
        card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0
      );
      if (outstanding > 0) {
        const billing = calculateCardBillingCycle(card, now);
        if (!billing.isOverdue && billing.daysUntilDue >= 0 && billing.daysUntilDue <= 3) {
          const alreadyListed = items.some((i) => i.id.includes(card.id));
          if (!alreadyListed) {
            items.push({
              id: `cc-due-soon-${card.id}`,
              type: 'DUE_SOON',
              severity: 'WARNING',
              title: `${card.displayName || card.cardName} Due ${billing.daysUntilDue === 0 ? 'Today' : `in ${billing.daysUntilDue} day${billing.daysUntilDue > 1 ? 's' : ''}`}`,
              description: `Statement balance of ${formatRupee(outstanding)} scheduled on ${billing.currentDueDate ? formatFinancialDate(billing.currentDueDate) : card.dueDate}.`,
              amount: outstanding,
              impactedAccount: card.issuer || 'Credit Card',
              dueDateFormatted: billing.currentDueDate
                ? formatFinancialDate(billing.currentDueDate)
                : card.dueDate,
              actionText: 'Review',
              route: `/credit?card=${card.id}`,
            });
          }
        }
      }
    });

    const totalBankBalances = activeBanks.reduce((sum, b) => sum + Number(b.balance || 0), 0);
    const totalSipCommitments = activeSips.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const totalCardDues = activeCards.reduce(
      (sum, c) =>
        sum + Math.max(0, Number(c.outstanding !== undefined ? c.outstanding : c.outstandingBalance || 0)),
      0
    );
    const safeCash = totalBankBalances - (totalSipCommitments + totalCardDues);

    if (safeCash < 0) {
      items.push({
        id: 'global-low-liquidity',
        type: 'LOW_LIQUIDITY',
        severity: 'CRITICAL',
        title: 'Aggregate Liquidity Deficit',
        description: `Active bank funds (${formatRupee(totalBankBalances)}) fall short of upcoming SIP and card obligations (${formatRupee(totalSipCommitments + totalCardDues)}).`,
        amount: Math.abs(safeCash),
        impactedAccount: 'All Bank Accounts',
        actionText: 'Transfer Funds',
        route: '/banks',
      });
    } else if (safeCash < 10000 && (totalSipCommitments > 0 || totalCardDues > 0)) {
      items.push({
        id: 'global-tight-liquidity',
        type: 'LOW_LIQUIDITY',
        severity: 'WARNING',
        title: 'Low Post-Commitment Buffer',
        description: `Safe available cash after upcoming commitments is ${formatRupee(safeCash)}.`,
        amount: safeCash,
        impactedAccount: 'Active Banks',
        actionText: 'Add Funds',
        route: '/banks',
      });
    }

    return items;
  }, [bankAccounts, sips, creditCards]);

  if (actionItems.length === 0) {
    return (
      <div
        id="action-required-clean-state"
        data-ui-v2=""
        className={cn(
          'p-4 sm:p-5 rounded-2xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-between gap-3',
          className
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)] shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-semibold text-[var(--color-positive)]">
              All payments are currently covered
            </h4>
            <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
              No credit shortfalls, SIP deficits, overdue statements, or MAB warnings detected.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/credit')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-card-hover)] text-[var(--color-text-primary)] text-xs font-semibold border border-[var(--color-positive-border)] transition-colors cursor-pointer shrink-0"
        >
          <span>Safety Report</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div id="action-required-alerts-section" data-ui-v2="" className={cn('space-y-3', className)}>
      <div className="flex items-center justify-between px-0.5">
        <h3 className="af-editorial-eyebrow text-[var(--color-negative)]">
          Action Required ({actionItems.length})
        </h3>
        <span className="text-[11px] text-[var(--color-text-muted)]">Immediate attention</span>
      </div>

      <div className="space-y-2.5">
        {actionItems.map((item) => {
          const isCritical = item.severity === 'CRITICAL';
          return (
            <div
              key={item.id}
              onClick={() => navigate(item.route)}
              className={cn(
                'p-4 rounded-2xl border transition-all cursor-pointer group',
                isCritical
                  ? 'bg-[var(--color-negative-soft)] border-[var(--color-negative-border)]'
                  : 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)]'
              )}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div
                    className={cn(
                      'w-9 h-9 rounded-xl bg-[var(--color-bg-card)] border flex items-center justify-center shrink-0',
                      isCritical
                        ? 'text-[var(--color-negative)] border-[var(--color-negative-border)]'
                        : 'text-[var(--color-warning)] border-[var(--color-warning-border)]'
                    )}
                  >
                    {isCritical ? (
                      <AlertCircle className="w-4 h-4" />
                    ) : (
                      <AlertTriangle className="w-4 h-4" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-semibold text-[var(--color-text-primary)]">
                        {item.title}
                      </span>
                      <span
                        className="text-[9px] uppercase tracking-wider font-semibold"
                        style={{
                          color: isCritical ? 'var(--color-negative)' : 'var(--color-warning)',
                        }}
                      >
                        {item.type.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2 sm:line-clamp-1 mt-0.5">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-12 sm:pl-0">
                  {item.amount !== undefined && (
                    <div className="text-left sm:text-right">
                      <span className="text-[10px] text-[var(--color-text-muted)] block">
                        Shortfall / Due
                      </span>
                      <span
                        className="font-heading text-sm sm:text-base font-semibold af-tabular-num"
                        style={{
                          color: isCritical ? 'var(--color-negative)' : 'var(--color-warning)',
                        }}
                      >
                        {formatRupee(item.amount)}
                      </span>
                    </div>
                  )}

                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] text-xs font-semibold text-[var(--color-text-primary)] group-hover:border-[var(--color-accent-primary)] transition-colors">
                    <span>{item.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
