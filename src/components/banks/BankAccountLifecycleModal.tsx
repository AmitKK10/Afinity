import React, { useEffect, useState } from 'react';
import {
  X,
  AlertTriangle,
  ShieldCheck,
  Trash2,
  PauseCircle,
  PlayCircle,
  XCircle,
  RotateCcw,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import type { BankAccount } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import {
  BankAccountDependencyReport,
  inspectBankAccountDependencies,
  normalizeBankStatus,
} from '../../services/bankAccountLifecycleService';
import { formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';

export type BankLifecycleModalMode =
  | 'deactivate'
  | 'reactivate'
  | 'close'
  | 'reopen'
  | 'delete';

interface BankAccountLifecycleModalProps {
  isOpen: boolean;
  mode: BankLifecycleModalMode | null;
  account: BankAccount | null;
  onClose: () => void;
  onRequestTransfer: (account: BankAccount) => void;
  onSwitchMode?: (mode: BankLifecycleModalMode) => void;
  onCompleted?: (message: string) => void;
}

export const BankAccountLifecycleModal: React.FC<BankAccountLifecycleModalProps> = ({
  isOpen,
  mode,
  account,
  onClose,
  onRequestTransfer,
  onSwitchMode,
  onCompleted,
}) => {
  const {
    deactivateBankAccount,
    reactivateBankAccount,
    reopenBankAccount,
    closeBankAccount,
    deleteBankAccount,
  } = useFinancialData();
  const { appearance } = useSystemThemeSync();
  const isPrivacyMode = appearance.privacyMode;

  const [report, setReport] = useState<BankAccountDependencyReport | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [closureDate, setClosureDate] = useState(() => new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (!isOpen || !account || !mode) return;
    let cancelled = false;
    setError(null);
    setNote('');
    setClosureDate(new Date().toISOString().slice(0, 10));
    setIsLoading(true);
    inspectBankAccountDependencies(account.id)
      .then((res) => {
        if (!cancelled) setReport(res);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Unable to inspect account dependencies.');
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, account, mode]);

  if (!isOpen || !account || !mode) return null;

  const displayName = account.displayName || account.name;
  const maskedId = account.accountNumberMasked || (account.last4 ? `•••• ${account.last4}` : '••••');
  const formatAmount = (val: number) => (isPrivacyMode ? '₹••••' : formatRupee(val));
  const currentStatus = normalizeBankStatus(account.status);

  const meta: Record<
    BankLifecycleModalMode,
    { eyebrow: string; title: string; toneClass: string; ctaLabel: string; icon: React.ReactNode }
  > = {
    deactivate: {
      eyebrow: 'Account Lifecycle',
      title: 'Deactivate Account',
      toneClass: 'text-[var(--color-warning)]',
      ctaLabel: 'Deactivate Account',
      icon: <PauseCircle className="w-5 h-5 text-[var(--color-warning)]" />,
    },
    reactivate: {
      eyebrow: 'Account Lifecycle',
      title: 'Reactivate Account',
      toneClass: 'text-[var(--color-positive)]',
      ctaLabel: 'Reactivate Account',
      icon: <PlayCircle className="w-5 h-5 text-[var(--color-positive)]" />,
    },
    close: {
      eyebrow: 'Guided Closure',
      title: 'Close Bank Account',
      toneClass: 'text-[var(--color-warning)]',
      ctaLabel: 'Confirm Account Closure',
      icon: <XCircle className="w-5 h-5 text-[var(--color-warning)]" />,
    },
    reopen: {
      eyebrow: 'Account Recovery',
      title: 'Reopen Closed Account',
      toneClass: 'text-[var(--color-accent-primary)]',
      ctaLabel: 'Reopen Account',
      icon: <RotateCcw className="w-5 h-5 text-[var(--color-accent-primary)]" />,
    },
    delete: {
      eyebrow: 'Protected Deletion',
      title: 'Delete Bank Account',
      toneClass: 'text-[var(--color-negative)]',
      ctaLabel: 'Delete Permanently',
      icon: <Trash2 className="w-5 h-5 text-[var(--color-negative)]" />,
    },
  };

  const info = meta[mode];

  const canConfirm = (() => {
    if (!report || isLoading || isSubmitting) return false;
    if (mode === 'deactivate') return report.canDeactivate;
    if (mode === 'reactivate') return currentStatus === 'inactive';
    if (mode === 'close') return report.canClose;
    if (mode === 'reopen') return currentStatus === 'closed';
    if (mode === 'delete') return report.canDelete;
    return false;
  })();

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setError(null);
    setIsSubmitting(true);
    try {
      if (mode === 'deactivate') {
        await deactivateBankAccount(account.id, note);
        onCompleted?.(`${displayName} marked Inactive. Balance & history preserved.`);
      } else if (mode === 'reactivate') {
        const res = await reactivateBankAccount(account.id);
        onCompleted?.(
          res.manualReactivationReminders.length > 0
            ? `${displayName} reactivated. Review ${res.manualReactivationReminders.length} linked mandate(s).`
            : `${displayName} reactivated.`
        );
      } else if (mode === 'close') {
        await closeBankAccount(account.id, closureDate, undefined, note.trim() || 'Account closed inside Afinity');
        onCompleted?.(`${displayName} closed. Historical records preserved.`);
      } else if (mode === 'reopen') {
        await reopenBankAccount(account.id);
        onCompleted?.(`${displayName} reopened. Mandates require manual review.`);
      } else if (mode === 'delete') {
        await deleteBankAccount(account.id);
        onCompleted?.(`${displayName} permanently deleted.`);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Action could not be completed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const blockers =
    report && mode === 'deactivate'
      ? report.blockingDeactivationReasons
      : report && mode === 'close'
      ? report.blockingClosureReasons
      : report && mode === 'delete'
      ? report.blockingDeletionReasons
      : [];

  return (
    <div
      id={`modal-bank-lifecycle-${mode}`}
      data-ui-v2=""
      role="dialog"
      aria-modal="true"
      aria-label={info.title}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center shrink-0">
              {info.icon}
            </div>
            <div className="min-w-0">
              <span className={cn('text-[10px] font-semibold uppercase tracking-[0.14em]', info.toneClass)}>
                {info.eyebrow}
              </span>
              <h2 className="text-xl font-semibold text-[var(--color-text-primary)] font-serif mt-0.5 leading-tight">
                {info.title}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate mt-0.5">
                {displayName} · <span className="font-mono tabular-nums">{isPrivacyMode ? '••••' : maskedId}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)]">
              {error}
            </div>
          )}

          {/* Live Account Summary */}
          <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] text-xs">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">Current Balance</div>
              <div
                className={cn(
                  'text-base font-semibold mt-0.5 af-tabular-num',
                  Number(account.balance) < 0 ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                )}
              >
                {formatAmount(Number(account.balance || 0))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">Current Status</div>
              <div className="text-sm font-semibold mt-1 text-[var(--color-text-primary)] capitalize">
                {currentStatus}
              </div>
            </div>
          </div>

          {isLoading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-[var(--color-text-muted)]">
              <Loader2 className="w-5 h-5 animate-spin text-[var(--color-accent-primary)]" />
              <span>Inspecting live account dependencies…</span>
            </div>
          ) : report ? (
            <>
              {/* Dependency Counts Preview */}
              {(mode === 'deactivate' || mode === 'close' || mode === 'delete') && (
                <div className="space-y-2">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
                    Live Dependency Check
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-center text-[11px]">
                    {[
                      { label: 'Cashflow', val: report.counts.cashflowTotal },
                      { label: 'Transfers', val: report.counts.transfersTotal },
                      { label: 'FDs', val: report.counts.fixedDepositsTotal },
                      { label: 'Cards', val: report.counts.creditCardsLinkedTotal },
                      { label: 'Card Pays', val: report.counts.creditCardPaymentsTotal },
                      { label: 'SIPs', val: report.counts.sipsTotal },
                      { label: 'Recurring', val: report.counts.recurringTotal },
                      { label: 'IPO / ASBA', val: report.counts.iposTotal },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className={cn(
                          'p-2 rounded-lg border',
                          item.val > 0
                            ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-border)] text-[var(--color-warning)]'
                            : 'bg-[var(--color-bg-card)] border-[var(--color-divider)] text-[var(--color-text-muted)]'
                        )}
                      >
                        <div className="text-sm font-semibold tabular-nums text-[var(--color-text-primary)]">
                          {item.val}
                        </div>
                        <div className="text-[10px]">{item.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Mode-Specific Explanations */}
              {mode === 'deactivate' && blockers.length === 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] flex items-start gap-2.5 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
                  <span>
                    Deactivating preserves the account ID, balance ({formatAmount(report.balance)}), Net Worth inclusion, linked Fixed Deposits, and full history. Ordinary new transactions and funding options will be blocked until reactivated.
                  </span>
                </div>
              )}

              {mode === 'close' && (
                <div className="p-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  Closing records account closure <strong>locally inside Afinity only</strong>. Afinity does not contact or close your real-world bank account. Closure never erases balances or creates artificial income/expense.
                </div>
              )}

              {mode === 'reactivate' && (
                <div className="p-3.5 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  Reactivating restores {displayName} as an active funding account with its original ID, balance ({formatAmount(report.balance)}), and history. Previously paused SIPs, auto-pay, or recurring commitments are <strong>not</strong> auto-recreated.
                </div>
              )}

              {mode === 'reopen' && (
                <div className="p-3.5 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-xs text-[var(--color-text-secondary)] leading-relaxed">
                  Reopening restores the original account identifier and historical references without altering balances or auto-reactivating mandates. If your real bank issued a new account, create a new bank account record instead.
                </div>
              )}

              {mode === 'delete' && report.canDelete && (
                <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] flex items-start gap-2.5 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Permanent deletion removes this unused ₹0 account forever. Zero transactions, transfers, FDs, cards, SIPs, recurring commitments, or IPOs reference this account. This action cannot be undone.
                  </span>
                </div>
              )}

              {/* Manual Reactivation Reminders */}
              {(mode === 'reactivate' || mode === 'reopen') && report.manualReactivationReminders.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] space-y-1.5 text-xs">
                  <div className="font-semibold text-[var(--color-warning)]">Review manually after restoring:</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--color-text-secondary)]">
                    {report.manualReactivationReminders.map((rem) => (
                      <li key={rem}>{rem}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Blocking Reasons + Helpful Alternatives */}
              {blockers.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] space-y-2.5 text-xs">
                  <div className="flex items-start gap-2 text-[var(--color-negative)] font-semibold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {mode === 'delete'
                        ? 'Permanent Deletion Blocked'
                        : mode === 'close'
                        ? 'Account Closure Blocked'
                        : 'Deactivation Blocked'}
                    </span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-[var(--color-text-secondary)]">
                    {blockers.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>

                  {/* Actionable shortcuts */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {mode === 'close' && report.isPositiveBalance && (
                      <button
                        type="button"
                        data-testid="btn-transfer-remaining-balance"
                        onClick={() => {
                          onClose();
                          onRequestTransfer(account);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                        <span>Transfer {formatAmount(report.balance)}</span>
                      </button>
                    )}

                    {mode === 'delete' && onSwitchMode && report.canClose && (
                      <button
                        type="button"
                        onClick={() => onSwitchMode('close')}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[var(--color-warning)] text-xs font-semibold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Close / Archive Instead</span>
                      </button>
                    )}

                    {mode === 'delete' && onSwitchMode && !report.canClose && report.canDeactivate && (
                      <button
                        type="button"
                        onClick={() => onSwitchMode('deactivate')}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] text-[var(--color-warning)] text-xs font-semibold cursor-pointer"
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Deactivate Instead</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Optional Fields */}
              {mode === 'deactivate' && blockers.length === 0 && (
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                    Deactivation Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Temporarily paused secondary account"
                    className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs sm:text-sm text-[var(--color-text-primary)]"
                  />
                </div>
              )}

              {mode === 'close' && blockers.length === 0 && (
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-positive)] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Zero balance verified &amp; no active blocking dependencies.</span>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Closure Date
                    </label>
                    <input
                      type="date"
                      value={closureDate}
                      onChange={(e) => setClosureDate(e.target.value)}
                      className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs sm:text-sm text-[var(--color-text-primary)]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                      Closure Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Consolidated into primary salary account"
                      className="w-full px-3.5 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs sm:text-sm text-[var(--color-text-primary)]"
                    />
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="af-btn-secondary px-4 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid={`btn-confirm-lifecycle-${mode}`}
            disabled={!canConfirm}
            onClick={() => void handleConfirm()}
            className={cn(
              'px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-40 transition-all',
              mode === 'delete'
                ? 'bg-[var(--color-negative)] text-white'
                : mode === 'reactivate' || mode === 'reopen'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                : 'bg-[var(--color-warning)] text-[var(--color-accent-contrast)]'
            )}
          >
            {isSubmitting ? 'Processing…' : info.ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
