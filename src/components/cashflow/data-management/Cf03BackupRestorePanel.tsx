import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Lock, ShieldAlert, Upload } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import type { CashflowTransaction } from '../../../types';
import {
  CASHFLOW_BACKUP_FORMAT_ID,
  createCashflowBackup,
  executeCashflowRestore,
  validateCashflowBackupPayload,
  type CashflowBackupEnvelope,
  type CashflowBackupValidationResult,
  type CashflowRestoreMode,
  type CashflowRestoreResult,
} from '../../../services/cashflowDataManagementService';

interface Cf03BackupRestorePanelProps {
  transactions: CashflowTransaction[];
  knownAccountNames: string[];
  privacyMode: boolean;
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

export const Cf03BackupRestorePanel: React.FC<Cf03BackupRestorePanelProps> = ({
  transactions,
  knownAccountNames,
  privacyMode,
  onChanged,
  onNotice,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [lastBackupMeta, setLastBackupMeta] = useState<{
    checksum: string;
    algorithm: string;
    count: number;
    sizeBytes: number;
    createdAt: string;
  } | null>(null);
  const [validation, setValidation] = useState<CashflowBackupValidationResult | null>(null);
  const [pendingBackup, setPendingBackup] = useState<CashflowBackupEnvelope | null>(null);
  const [restoreMode, setRestoreMode] = useState<CashflowRestoreMode>('merge');
  const [scopeStart, setScopeStart] = useState('');
  const [scopeEnd, setScopeEnd] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [restoreResult, setRestoreResult] = useState<CashflowRestoreResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const handleCreateBackup = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const { backup, json, sizeBytes } = await createCashflowBackup({
        knownAccountNames,
        recordAudit: true,
      });
      setLastBackupMeta({
        checksum: backup.checksum,
        algorithm: backup.checksumAlgorithm,
        count: backup.transactionCount,
        sizeBytes,
        createdAt: backup.createdAt,
      });
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Afinity_Cashflow_Backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotice(`Cashflow backup created (${backup.transactionCount} records, ${backup.checksumAlgorithm.toUpperCase()} verified).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create Cashflow backup.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleSelectFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setRestoreResult(null);
    try {
      const text = await file.text();
      const res = await validateCashflowBackupPayload(text, transactions, { fileSizeBytes: file.size });
      setValidation(res);
      setPendingBackup(res.isValid ? res.backup : null);
      if (res.isValid && res.linkedInBackupCount > 0) {
        setRestoreMode('restore_as_reporting_history');
      }
    } catch (err) {
      setValidation(null);
      setPendingBackup(null);
      setErrorMsg(err instanceof Error ? err.message : 'Could not read backup file.');
    }
  };

  const handleExecuteRestore = async () => {
    if (!pendingBackup || isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await executeCashflowRestore(pendingBackup, {
        mode: restoreMode,
        scopeStartDate: scopeStart || undefined,
        scopeEndDate: scopeEnd || undefined,
      });
      setRestoreResult(res);
      await onChanged();
      onNotice(`Restore completed: ${res.addedCount} added, ${res.replacedCount} replaced, ${res.skippedExistingCount} skipped.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Restore failed and was atomically rolled back.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="cf03-backup-restore-panel">
      {/* Create Independent Backup */}
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--color-accent-primary)]">
              Independent Format: {CASHFLOW_BACKUP_FORMAT_ID}
            </div>
            <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
              Create Cashflow-Only Backup
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Includes Cashflow transactions, referenced categories/subcategories, import batches, and minimal reporting account references with a SHA-256 checksum.
            </p>
          </div>
          <button
            type="button"
            id="cf03-create-backup-btn"
            disabled={isBusy}
            onClick={handleCreateBackup}
            className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Backup</span>
          </button>
        </div>

        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] space-y-1">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--color-text-primary)]">
            <Lock className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
            <span>Strictly excluded &amp; unencrypted disclosure</span>
          </div>
          <p>
            Excludes bank balances, cash holdings, wallet balances, credit limits, investments, IPOs, FDs, receivables/payables, passcode hashes, CVVs, card numbers, API keys, and unrelated settings. Local JSON backups are not encrypted — store them securely.
          </p>
        </div>

        {lastBackupMeta && (
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/30 text-[11px] text-[var(--color-text-primary)] flex flex-wrap items-center justify-between gap-2 af-tabular-num">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
              Last backup: {lastBackupMeta.count} records · {(lastBackupMeta.sizeBytes / 1024).toFixed(1)} KB
            </span>
            <span className="text-[var(--color-text-muted)] font-mono">
              {lastBackupMeta.algorithm.toUpperCase()}: {lastBackupMeta.checksum.slice(0, 16)}...
            </span>
          </div>
        )}
      </div>

      {/* Restore Independent Backup */}
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div>
          <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
            Restore Cashflow Backup
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Validates format identifier, forbidden-field exclusions, and SHA-256 checksum before any database write.
          </p>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
          className="hidden"
        />
        <button
          type="button"
          id="cf03-select-restore-file-btn"
          onClick={() => fileRef.current?.click()}
          className="af-btn-secondary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          <span>Select Backup JSON File</span>
        </button>

        {errorMsg && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 text-xs text-[var(--color-text-primary)]">
            {errorMsg}
          </div>
        )}

        {validation && (
          <div className="space-y-3" data-testid="cf03-restore-validation">
            {!validation.isValid ? (
              <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 space-y-1 text-xs">
                <div className="font-semibold text-[var(--color-negative)]">Backup Rejected</div>
                {validation.errors.map((err, i) => (
                  <div key={i} className="text-[var(--color-text-primary)]">{err}</div>
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 af-tabular-num text-xs">
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                    <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Checksum</div>
                    <div className="font-semibold text-[var(--color-positive)]">Verified</div>
                  </div>
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                    <div className="text-[10px] uppercase text-[var(--color-text-muted)]">New / Existing</div>
                    <div className="font-semibold text-[var(--color-text-primary)]">{validation.newCount} / {validation.existingMatchCount}</div>
                  </div>
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                    <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Tracking / Linked</div>
                    <div className="font-semibold text-[var(--color-text-primary)]">{validation.trackingOnlyInBackupCount} / {validation.linkedInBackupCount}</div>
                  </div>
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
                    <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Income / Spend</div>
                    <div className="font-semibold text-[var(--color-text-primary)] truncate">
                      {fmt(validation.inventory?.recordedIncome || 0)}
                    </div>
                  </div>
                </div>

                {validation.warnings.length > 0 && (
                  <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/35 text-[11px] text-[var(--color-text-primary)] space-y-1">
                    {validation.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0 mt-0.5" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">Select Restore Mode</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {([
                      { id: 'merge', title: 'Merge Missing', desc: 'Adds missing Tracking Only records; preserves all existing entries.' },
                      { id: 'replace_tracking_only', title: 'Replace Tracking Only', desc: 'Replaces Tracking Only records in scope; preserves Linked Accounting.' },
                      { id: 'restore_as_reporting_history', title: 'Restore as Reporting History', desc: 'Imports records strictly as Tracking Only without replaying movements.' },
                    ] as const).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        id={`cf03-restore-mode-${m.id}`}
                        onClick={() => setRestoreMode(m.id)}
                        className={cn(
                          'p-2.5 rounded-[var(--radius-control)] border text-left cursor-pointer space-y-0.5',
                          restoreMode === m.id
                            ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-accent-primary)]'
                            : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)]'
                        )}
                      >
                        <div className="text-xs font-semibold text-[var(--color-text-primary)]">{m.title}</div>
                        <div className="text-[10.5px] text-[var(--color-text-muted)]">{m.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {restoreMode === 'replace_tracking_only' && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input type="date" value={scopeStart} onChange={(e) => setScopeStart(e.target.value)} placeholder="Optional start date" className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]" />
                    <input type="date" value={scopeEnd} onChange={(e) => setScopeEnd(e.target.value)} placeholder="Optional end date" className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)]" />
                  </div>
                )}

                <button
                  type="button"
                  id="cf03-confirm-restore-btn"
                  disabled={isBusy}
                  onClick={handleExecuteRestore}
                  className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Confirm Atomic Restore
                </button>
              </>
            )}
          </div>
        )}

        {restoreResult && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/35 text-xs text-[var(--color-text-primary)] space-y-1">
            <div className="font-semibold text-[var(--color-positive)]">Restore Verified Complete</div>
            <div>
              Added: {restoreResult.addedCount} · Replaced: {restoreResult.replacedCount} · Skipped existing: {restoreResult.skippedExistingCount} · Protected Linked skipped: {restoreResult.protectedLinkedSkippedCount}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)]">
              Financial state neutrality: {restoreResult.balanceComparison.identical ? 'Verified exact match (₹0 balance/Net Worth impact).' : 'Unexpected difference detected!'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
