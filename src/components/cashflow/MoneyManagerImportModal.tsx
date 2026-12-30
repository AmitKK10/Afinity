import React, { useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  Upload,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Layers,
  Tag,
  Wallet,
  RotateCcw,
  Eye,
  X,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CashflowConfirmModal } from './CashflowConfirmModal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatExactRupee } from '../../utils/formatters';
import {
  parseMoneyManagerWorkbook,
  parseMoneyManagerSheet,
  type MoneyManagerColumnKey,
  type MoneyManagerColumnMapping,
  type MoneyManagerParsedWorkbook,
  type MoneyManagerParseResult,
  type MoneyManagerResolvedType,
} from '../../services/moneyManagerParser';
import {
  buildMoneyManagerImportPreview,
  executeMoneyManagerImport,
  undoMoneyManagerImportBatch,
  type MoneyManagerImportResult,
} from '../../services/moneyManagerImportService';
import type { CashflowPaymentSourceType, MoneyManagerAccountMapping } from '../../types';
import { cn } from '../../utils/cn';

interface MoneyManagerImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: (result: MoneyManagerImportResult, parseResult: MoneyManagerParseResult) => void;
  onOpenReconciliation?: (parseResult: MoneyManagerParseResult, result?: MoneyManagerImportResult) => void;
}

const COLUMN_FIELDS: Array<{ key: MoneyManagerColumnKey; label: string; required?: boolean }> = [
  { key: 'date', label: 'Date', required: true },
  { key: 'amount', label: 'Amount', required: true },
  { key: 'type', label: 'Type (Income / Expense / Transfer)' },
  { key: 'category', label: 'Category' },
  { key: 'subcategory', label: 'Subcategory' },
  { key: 'account', label: 'Account / Source' },
  { key: 'toAccount', label: 'To Account (Transfers)' },
  { key: 'description', label: 'Description / Note' },
  { key: 'notes', label: 'Extra Notes' },
  { key: 'time', label: 'Time' },
  { key: 'currency', label: 'Currency' },
  { key: 'transactionId', label: 'Source Transaction ID' },
];

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;

const STEP_LABELS: Record<WizardStep, string> = {
  1: 'Select File',
  2: 'Columns',
  3: 'Map & Types',
  4: 'Preview',
  5: 'Confirm',
  6: 'Summary',
};

export const MoneyManagerImportModal: React.FC<MoneyManagerImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
  onOpenReconciliation,
}) => {
  const {
    cashflowTransactions,
    transactionCategories,
    bankAccounts,
    cashHoldings,
    wallets,
    creditCards,
    settings,
    refreshAllData,
  } = useFinancialData();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<WizardStep>(1);
  const [error, setError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [workbook, setWorkbook] = useState<MoneyManagerParsedWorkbook | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [mapping, setMapping] = useState<MoneyManagerColumnMapping>({});
  const [headerRowIndex, setHeaderRowIndex] = useState(0);
  const [typeOverrides, setTypeOverrides] = useState<Record<number, MoneyManagerResolvedType>>({});
  const [accountMappings, setAccountMappings] = useState<Record<string, MoneyManagerAccountMapping>>({});
  const [approvedCategories, setApprovedCategories] = useState<Set<string> | null>(null);
  const [includeNativeOverlaps, setIncludeNativeOverlaps] = useState(true);
  const [importResult, setImportResult] = useState<MoneyManagerImportResult | null>(null);
  const [lastParseResult, setLastParseResult] = useState<MoneyManagerParseResult | null>(null);
  const [undoBusyBatchId, setUndoBusyBatchId] = useState<string | null>(null);
  const [confirmUndoBatch, setConfirmUndoBatch] = useState<{ batchId: string; fileName: string; recordCount: number } | null>(null);

  const fmt = (amount: number) => formatExactRupee(amount);

  const mappableAccounts = useMemo(() => {
    const list: Array<{ key: string; type: CashflowPaymentSourceType; id: string; label: string }> = [];
    for (const b of bankAccounts || []) {
      if (b.status === 'archived' || b.status === 'closed') continue;
      list.push({ key: `bank:${b.id}`, type: 'bank', id: b.id, label: `Bank • ${b.displayName || b.name}` });
    }
    for (const c of cashHoldings || []) {
      if (c.status === 'archived' || c.status === 'closed') continue;
      list.push({ key: `cash:${c.id}`, type: 'cash', id: c.id, label: `Cash • ${c.displayName || c.name}` });
    }
    for (const w of wallets || []) {
      if (w.status === 'archived' || w.status === 'closed') continue;
      list.push({ key: `wallet:${w.id}`, type: 'wallet', id: w.id, label: `Wallet • ${w.displayName || w.name}` });
    }
    for (const cc of creditCards || []) {
      if (cc.status === 'archived' || cc.status === 'closed') continue;
      list.push({ key: `credit_card:${cc.id}`, type: 'credit_card', id: cc.id, label: `Card • ${cc.cardNickname || cc.cardName}` });
    }
    return list;
  }, [bankAccounts, cashHoldings, wallets, creditCards]);

  const activeSheet = workbook?.sheets[sheetIndex] || null;

  const parseResult = useMemo<MoneyManagerParseResult | null>(() => {
    if (!workbook || !activeSheet) return null;
    if (mapping.date === undefined || mapping.amount === undefined) return null;
    try {
      return parseMoneyManagerSheet(workbook, sheetIndex, {
        headerRowIndex,
        mapping,
        typeOverrides,
      });
    } catch {
      return null;
    }
  }, [workbook, activeSheet, sheetIndex, headerRowIndex, mapping, typeOverrides]);

  const preview = useMemo(() => {
    if (!parseResult) return null;
    return buildMoneyManagerImportPreview(
      parseResult,
      cashflowTransactions || [],
      transactionCategories || [],
      accountMappings
    );
  }, [parseResult, cashflowTransactions, transactionCategories, accountMappings]);

  const effectiveApprovedCategories = useMemo(() => {
    if (!preview) return new Set<string>();
    if (approvedCategories) return approvedCategories;
    return new Set(preview.categoryPlan.map((c) => c.key));
  }, [preview, approvedCategories]);

  const resetWizard = () => {
    setStep(1);
    setError(null);
    setWorkbook(null);
    setSheetIndex(0);
    setMapping({});
    setHeaderRowIndex(0);
    setTypeOverrides({});
    setImportResult(null);
    setLastParseResult(null);
    setApprovedCategories(null);
  };

  const handleClose = () => {
    resetWizard();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      const buf = await file.arrayBuffer();
      const parsed = parseMoneyManagerWorkbook(buf, file.name, file.size);
      const recIdx = parsed.recommendedSheetIndex;
      const recSheet = parsed.sheets[recIdx];
      setWorkbook(parsed);
      setSheetIndex(recIdx);
      setHeaderRowIndex(recSheet.detectedHeaderRowIndex);
      setMapping({ ...recSheet.suggestedMapping });
      setTypeOverrides({});
      setApprovedCategories(null);
      setAccountMappings({ ...(settings?.moneyManagerAccountMappings || {}) });
      setStep(2);
    } catch (err: any) {
      setError(err?.message || 'Unable to parse the selected file.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSheetChange = (nextIdx: number) => {
    if (!workbook) return;
    const s = workbook.sheets[nextIdx];
    if (!s) return;
    setSheetIndex(nextIdx);
    setHeaderRowIndex(s.detectedHeaderRowIndex);
    setMapping({ ...s.suggestedMapping });
    setTypeOverrides({});
    setApprovedCategories(null);
  };

  const handleColumnChange = (key: MoneyManagerColumnKey, val: string) => {
    setMapping((prev) => {
      const next = { ...prev };
      if (val === '') {
        delete next[key];
      } else {
        next[key] = Number(val);
      }
      return next;
    });
    setApprovedCategories(null);
  };

  const handleAccountMappingChange = (sourceName: string, value: string) => {
    if (value === 'external') {
      setAccountMappings((prev) => ({
        ...prev,
        [sourceName]: { sourceName, mode: 'external' },
      }));
      return;
    }
    if (value === 'unmapped') {
      setAccountMappings((prev) => ({
        ...prev,
        [sourceName]: { sourceName, mode: 'unmapped' },
      }));
      return;
    }
    const found = mappableAccounts.find((a) => a.key === value);
    if (found) {
      setAccountMappings((prev) => ({
        ...prev,
        [sourceName]: {
          sourceName,
          mode: 'mapped',
          mappedAccountId: found.id,
          mappedAccountType: found.type,
          mappedAccountName: found.label,
        },
      }));
    }
  };

  const toggleCategoryApproval = (key: string) => {
    const next = new Set(effectiveApprovedCategories);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setApprovedCategories(next);
  };

  const handleExecuteImport = async () => {
    if (!parseResult) return;
    setError(null);
    setIsProcessing(true);
    try {
      const result = await executeMoneyManagerImport({
        parseResult,
        accountMappings,
        approvedCategoryKeys: effectiveApprovedCategories,
        includeNativeOverlaps,
      });
      setImportResult(result);
      setLastParseResult(parseResult);
      if (!result.success) {
        setError(result.error || 'Import failed and was rolled back safely.');
      } else {
        await refreshAllData?.();
        onImportComplete?.(result, parseResult);
      }
      setStep(6);
    } catch (err: any) {
      setError(err?.message || 'Unexpected error during import.');
    } finally {
      setIsProcessing(false);
    }
  };

  const executeConfirmedUndo = async () => {
    if (!confirmUndoBatch) return;
    const batchId = confirmUndoBatch.batchId;
    setUndoBusyBatchId(batchId);
    setError(null);
    try {
      await undoMoneyManagerImportBatch(batchId);
      await refreshAllData?.();
      setConfirmUndoBatch(null);
    } catch (err: any) {
      setError(err?.message || 'Failed to undo import batch.');
    } finally {
      setUndoBusyBatchId(null);
    }
  };

  const existingBatches = settings?.moneyManagerImportBatches || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        <div className="flex items-center gap-2.5" data-ui-v2="">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-accent-primary)]/15 border border-[var(--color-accent-primary)]/30 flex items-center justify-center text-[var(--color-accent-primary)] shrink-0">
            <FileSpreadsheet className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[var(--color-text-primary)] font-heading leading-tight truncate">
              Money Manager Historical Import
            </h3>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Local-only Excel / CSV • Tracking-Only Mode
            </p>
          </div>
        </div>
      }
      size="xl"
    >
      <div className="space-y-4 max-h-[78vh] overflow-y-auto pr-1" data-ui-v2="">
        {/* Persistent Safety Notice */}
        <div className="p-3.5 rounded-2xl bg-[var(--color-bg-elevated)] border border-amber-500/35 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
            <strong className="text-[var(--color-text-primary)] font-semibold">
              Historical Import — Tracking Only.
            </strong>{' '}
            Your existing bank, cash, wallet, card, and investment balances will{' '}
            <span className="font-semibold text-emerald-400">not change</span>. Expected balance impact:{' '}
            <span className="font-mono font-bold text-emerald-400 tabular-nums">₹0</span>. All parsing stays 100% on this device.
          </div>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-6 gap-1.5">
          {([1, 2, 3, 4, 5, 6] as WizardStep[]).map((s) => (
            <button
              key={s}
              type="button"
              disabled={s > step && s !== 6}
              onClick={() => s < step && step !== 6 && setStep(s)}
              className={cn(
                'py-2 px-1 rounded-xl text-[10px] font-semibold transition-all text-center truncate border',
                s === step
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] border-[var(--color-accent-primary)]'
                  : s < step
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] border-[var(--color-border-subtle)] cursor-pointer'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] border-transparent opacity-60 cursor-default'
              )}
            >
              {s}. {STEP_LABELS[s]}
            </button>
          ))}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-400 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{error}</span>
            <button type="button" onClick={() => setError(null)} className="p-0.5 hover:opacity-80" aria-label="Dismiss error">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* STEP 1: SELECT FILE */}
        {step === 1 && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border-2 border-dashed border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] p-7 text-center space-y-3"
            >
              <div className="w-12 h-12 rounded-2xl mx-auto bg-[var(--color-accent-primary)]/15 flex items-center justify-center text-[var(--color-accent-primary)]">
                {isProcessing ? <Loader2 className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                  Select your Money Manager Excel (.xlsx) or CSV (.csv) export
                </p>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md mx-auto">
                  Supports Money Manager Excel exports, multi-sheet workbooks, custom column layouts, and large histories (up to 50,000 rows / 25 MB).
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={handleFileChange}
                className="sr-only"
                id="mm-file-upload-input"
              />
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-6 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] font-semibold text-sm inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isProcessing ? 'Reading workbook…' : 'Choose Excel or CSV File'}</span>
              </button>
            </div>

            {existingBatches.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
                  Previous Money Manager Import Batches ({existingBatches.length})
                </h4>
                <div className="space-y-2">
                  {existingBatches.map((b) => (
                    <div
                      key={b.batchId}
                      className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                          {b.fileName} {b.sheetName ? `• ${b.sheetName}` : ''}
                        </div>
                        <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                          {b.recordCount.toLocaleString('en-IN')} records • Income {fmt(b.incomeTotal)} • Expense {fmt(b.expenseTotal)}
                          {b.dateRange ? ` • ${b.dateRange.start} to ${b.dateRange.end}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={undoBusyBatchId === b.batchId}
                        onClick={() =>
                          setConfirmUndoBatch({
                            batchId: b.batchId,
                            fileName: b.fileName,
                            recordCount: b.recordCount,
                          })
                        }
                        className="min-h-[40px] px-3 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-400 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-rose-500/20 cursor-pointer shrink-0"
                      >
                        {undoBusyBatchId === b.batchId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>Undo Batch</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: SHEET & COLUMN MAPPING */}
        {step === 2 && workbook && activeSheet && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--color-text-primary)] truncate">{workbook.fileName}</div>
                <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                  {workbook.sheets.length} sheet(s) • {activeSheet.rowCount.toLocaleString('en-IN')} rows • Header detection confidence: {activeSheet.confidence}%
                </div>
              </div>
              {workbook.sheets.length > 1 && (
                <select
                  aria-label="Select worksheet"
                  value={sheetIndex}
                  onChange={(e) => handleSheetChange(Number(e.target.value))}
                  className="min-h-[40px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                >
                  {workbook.sheets.map((s, idx) => (
                    <option key={s.name} value={idx}>
                      {s.name} ({s.rowCount} rows)
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {COLUMN_FIELDS.map((field) => (
                <label
                  key={field.key}
                  className="p-2.5 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-1 block"
                >
                  <span className="text-[11px] font-semibold text-[var(--color-text-secondary)]">
                    {field.label} {field.required && <span className="text-rose-400">*</span>}
                  </span>
                  <select
                    value={mapping[field.key] !== undefined ? String(mapping[field.key]) : ''}
                    onChange={(e) => handleColumnChange(field.key, e.target.value)}
                    className="w-full min-h-[38px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                  >
                    <option value="">— Not mapped —</option>
                    {activeSheet.headers.map((h, i) => (
                      <option key={i} value={String(i)}>
                        Col {i + 1}: {h || '(empty)'}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={!parseResult}
                onClick={() => setStep(3)}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <span>Review Mapping & Types</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: ACCOUNT MAPPING, CATEGORIES & AMBIGUOUS TYPES */}
        {step === 3 && parseResult && preview && (
          <div className="space-y-4">
            {/* Source Account Mapping (Reporting Only) */}
            <div className="p-3.5 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2.5">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[var(--color-accent-primary)]" />
                <h4 className="text-xs font-bold text-[var(--color-text-primary)]">
                  Source Accounts ({parseResult.uniqueAccounts.length}) — Reporting Label Only
                </h4>
              </div>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                Mapping links historical records for analytics labels only. Live balances are never modified.
              </p>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {parseResult.uniqueAccounts.map((acc) => {
                  const m = accountMappings[acc];
                  const selectedValue =
                    m?.mode === 'mapped' && m.mappedAccountType && m.mappedAccountId
                      ? `${m.mappedAccountType}:${m.mappedAccountId}`
                      : m?.mode === 'external'
                      ? 'external'
                      : 'unmapped';
                  return (
                    <div key={acc} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 rounded-xl bg-[var(--color-bg-subtle)]">
                      <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">{acc}</span>
                      <select
                        aria-label={`Map account ${acc}`}
                        value={selectedValue}
                        onChange={(e) => handleAccountMappingChange(acc, e.target.value)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                      >
                        <option value="external">Keep as external historical account</option>
                        <option value="unmapped">Leave unmapped</option>
                        {mappableAccounts.map((a) => (
                          <option key={a.key} value={a.key}>
                            Label as: {a.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category Plan */}
            <div className="p-3.5 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[var(--color-accent-primary)]" />
                  <h4 className="text-xs font-bold text-[var(--color-text-primary)]">
                    Categories & Subcategories ({preview.categoryPlan.length})
                  </h4>
                </div>
                <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                  {preview.categoryPlan.filter((c) => c.action === 'reuse').length} reused •{' '}
                  {preview.categoryPlan.filter((c) => c.action !== 'reuse').length} new
                </span>
              </div>
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {preview.categoryPlan.map((c) => {
                  const checked = effectiveApprovedCategories.has(c.key);
                  return (
                    <label
                      key={c.key}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--color-bg-subtle)] text-xs cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategoryApproval(c.key)}
                          className="w-4 h-4 accent-[var(--color-accent-primary)]"
                        />
                        <span className={cn('font-semibold text-[10px] uppercase', c.type === 'INCOME' ? 'text-emerald-400' : 'text-rose-400')}>
                          {c.type === 'INCOME' ? 'INC' : 'EXP'}
                        </span>
                        <span className="text-[var(--color-text-primary)] truncate">
                          {c.sourceCategory} • {c.sourceSubcategory}
                        </span>
                      </div>
                      <span className="text-[10.5px] text-[var(--color-text-muted)] shrink-0 tabular-nums">
                        {c.action === 'reuse' ? 'Reuse' : c.action === 'create_subcategory' ? 'New sub' : 'New cat'} ({c.count})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Ambiguous Rows Review */}
            {preview.ambiguousRows.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{preview.ambiguousRows.length} Ambiguous Rows Need Classification</span>
                </div>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {preview.ambiguousRows.slice(0, 50).map((r) => (
                    <div key={r.rowNumber} className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-[var(--color-bg-subtle)]">
                      <span className="truncate text-[var(--color-text-primary)]">
                        Row {r.rowNumber}: {r.date} • {r.categoryName} • {fmt(r.amount)} ({r.rawType || 'blank'})
                      </span>
                      <select
                        value={typeOverrides[r.rowNumber] || 'AMBIGUOUS'}
                        onChange={(e) =>
                          setTypeOverrides((prev) => ({
                            ...prev,
                            [r.rowNumber]: e.target.value as MoneyManagerResolvedType,
                          }))
                        }
                        className="min-h-[32px] px-2 rounded-lg bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)]"
                      >
                        <option value="AMBIGUOUS">Skip</option>
                        <option value="INCOME">Income</option>
                        <option value="EXPENSE">Expense</option>
                        <option value="TRANSFER">Transfer</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Preview Records</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: PREVIEW */}
        {step === 4 && preview && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase font-semibold text-[var(--color-text-muted)]">Ready to Import</div>
                <div className="text-lg font-bold text-[var(--color-text-primary)] tabular-nums">
                  {preview.readyRows.length.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase font-semibold text-emerald-400">Income ({preview.incomeCount})</div>
                <div className="text-lg font-bold text-emerald-400 tabular-nums">{fmt(preview.incomeTotal)}</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase font-semibold text-rose-400">Expenses ({preview.expenseCount})</div>
                <div className="text-lg font-bold text-rose-400 tabular-nums">{fmt(preview.expenseTotal)}</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)]">
                <div className="text-[10px] uppercase font-semibold text-[var(--color-text-muted)]">Net Cashflow</div>
                <div className="text-lg font-bold text-[var(--color-text-primary)] tabular-nums">{fmt(preview.netCashflow)}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--color-text-secondary)]">
              <span>Transfers excluded from Income/Expense: <strong className="tabular-nums">{preview.transferCount}</strong></span>
              <span>Duplicates skipped: <strong className="tabular-nums">{preview.skippedDuplicates.length}</strong></span>
              <span>Invalid rows: <strong className="tabular-nums">{preview.invalidRows.length}</strong></span>
              {preview.dateRange && (
                <span>Date range: <strong className="tabular-nums">{preview.dateRange.start} → {preview.dateRange.end}</strong></span>
              )}
            </div>

            {preview.nativeOverlapWarnings.length > 0 && (
              <label className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/35 flex items-center justify-between gap-3 text-xs cursor-pointer">
                <span className="text-amber-300">
                  {preview.nativeOverlapWarnings.length} record(s) look similar (same date, type & amount) to existing native Afinity entries.
                </span>
                <span className="flex items-center gap-1.5 shrink-0 font-semibold text-[var(--color-text-primary)]">
                  <input
                    type="checkbox"
                    checked={includeNativeOverlaps}
                    onChange={(e) => setIncludeNativeOverlaps(e.target.checked)}
                    className="w-4 h-4 accent-[var(--color-accent-primary)]"
                  />
                  Include
                </span>
              </label>
            )}

            <div className="rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
              <div className="px-3 py-2 bg-[var(--color-bg-elevated)] text-[11px] font-semibold text-[var(--color-text-muted)] flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5" />
                <span>Sample Preview (first 25 of {preview.readyRows.length.toLocaleString('en-IN')} ready rows)</span>
              </div>
              <div className="max-h-56 overflow-y-auto divide-y divide-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]">
                {preview.readyRows.slice(0, 25).map((r) => (
                  <div key={r.sourceFingerprint} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-[var(--color-text-primary)] font-medium truncate">
                        {r.categoryName} • {r.subcategoryName}
                        {r.description ? ` — ${r.description}` : ''}
                      </div>
                      <div className="text-[10.5px] text-[var(--color-text-muted)] tabular-nums">
                        {r.date} • {r.accountName} • Tracking Only
                      </div>
                    </div>
                    <span
                      className={cn(
                        'font-mono font-bold tabular-nums shrink-0',
                        r.resolvedType === 'INCOME'
                          ? 'text-emerald-400'
                          : r.resolvedType === 'TRANSFER'
                          ? 'text-[var(--color-info)]'
                          : 'text-rose-400'
                      )}
                    >
                      {r.resolvedType === 'INCOME' ? '+' : r.resolvedType === 'TRANSFER' ? '↔ ' : '−'}
                      {fmt(r.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => setStep(5)}
                className="min-h-[44px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Proceed to Confirm</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: CONFIRM */}
        {step === 5 && preview && (
          <div className="space-y-4">
            <div className="p-5 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] space-y-3 text-center">
              <Layers className="w-9 h-9 text-[var(--color-accent-primary)] mx-auto" />
              <h4 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
                Confirm Historical Tracking-Only Import
              </h4>
              <p className="text-xs text-[var(--color-text-secondary)] max-w-lg mx-auto leading-relaxed">
                This will atomically import <strong className="tabular-nums">{preview.readyRows.length.toLocaleString('en-IN')}</strong> records as{' '}
                <strong className="text-amber-400">TRACKING_ONLY</strong>. Every single live bank, cash, wallet, card, FD, investment, IPO, receivable, payable, snapshot, and balance-history record is verified unchanged before completion.
              </p>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/35 text-xs font-bold text-emerald-400">
                <ShieldCheck className="w-4 h-4" />
                <span className="tabular-nums">Expected Balance Impact: ₹0.00</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setStep(4)}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                disabled={isProcessing || preview.readyRows.length === 0}
                onClick={handleExecuteImport}
                className="min-h-[44px] px-6 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-sm font-bold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{isProcessing ? 'Importing & Verifying…' : 'Confirm & Import'}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 6: SUMMARY & RECONCILIATION */}
        {step === 6 && importResult && (
          <div className="space-y-4">
            <div
              className={cn(
                'p-5 rounded-2xl border text-center space-y-2',
                importResult.success
                  ? 'bg-emerald-500/10 border-emerald-500/35'
                  : 'bg-rose-500/10 border-rose-500/35'
              )}
            >
              {importResult.success ? (
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              ) : (
                <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
              )}
              <h4 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
                {importResult.success ? 'Import Complete & Balances Verified Unchanged' : 'Import Rolled Back Safely'}
              </h4>
              <p className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                {importResult.batch.recordCount.toLocaleString('en-IN')} imported • {importResult.skippedDuplicateCount} duplicates skipped •{' '}
                {importResult.createdCategoriesCount} new categories • {importResult.createdSubcategoriesCount} new subcategories
              </p>
              <p className="text-xs font-semibold text-emerald-400">
                Per-entity balance verification: {importResult.balanceComparison.identical ? 'ALL BALANCES UNCHANGED (₹0 DIFF)' : `${importResult.balanceComparison.entityDifferences.length} difference(s)`}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {importResult.success && lastParseResult && onOpenReconciliation && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenReconciliation(lastParseResult, importResult);
                    handleClose();
                  }}
                  className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Open Reconciliation Report</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
      <CashflowConfirmModal
        isOpen={Boolean(confirmUndoBatch)}
        title="Undo Money Manager Import Batch"
        subtitle={confirmUndoBatch?.fileName}
        description="Removes only the Tracking-Only records imported in this batch. Native Afinity records, other import batches, and live account balances remain untouched."
        detailLines={
          confirmUndoBatch
            ? [
                `${confirmUndoBatch.recordCount.toLocaleString('en-IN')} record(s) will be deleted`,
                'Expected live balance impact: ₹0.00',
              ]
            : undefined
        }
        confirmLabel="Undo Import Batch"
        tone="danger"
        isBusy={Boolean(undoBusyBatchId)}
        confirmId="confirm-mm-import-undo-btn"
        onConfirm={executeConfirmedUndo}
        onCancel={() => setConfirmUndoBatch(null)}
      />
    </Modal>
  );
};
