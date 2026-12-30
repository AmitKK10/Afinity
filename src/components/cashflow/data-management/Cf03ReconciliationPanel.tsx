import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, GitCompare, Info, Upload } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';
import type { AuditEvent, CashflowTransaction } from '../../../types';
import {
  exportDiscrepancyDiagnosticsCsv,
  parseStructuredCashflowCsvText,
  reconcileSourceAgainstStored,
  recoverMissingSourceRecords,
  type ReconciliationDiscrepancyRow,
  type SourceReconciliationReport,
} from '../../../services/cashflowDataManagementService';
import { parseMoneyManagerSheet, parseMoneyManagerWorkbook } from '../../../services/moneyManagerParser';

interface Cf03ReconciliationPanelProps {
  transactions: CashflowTransaction[];
  auditEvents: AuditEvent[];
  privacyMode: boolean;
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

const STATUS_LABEL: Record<ReconciliationDiscrepancyRow['status'], string> = {
  exact_match: 'Matched',
  missing: 'Missing',
  deleted_with_audit_evidence: 'Missing (Prior Delete)',
  duplicate_excluded: 'Duplicate in File',
  possible_duplicate: 'Possible Duplicate',
  modified_value: 'Modified Value',
  unresolved_classification: 'Unresolved Cat.',
  invalid: 'Invalid Row',
};

export const Cf03ReconciliationPanel: React.FC<Cf03ReconciliationPanelProps> = ({
  transactions,
  auditEvents,
  privacyMode,
  onChanged,
  onNotice,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sourceFileName, setSourceFileName] = useState('');
  const [report, setReport] = useState<SourceReconciliationReport | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>('discrepancies');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [recoveryResult, setRecoveryResult] = useState<{ recoveredCount: number; skippedDuplicateCount: number; neutral: boolean } | null>(null);

  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const handleUploadSource = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setRecoveryResult(null);
    setSelectedKeys(new Set());
    setSourceFileName(file.name);
    setIsBusy(true);
    try {
      let parsedRows;
      if (/\.xlsx?$/i.test(file.name)) {
        const buf = await file.arrayBuffer();
        const wb = parseMoneyManagerWorkbook(buf, file.name);
        const sheetIndex = wb.sheets[wb.recommendedSheetIndex] ? wb.recommendedSheetIndex : 0;
        if (!wb.sheets[sheetIndex]) throw new Error('Excel workbook contains no readable worksheets.');
        const res = parseMoneyManagerSheet(wb, sheetIndex);
        parsedRows = [...res.validRows, ...res.invalidRows];
      } else if (/\.json$/i.test(file.name)) {
        const txt = await file.text();
        const parsed = JSON.parse(txt);
        const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.rows) ? parsed.rows : Array.isArray(parsed?.transactions) ? parsed.transactions : null;
        if (!arr) throw new Error('JSON file must contain an array of transaction records.');
        // Convert generic JSON records to CSV and reuse shared parser
        const header = 'Date,Type,Amount,Category,Subcategory,Account,Note';
        const lines = arr.map((r: any) =>
          [r.date || r.Date || '', r.type || r.Type || r['Income/Expense'] || 'Expense', r.amount ?? r.Amount ?? r.INR ?? 0, r.category || r.Category || '', r.subcategory || r.Subcategory || '', r.account || r.Account || '', r.note || r.Note || r.description || r.merchant || '']
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(',')
        );
        const res = parseStructuredCashflowCsvText([header, ...lines].join('\n'), file.name).parseResult;
        parsedRows = [...res.validRows, ...res.invalidRows];
      } else {
        const txt = await file.text();
        const res = parseStructuredCashflowCsvText(txt, file.name).parseResult;
        parsedRows = [...res.validRows, ...res.invalidRows];
      }

      const rec = reconcileSourceAgainstStored(parsedRows, transactions, auditEvents);
      setReport(rec);
      onNotice(`Reconciled ${rec.sourceCount} source row(s): ${rec.exactMatchedCount} matched, ${rec.missingCount + rec.deletedWithAuditCount} missing.`);
    } catch (err) {
      setReport(null);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to parse source file for reconciliation.');
    } finally {
      setIsBusy(false);
    }
  };

  const visibleRows = report
    ? report.rows.filter((r) => {
        if (filterStatus === 'all') return true;
        if (filterStatus === 'discrepancies') return r.status !== 'exact_match';
        return r.status === filterStatus;
      })
    : [];

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleDownloadDiagnostics = () => {
    if (!report) return;
    const csv = exportDiscrepancyDiagnosticsCsv(report.rows, { maskValues: privacyMode });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Afinity_Reconciliation_Diagnostics_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotice('Downloaded formula-safe reconciliation diagnostics CSV.');
  };

  const handleRecoverSelected = async () => {
    if (!report || selectedKeys.size === 0) return;
    const selected = report.rows.filter((r) => selectedKeys.has(r.sourceKey) && r.recoverable);
    if (selected.length === 0) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await recoverMissingSourceRecords(selected, sourceFileName);
      setRecoveryResult({
        recoveredCount: res.recoveredCount,
        skippedDuplicateCount: res.skippedDuplicateCount,
        neutral: res.balanceComparison.identical,
      });
      setSelectedKeys(new Set());
      await onChanged();
      onNotice(`Recovered ${res.recoveredCount} verified missing record(s) as Tracking Only (₹0 balance impact).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Recovery failed.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="cf03-reconciliation-panel">
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div>
          <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
            Money Manager &amp; Source Reconciliation
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Upload your original converted CSV, Excel (.xlsx), or JSON export locally to compare row-by-row against stored records. Indeterminable discrepancies are honestly labeled &ldquo;Unknown&rdquo;.
          </p>
        </div>

        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
          <span>
            Live DB counts are always queried dynamically. Earlier reported counts (1,254 source vs 1,225 imported = 29 difference) are historical notes — upload the original export locally to perform exact row-level verification.
          </span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,.json"
          onChange={(e) => handleUploadSource(e.target.files?.[0])}
          className="hidden"
        />
        <button
          type="button"
          id="cf03-reconcile-upload-btn"
          disabled={isBusy}
          onClick={() => fileRef.current?.click()}
          className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Source File to Reconcile</span>
        </button>

        {errorMsg && (
          <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 text-xs text-[var(--color-negative)]">
            {errorMsg}
          </div>
        )}

        {recoveryResult && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/35 text-xs text-[var(--color-text-primary)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span>
              Recovered {recoveryResult.recoveredCount} record(s) as Tracking Only ({recoveryResult.skippedDuplicateCount} duplicate(s) skipped). Financial state neutrality: {recoveryResult.neutral ? 'Verified exact match.' : 'Check discrepancy!'}
            </span>
          </div>
        )}
      </div>

      {report && (
        <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--color-text-primary)]">
              <GitCompare className="w-4 h-4 text-[var(--color-accent-primary)]" />
              <span>Reconciliation Summary ({sourceFileName})</span>
            </div>
            <button
              type="button"
              id="cf03-download-diagnostics-btn"
              onClick={handleDownloadDiagnostics}
              className="af-btn-secondary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Diagnostics CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs af-tabular-num">
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Source / Matched</div>
              <div className="font-semibold text-[var(--color-text-primary)]">{report.sourceCount} / {report.exactMatchedCount}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Missing</div>
              <div className="font-semibold text-[var(--color-warning)]">{report.missingCount + report.deletedWithAuditCount}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Dup / Possible</div>
              <div className="font-semibold text-[var(--color-text-primary)]">{report.duplicateExcludedCount} / {report.possibleDuplicateCount}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Invalid / Modified</div>
              <div className="font-semibold text-[var(--color-negative)]">{report.invalidCount} / {report.modifiedValueCount}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1">
              {[
                { id: 'discrepancies', label: 'Discrepancies' },
                { id: 'missing', label: 'Missing' },
                { id: 'possible_duplicate', label: 'Possible Dup' },
                { id: 'all', label: 'All Rows' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterStatus(f.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-[var(--radius-control)] border text-[11px] font-semibold cursor-pointer',
                    filterStatus === f.id
                      ? 'bg-[var(--color-accent-primary)] border-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {selectedKeys.size > 0 && (
              <button
                type="button"
                id="cf03-recover-selected-btn"
                disabled={isBusy}
                onClick={handleRecoverSelected}
                className="af-btn-primary px-3 min-h-[34px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer"
              >
                Recover {selectedKeys.size} Selected (Tracking Only)
              </button>
            )}
          </div>

          <div className="overflow-x-auto rounded-[var(--radius-control)] border border-[var(--color-border-subtle)]">
            <table className="w-full text-[11px] af-tabular-num border-collapse">
              <thead className="bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] uppercase text-[10px]">
                <tr>
                  <th className="px-2 py-2 text-left">Sel</th>
                  <th className="px-2 py-2 text-left whitespace-nowrap">Date</th>
                  <th className="px-2 py-2 text-left">Description</th>
                  <th className="px-2 py-2 text-right whitespace-nowrap">Amount</th>
                  <th className="px-2 py-2 text-left whitespace-nowrap">Status</th>
                  <th className="px-2 py-2 text-left">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-divider)]">
                {visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-[var(--color-text-muted)]">
                      No rows match this filter.
                    </td>
                  </tr>
                ) : (
                  visibleRows.slice(0, 100).map((r) => (
                    <tr key={r.sourceKey}>
                      <td className="px-2 py-2">
                        {r.recoverable ? (
                          <input
                            type="checkbox"
                            checked={selectedKeys.has(r.sourceKey)}
                            onChange={() => toggleSelect(r.sourceKey)}
                            className="accent-[var(--color-accent-primary)]"
                          />
                        ) : (
                          <span className="text-[var(--color-text-dim)]">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap text-[var(--color-text-primary)]">{r.date || '—'}</td>
                      <td className="px-2 py-2 text-[var(--color-text-primary)] max-w-[160px] truncate">
                        {privacyMode ? 'Masked Entry' : r.description || r.category || '—'}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold whitespace-nowrap text-[var(--color-text-primary)]">
                        {fmt(r.amount)}
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap font-semibold text-[var(--color-text-secondary)]">
                        {STATUS_LABEL[r.status]}
                      </td>
                      <td className="px-2 py-2 text-[var(--color-text-muted)] max-w-[240px]">
                        {r.reason}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
