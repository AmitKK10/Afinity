import React, { useMemo, useState } from 'react';
import { CheckCircle2, Download, ShieldAlert, Trash2 } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import { useSecurity } from '../../../context/SecurityContext';
import { cn } from '../../../utils/cn';
import type { CashflowTransaction, MoneyManagerImportBatch } from '../../../types';
import {
  createCashflowBackup,
  ERASE_CASHFLOW_CONFIRM_PHRASE,
  executeProtectedCashflowDeletion,
  previewCashflowDeletion,
  type CashflowEraseCriteria,
  type CashflowEraseScope,
  type ProtectedEraseExecutionResult,
} from '../../../services/cashflowDataManagementService';
import { getAvailableMonthKeys, getAvailableYears } from '../../../services/cashflowIntelligenceService';

interface Cf03ProtectedErasePanelProps {
  transactions: CashflowTransaction[];
  batches: MoneyManagerImportBatch[];
  knownAccountNames: string[];
  privacyMode: boolean;
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

export const Cf03ProtectedErasePanel: React.FC<Cf03ProtectedErasePanelProps> = ({
  transactions,
  batches,
  knownAccountNames,
  privacyMode,
  onChanged,
  onNotice,
}) => {
  const { isPasscodeConfigured, verifyCurrentPasscode } = useSecurity() as any;

  const months = useMemo(() => getAvailableMonthKeys(transactions), [transactions]);
  const years = useMemo(() => getAvailableYears(transactions), [transactions]);
  const categories = useMemo(
    () => Array.from(new Set(transactions.map((t) => (t.categoryName || '').trim()).filter(Boolean))).sort(),
    [transactions]
  );
  const accounts = useMemo(
    () => Array.from(new Set(transactions.map((t) => (t.paymentSourceName || '').trim()).filter(Boolean))).sort(),
    [transactions]
  );

  const [scope, setScope] = useState<CashflowEraseScope>('month');
  const [monthKey, setMonthKey] = useState<string>(() => months[months.length - 1] || new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [batchId, setBatchId] = useState<string>(batches[0]?.batchId || '');
  const [accountName, setAccountName] = useState<string>(accounts[0] || '');
  const [categoryName, setCategoryName] = useState<string>(categories[0] || '');

  const [backupPrepared, setBackupPrepared] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [passcodeInput, setPasscodeInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ProtectedEraseExecutionResult | null>(null);

  const criteria: CashflowEraseCriteria = useMemo(
    () => ({ scope, monthKey, year, customStart, customEnd, batchId, accountName, categoryName }),
    [scope, monthKey, year, customStart, customEnd, batchId, accountName, categoryName]
  );

  const preview = useMemo(() => previewCashflowDeletion(transactions, criteria), [transactions, criteria]);
  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const handleDownloadPreBackup = async () => {
    setErrorMsg(null);
    const { json } = await createCashflowBackup({ knownAccountNames, recordAudit: true });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Afinity_Cashflow_PreDelete_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupPrepared(true);
    onNotice('Pre-deletion Cashflow backup downloaded.');
  };

  const handleErase = async () => {
    setErrorMsg(null);
    setResult(null);

    if (isPasscodeConfigured && typeof verifyCurrentPasscode === 'function') {
      const ok = await verifyCurrentPasscode(passcodeInput);
      if (!ok) {
        setErrorMsg('Vault passcode verification failed. Nothing was deleted.');
        return;
      }
    }

    setIsBusy(true);
    try {
      const res = await executeProtectedCashflowDeletion(criteria, {
        confirmationPhrase: confirmText,
        backupPreparedConfirmed: backupPrepared,
      });
      setResult(res);
      setConfirmText('');
      setPasscodeInput('');
      await onChanged();
      onNotice(`Erased ${res.removedCount} Tracking Only record(s). Protected Linked Accounting preserved (${res.protectedSkippedCount}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Deletion failed and was atomically rolled back.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleCancel = () => {
    setConfirmText('');
    setPasscodeInput('');
    setBackupPrepared(false);
    setErrorMsg(null);
    onNotice('Deletion cancelled. Zero records were modified.');
  };

  return (
    <div className="space-y-4" data-testid="cf03-erase-panel">
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-negative)]/40 space-y-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-[var(--color-negative)] shrink-0 mt-0.5" />
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[var(--color-negative)]">
              Protected Destructive Zone
            </div>
            <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
              Erase Cashflow History
            </h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              Only Tracking Only records can be safely erased. Authoritative Linked Accounting records, categories, accounts, balances, investments, snapshots, and audit history are strictly preserved.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            { id: 'month', label: 'Selected Month' },
            { id: 'year', label: 'Selected Year' },
            { id: 'custom', label: 'Custom Range' },
            { id: 'import_batch', label: 'Import Batch' },
            { id: 'money_manager', label: 'Money Manager' },
            { id: 'native_tracking_only', label: 'Native Tracking' },
            { id: 'all_tracking_only', label: 'All Tracking Only' },
            { id: 'account', label: 'Account' },
            { id: 'category', label: 'Category' },
            { id: 'complete_inspect', label: 'Inspect All Records' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              id={`cf03-erase-scope-${s.id}`}
              onClick={() => {
                setScope(s.id);
                setResult(null);
              }}
              className={cn(
                'px-2.5 py-1.5 min-h-[32px] rounded-[var(--radius-control)] border text-[11px] font-semibold cursor-pointer',
                scope === s.id
                  ? 'bg-[var(--color-negative)] border-[var(--color-negative)] text-white'
                  : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        {scope === 'month' && (
          <select value={monthKey} onChange={(e) => setMonthKey(e.target.value)} className="w-full sm:w-56 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]">
            {(months.length > 0 ? months : [monthKey]).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        )}
        {scope === 'year' && (
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-full sm:w-56 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
        {scope === 'custom' && (
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]" />
            <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]" />
          </div>
        )}
        {scope === 'import_batch' && (
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="w-full px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]">
            {batches.length === 0 ? <option value="">No batches available</option> : null}
            {batches.map((b) => <option key={b.batchId} value={b.batchId}>{b.fileName} ({b.recordCount} rows)</option>)}
          </select>
        )}
        {scope === 'account' && (
          <select value={accountName} onChange={(e) => setAccountName(e.target.value)} className="w-full sm:w-64 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]">
            {accounts.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        )}
        {scope === 'category' && (
          <select value={categoryName} onChange={(e) => setCategoryName(e.target.value)} className="w-full sm:w-64 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]">
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        )}

        {/* Impact Preview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 af-tabular-num text-xs" data-testid="cf03-erase-preview">
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-negative)]/30">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Eligible to Delete</div>
            <div className="text-sm font-semibold text-[var(--color-negative)]">{preview.eligibleCount}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-positive)]/30">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Protected (Linked)</div>
            <div className="text-sm font-semibold text-[var(--color-positive)]">{preview.protectedCount}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Removed Income</div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)]">{fmt(preview.eligibleIncome)}</div>
          </div>
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
            <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Removed Spend</div>
            <div className="text-sm font-semibold text-[var(--color-text-primary)]">{fmt(preview.eligibleExpenses)}</div>
          </div>
        </div>

        {preview.blockedReason && (
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-warning)]/10 border border-[var(--color-warning)]/35 text-[11px] text-[var(--color-text-primary)]">
            {preview.blockedReason}
          </div>
        )}

        {/* Step 5–7: Backup + Confirmation */}
        <div className="space-y-2.5 pt-2 border-t border-[var(--color-divider)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              id="cf03-predelete-backup-btn"
              onClick={handleDownloadPreBackup}
              className="af-btn-secondary px-3 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>1. Download Pre-Deletion Backup</span>
            </button>
          </div>

          <label className="flex items-start gap-2 text-xs text-[var(--color-text-primary)] cursor-pointer">
            <input
              type="checkbox"
              id="cf03-backup-confirmed-checkbox"
              checked={backupPrepared}
              onChange={(e) => setBackupPrepared(e.target.checked)}
              className="mt-0.5 accent-[var(--color-accent-primary)]"
            />
            <span>I confirm that a pre-deletion Cashflow backup has been prepared and stored safely.</span>
          </label>

          {isPasscodeConfigured && (
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-[var(--color-text-muted)]">Vault Passcode (Reauthentication)</label>
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter current vault passcode"
                className="w-full sm:w-64 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)]"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-[var(--color-text-muted)]">
              Type <span className="font-mono text-[var(--color-negative)]">{ERASE_CASHFLOW_CONFIRM_PHRASE}</span> to confirm deletion of eligible Tracking Only records
            </label>
            <input
              type="text"
              id="cf03-erase-confirm-input"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={ERASE_CASHFLOW_CONFIRM_PHRASE}
              className="w-full sm:w-72 px-3 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-xs font-mono text-[var(--color-text-primary)]"
            />
          </div>

          {errorMsg && (
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 text-xs text-[var(--color-negative)]">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              id="cf03-execute-erase-btn"
              disabled={isBusy || !preview.canDeleteAny || !backupPrepared || confirmText.trim() !== ERASE_CASHFLOW_CONFIRM_PHRASE}
              onClick={handleErase}
              className="px-4 min-h-[38px] rounded-[var(--radius-control)] bg-[var(--color-negative)] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Erase {preview.eligibleCount} Eligible Record(s)</span>
            </button>
            <button
              type="button"
              id="cf03-cancel-erase-btn"
              onClick={handleCancel}
              className="af-btn-secondary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>

        {result && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/35 text-xs text-[var(--color-text-primary)] space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--color-positive)]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Protected Erase Completed</span>
            </div>
            <div>
              Removed: {result.removedCount} Tracking Only record(s) · Preserved: {result.protectedSkippedCount} Linked Accounting record(s).
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)]">
              Financial state neutrality: {result.balanceComparison.identical ? 'Verified exact match (zero balance or Net Worth change).' : 'Review discrepancy!'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
