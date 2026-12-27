import React from 'react';
import {
  ShieldCheck,
  AlertCircle,
  Landmark,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { SIPSafetyReport, BankAccount, SIPRecord } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { UpcomingPaymentRisksSection } from './UpcomingPaymentRisksSection';

interface PaymentSafetySectionProps {
  sips: SIPRecord[];
  safetyReport: SIPSafetyReport | null;
  bankAccounts: BankAccount[];
  onRefreshSafety: () => void;
  onTransferFunds?: (bankId?: string) => void;
  onEditSIP?: (sip: SIPRecord) => void;
}

export const PaymentSafetySection: React.FC<PaymentSafetySectionProps> = ({
  sips,
  safetyReport,
  bankAccounts,
  onRefreshSafety,
  onTransferFunds,
  onEditSIP,
}) => {
  const activeSIPs = sips.filter((s) => s.sipStatus === 'active');
  const evalList = safetyReport?.sipEvaluations || safetyReport?.evaluations || [];
  const nextSIPEval = [...evalList]
    .filter((e) => !e.isStopped)
    .sort((a, b) => (a.nextDeductionDate || '').localeCompare(b.nextDeductionDate || ''))[0];

  const totalMonthlyCommitment = activeSIPs.reduce((sum, s) => {
    if (s.frequency === 'quarterly') return sum + s.amount / 3;
    if (s.frequency === 'weekly') return sum + s.amount * 4.33;
    return sum + s.amount;
  }, 0);

  return (
    <div id="payment-safety-section" className="space-y-6">
      {/* 1. Payment Safety Overview */}
      <section className="af-hero rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-strong)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--color-text-dim)] block">
                Deterministic Pre-Debit Check
              </span>
              <h2 className="text-xl sm:text-2xl font-display font-medium text-[var(--color-text-primary)] mt-0.5">
                Payment Safety & Liquidity
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed max-w-xl">
                Compares scheduled SIP commitments against locally recorded bank balances. Does not
                connect to bank servers or guarantee auto-debit execution.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-refresh-payment-safety"
            onClick={onRefreshSafety}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-center shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Balances</span>
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 pt-4 border-t border-[var(--color-divider)]">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Active Plans
            </span>
            <div className="text-xl font-display font-medium text-[var(--color-text-primary)] tabular-nums mt-1">
              {activeSIPs.length}
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
              {sips.length - activeSIPs.length} paused
            </span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Monthly Eq.
            </span>
            <div className="mt-1">
              <MoneyDisplay amount={totalMonthlyCommitment} size="lg" className="font-semibold" />
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Normalized</span>
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Next Debit
            </span>
            {nextSIPEval ? (
              <div className="mt-1">
                <MoneyDisplay
                  amount={nextSIPEval.amount ?? nextSIPEval.requiredAmount ?? 0}
                  size="lg"
                  className="font-semibold"
                />
                <span className="text-[10px] text-[var(--color-text-muted)] block truncate mt-0.5 tabular-nums">
                  {nextSIPEval.nextDeductionFormatted || nextSIPEval.nextDeductionDate}
                </span>
              </div>
            ) : (
              <span className="text-xs text-[var(--color-text-dim)] block mt-2">None active</span>
            )}
          </div>

          <div>
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Due 7 Days
            </span>
            <div className="mt-1">
              <MoneyDisplay
                amount={safetyReport?.requiredInNext7Days ?? safetyReport?.totalDueNext7Days ?? 0}
                size="lg"
                colorOverride={
                  (safetyReport?.requiredInNext7Days ?? 0) > 0 ? 'gold' : undefined
                }
                className="font-semibold"
              />
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">Immediate</span>
          </div>

          <div className="col-span-2 lg:col-span-1">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)] block">
              Due 30 Days
            </span>
            <div className="mt-1">
              <MoneyDisplay
                amount={safetyReport?.requiredInNext30Days ?? safetyReport?.totalDueNext30Days ?? 0}
                size="lg"
                className="font-semibold"
              />
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)]">30-day window</span>
          </div>
        </div>
      </section>

      {/* 2. Individual Urgency Queue */}
      <UpcomingPaymentRisksSection
        evaluations={evalList}
        sips={sips}
        bankAccounts={bankAccounts}
        onTransferFunds={onTransferFunds}
        onRefreshSafety={onRefreshSafety}
        onEditSIP={onEditSIP}
      />

      {/* 3. Insufficient Account Callouts */}
      {safetyReport?.insufficientBankAccounts &&
        safetyReport.insufficientBankAccounts.length > 0 && (
          <div className="space-y-3">
            {safetyReport.insufficientBankAccounts.map((be) => {
              const required =
                be.totalCommittedNext30Days ?? be.totalCommitted ?? be.totalRequiredAmount ?? 0;
              return (
                <div
                  key={be.bankAccountId}
                  className="af-card rounded-2xl p-4 sm:p-5 border border-[var(--color-negative-border)] space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] flex items-center justify-center text-[var(--color-negative)] shrink-0">
                        <AlertCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-display font-medium text-[var(--color-negative)]">
                          Shortfall in {be.bankDisplayName || be.bankName}
                        </h3>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          Upcoming 30-day SIP debits exceed available local balance.
                        </p>
                      </div>
                    </div>

                    {onTransferFunds && (
                      <button
                        type="button"
                        onClick={() => onTransferFunds(be.bankAccountId)}
                        className="min-h-[42px] px-4 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold cursor-pointer"
                      >
                        Transfer Funds
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[var(--color-divider)] text-xs tabular-nums">
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] uppercase block">
                        Required (30d)
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(required)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] uppercase block">
                        Available
                      </span>
                      <span className="font-semibold text-[var(--color-text-secondary)]">
                        {formatRupee(be.availableBalance)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--color-negative)] uppercase block font-semibold">
                        Shortfall
                      </span>
                      <span className="font-semibold text-[var(--color-negative)]">
                        −{formatRupee(be.shortfall)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      {/* 4. Bank-Wise Liquidity Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-divider)]">
          <h3 className="text-base font-display font-medium text-[var(--color-text-primary)]">
            Bank-Wise Liquidity Allocation
          </h3>
          <span className="text-[11px] text-[var(--color-text-dim)]">
            Grouped across linked deduction accounts
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {safetyReport?.bankEvaluations && safetyReport.bankEvaluations.length > 0 ? (
            safetyReport.bankEvaluations.map((be) => {
              const isInsufficient = be.isInsufficient;
              const required =
                be.totalCommittedNext30Days ?? be.totalCommitted ?? be.totalRequiredAmount ?? 0;
              const remaining = be.availableBalance - required;
              const bankName =
                be.bankDisplayName || be.bankName || be.accountDisplayName || 'Bank Account';
              const sipsList =
                be.sipsDue ||
                be.sips?.map((s) => ({ sipId: s.id, fundName: s.fundName, amount: s.amount })) ||
                [];

              return (
                <div
                  key={be.bankAccountId}
                  className={cn(
                    'af-card rounded-2xl p-4 sm:p-5 space-y-3.5 border',
                    isInsufficient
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
                        <h4 className="text-sm font-medium text-[var(--color-text-primary)] truncate">
                          {bankName}
                        </h4>
                        <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                          {be.accountNumberMasked || 'Account linked'}
                        </span>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold shrink-0',
                        isInsufficient
                          ? 'bg-[var(--color-negative-soft)] text-[var(--color-negative)] border-[var(--color-negative-border)]'
                          : 'bg-[var(--color-positive-soft)] text-[var(--color-positive)] border-[var(--color-positive-border)]'
                      )}
                    >
                      {isInsufficient ? (
                        <XCircle className="w-3 h-3" />
                      ) : (
                        <CheckCircle2 className="w-3 h-3" />
                      )}
                      <span>{isInsufficient ? 'Shortfall' : 'Funded'}</span>
                    </span>
                  </div>

                  <div className="space-y-1.5 py-2.5 border-t border-b border-[var(--color-divider)] text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-dim)]">Available</span>
                      <span className="font-semibold text-[var(--color-text-primary)]">
                        {formatRupee(be.availableBalance)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--color-text-dim)]">Upcoming SIPs</span>
                      <span className="font-semibold text-[var(--color-text-secondary)]">
                        {formatRupee(required)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[var(--color-divider)]">
                      <span className="font-medium text-[var(--color-text-secondary)]">
                        {isInsufficient ? 'Shortfall' : 'Surplus'}
                      </span>
                      <span
                        className={cn(
                          'font-semibold',
                          isInsufficient
                            ? 'text-[var(--color-negative)]'
                            : 'text-[var(--color-positive)]'
                        )}
                      >
                        {isInsufficient
                          ? `−${formatRupee(be.shortfall)}`
                          : formatRupee(remaining)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                      Linked Plans ({sipsList.length})
                    </span>
                    {sipsList.map((sip) => (
                      <div
                        key={sip.sipId}
                        className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-text-secondary)]"
                      >
                        <span className="truncate">{sip.fundName}</span>
                        <span className="tabular-nums font-medium shrink-0">
                          {formatRupee(sip.amount)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isInsufficient && onTransferFunds && (
                    <button
                      type="button"
                      onClick={() => onTransferFunds(be.bankAccountId)}
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs font-semibold cursor-pointer"
                    >
                      Transfer to {bankName}
                    </button>
                  )}
                </div>
              );
            })
          ) : (
            <div className="col-span-full af-card rounded-2xl p-8 text-center text-xs text-[var(--color-text-muted)]">
              No bank accounts linked to active SIP plans yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
