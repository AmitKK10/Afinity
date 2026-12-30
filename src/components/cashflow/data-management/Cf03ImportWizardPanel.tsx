import React, { useRef, useState } from 'react';
import { CheckCircle2, Download, Info, Upload } from 'lucide-react';
import { formatRupee, PRIVACY_MASK } from '../../../utils/formatters';
import type { CashflowTransaction, TransactionCategory, UserSettings } from '../../../types';
import {
  buildMoneyManagerImportPreview,
  csvSafeCell,
  executeMoneyManagerImport,
  type MoneyManagerImportPreview,
} from '../../../services/moneyManagerImportService';
import { parseMoneyManagerSheet, parseMoneyManagerWorkbook, type MoneyManagerParseResult } from '../../../services/moneyManagerParser';
import { parseStructuredCashflowCsvText } from '../../../services/cashflowDataManagementService';

interface Cf03ImportWizardPanelProps {
  existingTransactions: CashflowTransaction[];
  existingCategories: TransactionCategory[];
  settings: UserSettings;
  privacyMode: boolean;
  onChanged: () => Promise<void>;
  onNotice: (msg: string) => void;
}

export const Cf03ImportWizardPanel: React.FC<Cf03ImportWizardPanelProps> = ({
  existingTransactions,
  existingCategories,
  settings,
  privacyMode,
  onChanged,
  onNotice,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parseResult, setParseResult] = useState<MoneyManagerParseResult | null>(null);
  const [preview, setPreview] = useState<MoneyManagerImportPreview | null>(null);
  const [rejectedRows, setRejectedRows] = useState<Array<{ rowNumber: number; reason: string; raw: string }>>([]);
  const [detectedFormat, setDetectedFormat] = useState<string>('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const fmt = (n: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(n));

  const handleSelectFile = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setResultMsg(null);
    setParseResult(null);
    setPreview(null);
    setRejectedRows([]);

    if (/\.mmbak$/i.test(file.name)) {
      setErrorMsg('Native .mmbak SQLite archives are not supported directly in-browser. Export Excel (.xlsx) or CSV from Money Manager and import it here.');
      return;
    }

    setIsBusy(true);
    try {
      let parsed: MoneyManagerParseResult;
      let rejected: Array<{ rowNumber: number; reason: string; raw: string }> = [];
      if (/\.xlsx?$/i.test(file.name)) {
        const buf = await file.arrayBuffer();
        const wb = parseMoneyManagerWorkbook(buf, file.name);
        const sheetIndex = wb.sheets[wb.recommendedSheetIndex] ? wb.recommendedSheetIndex : 0;
        if (!wb.sheets[sheetIndex]) throw new Error('Excel workbook contains no readable worksheets.');
        parsed = parseMoneyManagerSheet(wb, sheetIndex);
        setDetectedFormat('Money Manager Excel (.xlsx)');
      } else if (/\.json$/i.test(file.name)) {
        const text = await file.text();
        const json = JSON.parse(text);
        if (json?.format === 'AFINITY_CASHFLOW_BACKUP') {
          setErrorMsg('This is an AFINITY_CASHFLOW_BACKUP file. Open the "Backup & Restore" tab to validate its SHA-256 checksum and restore it safely.');
          return;
        }
        const arr = Array.isArray(json) ? json : Array.isArray(json?.rows) ? json.rows : Array.isArray(json?.transactions) ? json.transactions : null;
        if (!arr) throw new Error('JSON must contain an array of transaction records.');
        const header = 'Date,Type,Amount,Category,Subcategory,Account,Note';
        const lines = arr.map((r: any) =>
          [r.date || r.Date || '', r.type || r.Type || r['Income/Expense'] || 'Expense', r.amount ?? r.Amount ?? r.INR ?? 0, r.category || r.Category || '', r.subcategory || r.Subcategory || '', r.account || r.Account || '', r.note || r.Note || r.description || r.merchant || '']
            .map(csvSafeCell)
            .join(',')
        );
        const res = parseStructuredCashflowCsvText([header, ...lines].join('\n'), file.name);
        parsed = res.parseResult;
        rejected = res.rejectedRows;
        setDetectedFormat('Converted JSON Ledger');
      } else {
        const text = await file.text();
        const res = parseStructuredCashflowCsvText(text, file.name);
        parsed = res.parseResult;
        rejected = res.rejectedRows;
        setDetectedFormat('Structured Cashflow / Money Manager CSV');
      }

      const prev = buildMoneyManagerImportPreview(
        parsed,
        existingTransactions,
        existingCategories,
        settings.moneyManagerAccountMappings || {}
      );
      setParseResult(parsed);
      setPreview(prev);
      setRejectedRows(rejected);
      const rejectedCount = rejected.length || prev.invalidRows.length;
      onNotice(`Detected ${prev.totalRows} row(s): ${prev.readyRows.length} ready, ${prev.skippedDuplicates.length} duplicate(s), ${rejectedCount} rejected.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse selected file.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadRejected = () => {
    const lines = [
      ['Row', 'Reason', 'Raw Data'].map(csvSafeCell).join(','),
      ...rejectedRows.map((r) => [r.rowNumber, r.reason, privacyMode ? '[Masked]' : r.raw].map(csvSafeCell).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Afinity_Import_Rejected_Rows_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleConfirmImport = async () => {
    if (!parseResult || !preview || preview.readyRows.length === 0 || isBusy) return;
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await executeMoneyManagerImport({
        parseResult,
        accountMappings: settings.moneyManagerAccountMappings || {},
        approvedCategoryKeys: new Set(preview.categoryPlan.map((c) => c.key)),
      });
      setResultMsg(
        `Imported ${res.importedTransactions.length} Tracking Only record(s) into batch ${res.batch.batchId.slice(0, 14)}. Financial state neutrality: ${res.balanceComparison.identical ? 'Verified exact match (₹0 impact).' : 'Review discrepancy!'}`
      );
      setPreview(null);
      setParseResult(null);
      await onChanged();
      onNotice(`Imported ${res.importedTransactions.length} Tracking Only record(s) safely.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Import failed and was atomically rolled back.');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="cf03-import-panel">
      <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3">
        <div>
          <h2 className="text-sm sm:text-base font-semibold font-heading text-[var(--color-text-primary)]">
            Guided Cashflow Import
          </h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            Reuses Afinity&rsquo;s existing Money Manager parser &amp; atomic import engine. All imported historical rows default strictly to Tracking Only (₹0 balance impact).
          </p>
        </div>

        <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[11px] text-[var(--color-text-secondary)] flex items-start gap-2">
          <Info className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
          <span>
            Supported: Money Manager Excel (<code>.xlsx</code>), Money Manager CSV, Afinity Cashflow CSV, converted JSON ledgers. Native <code>.mmbak</code> SQLite files are not parsed in-browser.
          </span>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".csv,.xlsx,.xls,.json,.mmbak"
          onChange={(e) => handleSelectFile(e.target.files?.[0])}
          className="hidden"
        />
        <button
          type="button"
          id="cf03-import-select-btn"
          disabled={isBusy}
          onClick={() => fileRef.current?.click()}
          className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Select Import File</span>
        </button>

        {errorMsg && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 text-xs text-[var(--color-text-primary)]">
            {errorMsg}
          </div>
        )}

        {resultMsg && (
          <div className="p-3 rounded-[var(--radius-control)] bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/35 text-xs text-[var(--color-text-primary)] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
            <span>{resultMsg}</span>
          </div>
        )}
      </div>

      {preview && (
        <div className="p-4 rounded-[var(--radius-card)] bg-[var(--color-bg-card)] border border-[var(--color-border-card)] space-y-3" data-testid="cf03-import-preview">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-[var(--color-text-primary)]">
              Format: <span className="text-[var(--color-accent-primary)]">{detectedFormat}</span>
            </div>
            {rejectedRows.length > 0 && (
              <button
                type="button"
                onClick={handleDownloadRejected}
                className="af-btn-secondary px-2.5 min-h-[32px] rounded-[var(--radius-control)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Rejected Rows ({rejectedRows.length})</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs af-tabular-num">
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Ready to Import</div>
              <div className="font-semibold text-[var(--color-positive)]">{preview.readyRows.length}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Skipped Duplicates</div>
              <div className="font-semibold text-[var(--color-text-primary)]">{preview.skippedDuplicates.length}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Income / Spend</div>
              <div className="font-semibold text-[var(--color-text-primary)] truncate">{fmt(preview.incomeTotal)} / {fmt(preview.expenseTotal)}</div>
            </div>
            <div className="p-2.5 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)]">
              <div className="text-[10px] uppercase text-[var(--color-text-muted)]">Balance Impact</div>
              <div className="font-semibold text-[var(--color-positive)]">₹0 (Tracking Only)</div>
            </div>
          </div>

          <button
            type="button"
            id="cf03-import-confirm-btn"
            disabled={isBusy || preview.readyRows.length === 0}
            onClick={handleConfirmImport}
            className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer disabled:opacity-45"
          >
            Confirm Import ({preview.readyRows.length} Records)
          </button>
        </div>
      )}
    </div>
  );
};
