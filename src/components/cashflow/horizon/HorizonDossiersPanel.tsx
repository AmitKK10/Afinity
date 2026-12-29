import React from 'react';
import {
  CalendarClock,
  Coins,
  CreditCard as CreditCardIcon,
  PauseCircle,
  PlayCircle,
  Settings2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ChevronRight,
} from 'lucide-react';
import {
  CashflowTransaction,
  CreditCard,
  RecurringCommitment,
  ScheduledEventOccurrence,
  SIPRecord,
} from '../../../types';
import { Modal } from '../../ui/Modal';
import { formatRupee } from '../../../utils/formatters';
import {
  CommitmentHistoryEntry,
  computeNextCommitmentOccurrence,
  formatLocalDateFull,
  getEventVisualMeta,
  getNormalizedEquivalents,
} from '../../../utils/financialHorizon';
import { calculateCardBillingCycle } from '../../../services/calculations';

interface HorizonDossiersPanelProps {
  commitments: RecurringCommitment[];
  sips: SIPRecord[];
  creditCards: CreditCard[];
  refDate: Date;
  onOpenManageCommitments?: () => void;
  onSelectDossier: (dossier: {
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
  }) => void;
}

export const HorizonDossiersPanel: React.FC<HorizonDossiersPanelProps> = ({
  commitments,
  sips,
  creditCards,
  refDate,
  onOpenManageCommitments,
  onSelectDossier,
}) => {
  const activeSips = sips.filter((s) => s.status !== 'archived');
  const activeCards = creditCards.filter((c) => c.status !== 'archived' && c.status !== 'closed');

  return (
    <div id="financial-horizon-dossiers" className="space-y-5">
      {/* 1. User Recurring Rules Dossiers */}
      <section className="af-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block">
              Recurring Rules
            </span>
            <h3 className="font-heading text-xl font-semibold text-[var(--color-text-primary)]">
              Commitment Dossiers ({commitments.length})
            </h3>
          </div>
          {onOpenManageCommitments && (
            <button
              type="button"
              onClick={onOpenManageCommitments}
              className="af-btn-secondary min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create / Edit Rules</span>
            </button>
          )}
        </div>

        {commitments.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <CalendarClock className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              No recurring commitment rules configured
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Add regular salary, rent, subscriptions, or transfers to forecast upcoming dates.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {commitments.map((rc) => {
              const meta = getEventVisualMeta(rc.type);
              const isPaused = rc.status === 'PAUSED';
              const nextInfo = isPaused
                ? null
                : computeNextCommitmentOccurrence(
                    {
                      frequency: rc.frequency || 'MONTHLY',
                      dayOfMonth: rc.dayOfMonth,
                      startDate: rc.startDate,
                    },
                    refDate
                  );
              const equiv = getNormalizedEquivalents(rc.amount, rc.frequency || 'MONTHLY');
              const accountLabel =
                rc.type === 'INCOME'
                  ? rc.destinationName || 'Unassigned account'
                  : rc.type === 'TRANSFER'
                  ? `${rc.sourceName || 'Unassigned'} → ${rc.destinationName || 'Unassigned'}`
                  : rc.sourceName || 'Unassigned account';

              return (
                <button
                  key={rc.id}
                  type="button"
                  onClick={() =>
                    onSelectDossier({
                      commitmentId: rc.id,
                      name: rc.name,
                      type: rc.type,
                      amount: rc.amount,
                      frequency: rc.frequency || 'MONTHLY',
                      statusLabel: isPaused ? 'Paused' : 'Active',
                      accountLabel,
                      nextDateLabel: nextInfo?.formattedDate,
                      policyNote: nextInfo?.policyNote,
                      notes: rc.notes,
                      isEditableRule: true,
                    })
                  }
                  className="text-left p-4 rounded-2xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--color-text-primary)] truncate">
                        {rc.name}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-text-muted)] mt-0.5 flex-wrap">
                        <span style={{ color: meta.colorVar }} className="font-medium">
                          {meta.shortLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{equiv.cadenceLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {isPaused ? (
                            <PauseCircle className="w-3 h-3 text-[var(--color-warning)]" aria-hidden="true" />
                          ) : (
                            <PlayCircle className="w-3 h-3 text-[var(--color-positive)]" aria-hidden="true" />
                          )}
                          <span>{isPaused ? 'Paused' : 'Active'}</span>
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className="font-heading text-base font-semibold af-tabular-num"
                        style={{ color: rc.type === 'INCOME' ? 'var(--color-positive)' : 'var(--color-text-primary)' }}
                      >
                        {meta.signPrefix}
                        {formatRupee(rc.amount)}
                      </div>
                      {equiv.isNormalized && (
                        <div className="text-[10px] text-[var(--color-text-dim)] af-tabular-num">
                          ~{formatRupee(equiv.monthlyEquivalent)}/mo equiv.
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--color-divider)] text-[11px] text-[var(--color-text-muted)]">
                    <span className="truncate">{accountLabel}</span>
                    <span className="inline-flex items-center gap-1 shrink-0 af-tabular-num">
                      <span>{nextInfo ? `Next ${nextInfo.formattedDate}` : 'Suspended'}</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. Integrated SIP Mandates & Credit Card Deadlines (Read-Only Reference — zero double counting) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="af-card rounded-3xl p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-[var(--color-accent-primary)]" aria-hidden="true" />
              <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                SIP Mandates ({activeSips.length})
              </h3>
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">Synced from Investments</span>
          </div>

          {activeSips.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)] py-4">No SIP mandates found.</p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)]">
              {activeSips.map((sip) => {
                const stopped = sip.sipStatus === 'stopped';
                return (
                  <button
                    key={sip.id}
                    type="button"
                    onClick={() =>
                      onSelectDossier({
                        commitmentId: `rc_sip_${sip.id}`,
                        name: sip.fundName || sip.name || 'Mutual Fund SIP',
                        type: 'SIP',
                        amount: Number(sip.amount || 0),
                        frequency: ((sip.frequency as string)?.toUpperCase?.() || 'MONTHLY') as RecurringCommitment['frequency'],
                        statusLabel: stopped ? 'Stopped' : 'Active Mandate',
                        accountLabel: sip.bankName || 'Linked Bank Account',
                        notes: `SIP deduction on day ${sip.deductionDay || 1}. Manage mandate changes in Investments.`,
                        isEditableRule: false,
                      })
                    }
                    className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--color-bg-subtle)] rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                        {sip.fundName || sip.name}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)]">
                        Day {sip.deductionDay || 1} · {stopped ? 'Stopped' : 'Active'} · {sip.bankName || 'Unassigned'}
                      </div>
                    </div>
                    <span className="font-heading text-sm font-semibold af-tabular-num text-[var(--color-accent-primary)] shrink-0">
                      {formatRupee(Number(sip.amount || 0))}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="af-card rounded-3xl p-5 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
            <div className="flex items-center gap-2">
              <CreditCardIcon className="w-4 h-4 text-[var(--color-warning)]" aria-hidden="true" />
              <h3 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                Credit Card Deadlines ({activeCards.length})
              </h3>
            </div>
            <span className="text-[11px] text-[var(--color-text-dim)]">Statement due vs total</span>
          </div>

          {activeCards.length === 0 ? (
            <p className="text-xs text-[var(--color-text-muted)] py-4">No active credit cards found.</p>
          ) : (
            <div className="divide-y divide-[var(--color-divider)]">
              {activeCards.map((card) => {
                const outstanding = Number(
                  card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0
                );
                const billing = calculateCardBillingCycle(card, refDate);
                const dueDateKey = (billing.currentDueDate || card.dueDate || '').slice(0, 10);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() =>
                      onSelectDossier({
                        commitmentId: `rc_card_${card.id}`,
                        name: `${card.displayName || card.cardName} Statement Due`,
                        type: 'CARD_PAYMENT',
                        amount: outstanding,
                        frequency: 'MONTHLY',
                        statusLabel: billing.isOverdue ? 'Overdue' : outstanding > 0 ? 'Balance Due' : 'Clear',
                        accountLabel: card.paymentBankName || 'Manual payment',
                        nextDateLabel: dueDateKey ? formatLocalDateFull(dueDateKey) : undefined,
                        notes: `Total outstanding tracked: ${formatRupee(outstanding)}. Auto-Pay: ${
                          card.autoPay || card.isAutoPayEnabled ? 'Enabled' : 'Manual'
                        }. Manage card settings in Credit Cards.`,
                        isEditableRule: false,
                      })
                    }
                    className="w-full text-left py-2.5 flex items-center justify-between gap-3 hover:bg-[var(--color-bg-subtle)] rounded-lg px-1.5 -mx-1.5 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[var(--color-text-primary)] truncate">
                        {card.displayName || card.cardName}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                        {dueDateKey ? `Due ${formatLocalDateFull(dueDateKey)}` : 'Due date unset'} ·{' '}
                        {card.autoPay || card.isAutoPayEnabled ? 'Auto-Pay' : 'Manual'}
                      </div>
                    </div>
                    <span
                      className="font-heading text-sm font-semibold af-tabular-num shrink-0"
                      style={{
                        color: billing.isOverdue && outstanding > 0
                          ? 'var(--color-negative)'
                          : 'var(--color-text-primary)',
                      }}
                    >
                      {formatRupee(outstanding)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface CommitmentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  dossier: {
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
  } | null;
  history: CommitmentHistoryEntry[];
  onInspectTransaction?: (tx: CashflowTransaction) => void;
  onOpenManageRules?: () => void;
}

export const CommitmentDetailModal: React.FC<CommitmentDetailModalProps> = ({
  isOpen,
  onClose,
  dossier,
  history,
  onInspectTransaction,
  onOpenManageRules,
}) => {
  if (!isOpen || !dossier) return null;
  const meta = getEventVisualMeta(dossier.type);
  const equiv = getNormalizedEquivalents(dossier.amount, dossier.frequency);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={dossier.name}
      description={`${meta.typeLabel} · ${equiv.cadenceLabel} · ${dossier.statusLabel}`}
      size="lg"
    >
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <div className="text-[11px] text-[var(--color-text-muted)]">Scheduled Amount</div>
            <div className="font-display text-2xl font-medium af-tabular-num mt-0.5" style={{ color: meta.colorVar }}>
              {meta.signPrefix}
              {formatRupee(dossier.amount)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--color-text-muted)]">Normalized Equivalent</div>
            <div className="text-sm font-semibold af-tabular-num text-[var(--color-text-primary)] mt-1">
              {formatRupee(equiv.monthlyEquivalent)}/mo
            </div>
            <div className="text-[11px] af-tabular-num text-[var(--color-text-dim)]">
              {formatRupee(equiv.annualEquivalent)}/yr annualized
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[var(--color-text-muted)]">Funding / Account</div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)] mt-1 truncate">
              {dossier.accountLabel}
            </div>
            {dossier.nextDateLabel && (
              <div className="text-[11px] text-[var(--color-text-dim)] af-tabular-num">
                Next: {dossier.nextDateLabel}
              </div>
            )}
          </div>
        </div>

        {dossier.policyNote && (
          <p className="text-xs text-[var(--color-text-muted)] bg-[var(--color-bg-subtle)] px-3.5 py-2.5 rounded-xl border border-[var(--color-divider)]">
            {dossier.policyNote}
          </p>
        )}

        {dossier.notes && (
          <p className="text-xs text-[var(--color-text-secondary)]">{dossier.notes}</p>
        )}

        {/* Real Occurrence History */}
        <div className="space-y-2.5">
          <h4 className="af-editorial-eyebrow text-[var(--color-text-muted)]">
            Recorded &amp; Scheduled History ({history.length})
          </h4>
          {history.length === 0 ? (
            <div className="py-8 text-center rounded-2xl border border-dashed border-[var(--color-border-subtle)] text-xs text-[var(--color-text-muted)]">
              No recorded, skipped, or scheduled occurrences yet for this commitment.
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)] max-h-[260px] overflow-y-auto">
              {history.map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {entry.status === 'RECORDED' ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0" aria-hidden="true" />
                    ) : entry.status === 'OVERDUE' ? (
                      <AlertTriangle className="w-4 h-4 text-[var(--color-negative)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="w-4 h-4 text-[var(--color-text-dim)] shrink-0" aria-hidden="true" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--color-text-primary)] truncate">
                        {entry.label}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                        {entry.date ? formatLocalDateFull(entry.date) : 'Date unavailable'} · {entry.status}
                        {entry.skipReason ? ` · ${entry.skipReason}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {entry.status !== 'SKIPPED' && (
                      <span className="font-semibold af-tabular-num text-[var(--color-text-primary)]">
                        {formatRupee(entry.amount)}
                      </span>
                    )}
                    {entry.linkedTransaction && onInspectTransaction && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onInspectTransaction(entry.linkedTransaction!);
                        }}
                        className="af-btn-secondary min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3 h-3" aria-hidden="true" />
                        <span>View</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          {dossier.isEditableRule && onOpenManageRules && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenManageRules();
              }}
              className="af-btn-secondary min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Edit in Rules Studio
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="af-btn-primary min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
};

// Re-export helper type cleanly for consumer components
export type { ScheduledEventOccurrence };
