/**
 * CreditPaymentSafetySection.tsx — Premium V3 Payment Safety & Combined Funding Center
 * Reuses authoritative creditSafetyService for per-card auto-pay checks and
 * combined SIP + Credit Card funding checks per linked bank account.
 * Clearly discloses that auto-pay status is tracked locally and is NOT bank-verified.
 */

import React, { useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Landmark,
  ArrowRightLeft,
  TrendingDown,
  Info,
  CreditCard as CreditCardIcon,
  Layers,
} from 'lucide-react';
import { CreditCard, BankAccount, SIPRecord } from '../../types';
import { creditSafetyService } from '../../services/creditSafetyService';
import { formatRupee } from '../../utils/formatters';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface CreditPaymentSafetySectionProps {
  creditCards: CreditCard[];
  bankAccounts: BankAccount[];
  sips?: SIPRecord[];
  onTransferFunds?: (bankId?: string) => void;
  onPayCard?: (card: CreditCard) => void;
  onSelectCard?: (card: CreditCard) => void;
}

export const CreditPaymentSafetySection: React.FC<CreditPaymentSafetySectionProps> = ({
  creditCards,
  bankAccounts,
  sips = [],
  onTransferFunds,
  onPayCard,
  onSelectCard,
}) => {
  const [view, setView] = useState<'combined' | 'cards'>('combined');

  const combinedReport = useMemo(
    () => creditSafetyService.evaluateCombinedPaymentSafety(sips, creditCards, bankAccounts),
    [sips, creditCards, bankAccounts]
  );

  const cardSafety = combinedReport.creditCardSafety;
  const activeBanksWithLoad = combinedReport.bankEvaluations.filter(
    (b) => b.totalRequiredAmount > 0 || b.isInsufficient
  );
  const autoPayEvaluations = cardSafety.evaluations;

  return (
    <section
      id="credit-payment-safety-section"
      className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] p-4 sm:p-6 space-y-5"
    >
      {/* Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            {combinedReport.hasRisk ? (
              <AlertTriangle className="w-4 h-4 shrink-0" style={{ color: 'var(--color-negative)' }} />
            ) : (
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--color-positive)' }} />
            )}
            <h3 className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] font-heading">
              Payment Safety &amp; Combined Funding Check
            </h3>
          </div>
          <p className="text-xs text-[var(--color-text-muted)]">
            Checks linked bank balances against combined active SIP mandates and auto-pay credit card dues.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setView('combined')}
            className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer font-heading transition-colors whitespace-nowrap ${
              view === 'combined'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            }`}
          >
            By Bank ({activeBanksWithLoad.length})
          </button>
          <button
            type="button"
            onClick={() => setView('cards')}
            className={`px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer font-heading transition-colors whitespace-nowrap ${
              view === 'cards'
                ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] border border-[var(--color-border-default)]'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] border border-transparent'
            }`}
          >
            Auto-Pay Cards ({autoPayEvaluations.length})
          </button>
        </div>
      </div>

      {/* Explicit Local-Only Auto-Pay Disclosure */}
      <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)]">
        <Info className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Auto-pay settings shown here are recorded locally inside Afinity for planning and balance checks only. They are <strong className="font-semibold text-[var(--color-text-primary)]">not bank-verified e-mandates</strong>, and Afinity never automatically deducts money.
        </p>
      </div>

      {/* Portfolio Safety Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1 border-t border-[var(--color-border-subtle)]">
        <div>
          <span className="text-[11px] text-[var(--color-text-muted)] block">Auto-Pay Cards</span>
          <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
            {cardSafety.totalCardsWithAutoPay}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-[var(--color-text-muted)] block">Card Commitment</span>
          <span className="text-sm sm:text-base font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
            {formatRupee(cardSafety.totalAutoPayCommitment)}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-[var(--color-text-muted)] block">Risk Banks</span>
          <span
            className="text-sm sm:text-base font-semibold tabular-nums font-heading"
            style={{ color: combinedReport.riskBankCount > 0 ? 'var(--color-negative)' : 'var(--color-positive)' }}
          >
            {combinedReport.riskBankCount}
          </span>
        </div>
        <div>
          <span className="text-[11px] text-[var(--color-text-muted)] block">Total Shortfall</span>
          <span
            className="text-sm sm:text-base font-semibold tabular-nums font-heading"
            style={{ color: combinedReport.totalShortfall > 0 ? 'var(--color-negative)' : 'var(--color-positive)' }}
          >
            {combinedReport.totalShortfall > 0 ? formatRupee(combinedReport.totalShortfall) : formatRupee(0)}
          </span>
        </div>
      </div>

      {/* VIEW: COMBINED PER BANK */}
      {view === 'combined' && (
        <div className="space-y-3">
          {activeBanksWithLoad.length === 0 ? (
            <div className="p-6 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-1">
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                No combined bank commitments detected
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Link an active bank account to an auto-pay credit card or SIP to monitor aggregate funding safety.
              </p>
            </div>
          ) : (
            activeBanksWithLoad.map((bank) => {
              const isRisk = bank.isInsufficient;
              const statusColor = isRisk ? 'var(--color-negative)' : 'var(--color-positive)';
              const statusBg = isRisk ? 'var(--color-negative-soft)' : 'var(--color-positive-soft)';
              const statusBorder = isRisk ? 'var(--color-negative-border)' : 'var(--color-positive-border)';

              return (
                <div
                  key={bank.bankAccountId}
                  className="p-4 rounded-xl border bg-[var(--color-bg-subtle)] space-y-3"
                  style={{ borderColor: isRisk ? statusBorder : 'var(--color-border-subtle)' }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                        style={{ backgroundColor: statusBg, borderColor: statusBorder, color: statusColor }}
                      >
                        <Landmark className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                          {bank.accountDisplayName}
                        </div>
                        <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {bank.bankName}
                          {bank.accountNumberMasked ? ` · ${bank.accountNumberMasked}` : ''}
                        </div>
                      </div>
                    </div>

                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded-md border shrink-0 whitespace-nowrap"
                      style={{ backgroundColor: statusBg, borderColor: statusBorder, color: statusColor }}
                    >
                      {bank.riskLabel}
                    </span>
                  </div>

                  {/* Equation Breakdown: Balance - SIP - Card Dues = Remaining */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[var(--color-border-subtle)] text-xs">
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block">Available Balance</span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                        {formatRupee(bank.availableBalance)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        SIP Load ({bank.sips.length})
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                        {formatRupee(bank.sipCommitment)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        Card Dues ({bank.creditCards.length})
                      </span>
                      <span className="font-semibold text-[var(--color-text-primary)] tabular-nums font-heading">
                        {formatRupee(bank.creditCardCommitment)}
                      </span>
                    </div>
                    <div className="sm:text-right">
                      <span className="text-[10px] text-[var(--color-text-dim)] block">
                        {isRisk ? 'Projected Shortfall' : 'Remaining Buffer'}
                      </span>
                      <span
                        className="font-semibold tabular-nums font-heading"
                        style={{ color: statusColor }}
                      >
                        {isRisk ? formatRupee(bank.shortfall) : formatRupee(bank.remainingBalance)}
                      </span>
                    </div>
                  </div>

                  {isRisk && onTransferFunds && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
                      <span className="text-[11px] text-[var(--color-text-muted)]">
                        Fund at least {formatRupee(bank.shortfall)} to cover combined commitments.
                      </span>
                      <button
                        type="button"
                        onClick={() => onTransferFunds(bank.bankAccountId)}
                        className="af-btn-secondary inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Transfer Funds</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW: PER AUTO-PAY CARD */}
      {view === 'cards' && (
        <div className="space-y-2.5">
          {autoPayEvaluations.length === 0 ? (
            <div className="p-6 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-center space-y-1">
              <Layers className="w-6 h-6 text-[var(--color-text-dim)] mx-auto" />
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                No cards have local auto-pay enabled
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Toggle auto-pay in Edit Card to monitor linked settlement bank balances before each due date.
              </p>
            </div>
          ) : (
            autoPayEvaluations.map((ev) => {
              const isIssue = ev.isInsufficient;
              const isSettled = ev.status === 'NO_DUE';
              const toneColor = isIssue
                ? ev.status === 'NO_BANK_LINKED'
                  ? 'var(--color-warning)'
                  : 'var(--color-negative)'
                : 'var(--color-positive)';
              const toneBg = isIssue
                ? ev.status === 'NO_BANK_LINKED'
                  ? 'var(--color-warning-soft)'
                  : 'var(--color-negative-soft)'
                : 'var(--color-positive-soft)';
              const toneBorder = isIssue
                ? ev.status === 'NO_BANK_LINKED'
                  ? 'var(--color-warning-border)'
                  : 'var(--color-negative-border)'
                : 'var(--color-positive-border)';

              const statusText =
                ev.status === 'NO_DUE'
                  ? 'Settled'
                  : ev.status === 'NO_BANK_LINKED'
                  ? 'Bank Unlinked'
                  : ev.status === 'INSUFFICIENT'
                  ? `Shortfall ${formatRupee(ev.shortfall)}`
                  : 'Covered';

              return (
                <div
                  key={ev.cardId}
                  className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectCard?.(ev.card)}
                    className="flex items-start gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    <CreditCardIcon className="w-4 h-4 text-[var(--color-text-dim)] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] font-heading truncate">
                        {ev.cardDisplayName} · •••• {String(ev.lastFourDigits).slice(-4)}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                        {ev.bankName} · Due {ev.dueDateFormatted}
                      </div>
                      {!isSettled && ev.status === 'INSUFFICIENT' && (
                        <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--color-negative)' }}>
                          Requires {formatRupee(ev.requiredAmount)} · Available {formatRupee(ev.availableBalance)}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <div className="text-left sm:text-right">
                      <MoneyDisplay amount={ev.requiredAmount} size="sm" className="text-[var(--color-text-primary)]" />
                      <div>
                        <span
                          className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md border mt-0.5"
                          style={{ backgroundColor: toneBg, borderColor: toneBorder, color: toneColor }}
                        >
                          {statusText}
                        </span>
                      </div>
                    </div>

                    {!isSettled && onPayCard && (
                      <button
                        type="button"
                        onClick={() => onPayCard(ev.card)}
                        className="af-btn-secondary inline-flex items-center gap-1 px-3 min-h-[38px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <TrendingDown className="w-3.5 h-3.5" />
                        <span>Pay</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
