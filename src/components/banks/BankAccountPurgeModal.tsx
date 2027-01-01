import React, { useEffect, useState } from 'react';
import {
  X,
  AlertTriangle,
  ShieldAlert,
  Download,
  CheckCircle2,
  Lock,
  ChevronDown,
  ChevronUp,
  Trash2,
} from 'lucide-react';
import type { BankAccount } from '../../types';
import {
  BANK_PURGE_CONFIRMATION_PHRASE,
  executeBankAccountPurgeAtomic,
  inspectBankPurgeImpact,
  type BankPurgeImpactPreview,
} from '../../services/bankAccountPurgeService';
import { generateAndValidatePreResetBackup } from '../../services/vaultResetService';
import { verifyPasscode } from '../../utils/security';
import { db } from '../../services/db';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';

interface BankAccountPurgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount;
  onPurged: (summaryMsg: string) => void;
}

export const BankAccountPurgeModal: React.FC<BankAccountPurgeModalProps> = ({
  isOpen,
  onClose,
  account,
  onPurged,
}) => {
  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);
  const [preview, setPreview] = useState<BankPurgeImpactPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [trackingOnlyPolicy, setTrackingOnlyPolicy] = useState<'preserve_disassociate' | 'remove'>('preserve_disassociate');
  const [reverseShared, setReverseShared] = useState(false);
  const [removeLinkedCf, setRemoveLinkedCf] = useState(false);
  const [cleanupBank, setCleanupBank] = useState(false);
  const [backupDone, setBackupDone] = useState(false);
  const [backupConfirmed, setBackupConfirmed] = useState(false);
  const [backupStatus, setBackupStatus] = useState('');
  const [phrase, setPhrase] = useState('');
  const [passcodeRequired, setPasscodeRequired] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError('');
    setBackupDone(false);
    setBackupConfirmed(false);
    setBackupStatus('');
    setPhrase('');
    setPasscodeInput('');
    setReverseShared(false);
    setRemoveLinkedCf(false);
    setCleanupBank(false);
    Promise.all([inspectBankPurgeImpact(account.id), db.settings.get('user_settings')])
      .then(([impact, settings]) => {
        setPreview(impact);
        setPasscodeRequired(Boolean(settings?.passcodeEnabled && settings?.passcodeHash && settings?.passcodeSalt));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to inspect account dependencies.'))
      .finally(() => setLoading(false));
  }, [isOpen, account.id]);

  if (!isOpen) return null;

  const f = (v: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(v, { maskIfPrivate: false }));

  const handleDownloadBackup = async () => {
    setError('');
    setBackupStatus('Generating & validating complete backup...');
    try {
      const { jsonString, filename, validation } = await generateAndValidatePreResetBackup();
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || `afinity-pre-purge-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupDone(true);
      setBackupStatus(
        `Validated full backup (${validation.totalRecords ?? 0} records) download requested. Note: browser APIs cannot guarantee the final folder, and the JSON file is unencrypted.`
      );
    } catch (err) {
      setBackupStatus('');
      setError(err instanceof Error ? err.message : 'Mandatory backup failed. Purge cannot continue.');
    }
  };

  const canSubmit = Boolean(
    preview &&
      preview.canPurgeWithReversals &&
      backupDone &&
      backupConfirmed &&
      phrase.trim() === BANK_PURGE_CONFIRMATION_PHRASE &&
      (!passcodeRequired || passcodeInput.trim().length > 0) &&
      ((preview.counts.transfers === 0 && preview.counts.creditCardPayments === 0) || reverseShared) &&
      (preview.counts.cashflowLinked === 0 || removeLinkedCf) &&
      !submitting
  );

  const handlePurge = async () => {
    if (!preview || !canSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      if (passcodeRequired) {
        const settings = await db.settings.get('user_settings');
        if (settings?.passcodeEnabled && settings?.passcodeHash && settings?.passcodeSalt) {
          const ok = await verifyPasscode(passcodeInput.trim(), settings.passcodeSalt, settings.passcodeHash);
          if (!ok) {
            setError('Incorrect app passcode. Purge aborted safely.');
            setSubmitting(false);
            return;
          }
        }
      }
      const res = await executeBankAccountPurgeAtomic(account.id, {
        confirmationPhrase: phrase,
        backupConfirmed,
        trackingOnlyPolicy,
        reverseAndRemoveSharedEvents: reverseShared,
        removeLinkedCashflow: removeLinkedCf,
        cleanupUnusedBankInstitution: cleanupBank,
      });
      onPurged(
        `Permanently purged ${res.purgedAccountName}. Reversed ${res.reversedCounterparties.length} counterparty adjustment(s).`
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Purge rolled back safely — no partial deletion occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Permanently Purge Bank Account"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[93dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--color-negative)]/40 bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-[var(--card-shadow-elevated)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-subtle)] bg-[var(--color-bg-elevated)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--color-negative-soft)] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-[var(--color-negative)]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-heading font-semibold truncate">
                Permanently Purge Account &amp; Associated Data
              </h2>
              <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                {account.displayName || account.name} · Removes local Afinity records only (does not close your real bank account)
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close purge modal"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl border border-[var(--color-negative)]/40 bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading || !preview ? (
            <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">Inspecting all vault dependencies…</p>
          ) : (
            <>
              {/* Impact Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] text-[var(--color-text-muted)]">Balance</div>
                  <div className="font-semibold text-sm tabular-nums">{f(preview.currentBalance)}</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] text-[var(--color-text-muted)]">Shared Events</div>
                  <div className="font-semibold text-sm tabular-nums">{preview.counts.classB_sharedEvents}</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] text-[var(--color-text-muted)]">Tracking Only</div>
                  <div className="font-semibold text-sm tabular-nums">{preview.counts.classE_trackingOnly}</div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div className="text-[10px] text-[var(--color-text-muted)]">Net Worth Δ</div>
                  <div className="font-semibold text-sm tabular-nums">{f(preview.estimatedNetWorthImpact)}</div>
                </div>
              </div>

              {/* Hard blockers */}
              {preview.hardBlockers.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[var(--color-negative)]/50 bg-[var(--color-negative-soft)] space-y-1.5 text-xs text-[var(--color-negative)]">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Lock className="w-4 h-4" /> Purge Blocked by Active Commitments
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {preview.hardBlockers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Counterparty reversal transparency */}
              {preview.counterpartyAdjustments.length > 0 && (
                <div className="p-3.5 rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning-soft)] text-xs space-y-1">
                  <div className="font-semibold text-[var(--color-warning)]">
                    Effects on Other Accounts / Cards (Atomic Reversals)
                  </div>
                  {preview.counterpartyAdjustments.map((adj, idx) => (
                    <div key={idx} className="text-[var(--color-text-primary)] tabular-nums">
                      • <strong>{adj.entityName}</strong>: {adj.delta >= 0 ? `+${f(adj.delta)}` : f(adj.delta)} — {adj.reason}
                    </div>
                  ))}
                </div>
              )}

              {/* Expandable record list */}
              <div className="rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRecords((v) => !v)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold bg-[var(--color-bg-subtle)] cursor-pointer"
                >
                  <span>Affected Records ({preview.records.length})</span>
                  {showRecords ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showRecords && (
                  <div className="max-h-40 overflow-y-auto divide-y divide-[var(--color-divider)] text-[11px]">
                    {preview.records.map((rec) => (
                      <div key={`${rec.store}-${rec.id}`} className="px-3.5 py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{rec.label}</div>
                          <div className="text-[10px] text-[var(--color-text-dim)]">{rec.store} · {rec.classification}</div>
                        </div>
                        <span className="tabular-nums shrink-0">{f(rec.amount)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Explicit destructive resolutions */}
              <div className="space-y-2.5 text-xs">
                {preview.counts.cashflowLinked > 0 && (
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[var(--color-border-subtle)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={removeLinkedCf}
                      onChange={(e) => setRemoveLinkedCf(e.target.checked)}
                      className="mt-0.5 accent-[var(--color-negative)]"
                    />
                    <span>
                      Remove <strong>{preview.counts.cashflowLinked}</strong> erroneous linked Cashflow income/expense record(s).
                    </span>
                  </label>
                )}

                {(preview.counts.transfers > 0 || preview.counts.creditCardPayments > 0) && (
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[var(--color-border-subtle)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reverseShared}
                      onChange={(e) => setReverseShared(e.target.checked)}
                      className="mt-0.5 accent-[var(--color-negative)]"
                    />
                    <span>
                      Reverse counterparty balances and remove <strong>{preview.counts.transfers}</strong> transfer(s) &amp;{' '}
                      <strong>{preview.counts.creditCardPayments}</strong> card payment(s).
                    </span>
                  </label>
                )}

                {preview.counts.cashflowTrackingOnly > 0 && (
                  <div className="p-3 rounded-xl border border-[var(--color-border-subtle)] space-y-1.5">
                    <div className="font-semibold">Tracking Only Records ({preview.counts.cashflowTrackingOnly})</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="trackingOnlyPolicy"
                        checked={trackingOnlyPolicy === 'preserve_disassociate'}
                        onChange={() => setTrackingOnlyPolicy('preserve_disassociate')}
                      />
                      Preserve historical Tracking Only records (remove account link only)
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="trackingOnlyPolicy"
                        checked={trackingOnlyPolicy === 'remove'}
                        onChange={() => setTrackingOnlyPolicy('remove')}
                      />
                      Also delete Tracking Only records linked to this account
                    </label>
                  </div>
                )}

                {preview.canCleanupUnusedBankInstitution && (
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[var(--color-border-subtle)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cleanupBank}
                      onChange={(e) => setCleanupBank(e.target.checked)}
                      className="mt-0.5 accent-[var(--color-accent-primary)]"
                    />
                    <span>Also remove unused personal institution metadata for <strong>{preview.bankName}</strong> (built-in catalog preserved).</span>
                  </label>
                )}
              </div>

              {/* Mandatory backup */}
              <div className="p-3.5 rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Step 1: Mandatory Full Backup</span>
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    data-testid="bank02-download-backup-btn"
                    className="h-9 px-3 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> {backupDone ? 'Download Again' : 'Download Backup'}
                  </button>
                </div>
                {backupStatus && (
                  <p className="text-[11px] text-[var(--color-positive)] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{backupStatus}</span>
                  </p>
                )}
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!backupDone}
                    checked={backupConfirmed}
                    onChange={(e) => setBackupConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[var(--color-accent-primary)]"
                  />
                  <span className={!backupDone ? 'opacity-50' : ''}>
                    I confirm the unencrypted JSON backup file has been saved and is accessible.
                  </span>
                </label>
              </div>

              {/* Exact typed confirmation phrase */}
              <div className="space-y-1.5 text-xs">
                <label className="block font-semibold">
                  Step 2: Type <code className="px-1.5 py-0.5 rounded bg-[var(--color-bg-subtle)]">{BANK_PURGE_CONFIRMATION_PHRASE}</code> to confirm purging{' '}
                  <strong>{preview.accountName}</strong>
                </label>
                <input
                  type="text"
                  value={phrase}
                  onChange={(e) => setPhrase(e.target.value)}
                  placeholder={BANK_PURGE_CONFIRMATION_PHRASE}
                  data-testid="bank02-confirmation-input"
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] text-sm font-mono focus:outline-none focus:border-[var(--color-negative)]"
                />
              </div>

              {passcodeRequired && (
                <div className="space-y-1.5 text-xs">
                  <label className="block font-semibold">
                    Step 3: Enter your Afinity App Passcode to authorize purge
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder="Enter app passcode"
                    data-testid="bank02-passcode-input"
                    className="w-full h-11 px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] text-sm focus:outline-none focus:border-[var(--color-negative)]"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={onClose}
                  className="h-11 px-4 rounded-xl border border-[var(--color-border-subtle)] text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={handlePurge}
                  data-testid="bank02-confirm-purge-btn"
                  className="h-11 px-5 rounded-xl bg-[var(--color-negative)] text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  {submitting ? 'Purging Atomically…' : 'Permanently Purge Account'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
