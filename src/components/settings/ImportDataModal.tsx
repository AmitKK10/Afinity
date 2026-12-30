import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileJson,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ShieldCheck,
  RotateCcw,
  ChevronRight,
  Search,
  Check,
  Download,
  Database,
  Building2,
  CreditCard,
  TrendingUp,
  Banknote,
  Smartphone,
  BookOpen,
  History,
  X,
  Sparkles,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  parseAndValidateImportFile,
  executeImport,
  ParsedImportData,
  ImportStrategy,
  ImportCategory,
  CATEGORY_META,
  ImportExecutionResult,
} from '../../services/importService';
import { formatRupee, formatFinancialDate } from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface ImportDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
  onOpenCsvModal?: () => void;
}

export const ImportDataModal: React.FC<ImportDataModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
}) => {
  const navigate = useNavigate();
  const { refreshAllData, exportBackup } = useFinancialData();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isParsing, setIsParsing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const isImportingRef = useRef(false);
  const [parsedData, setParsedData] = useState<ParsedImportData | null>(null);
  const [selectedStrategy, setSelectedStrategy] = useState<ImportStrategy>('merge');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'new' | 'update' | 'unchanged'>('all');
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);
  const [executionResult, setExecutionResult] = useState<ImportExecutionResult | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetModal = () => {
    setStep(1);
    setIsParsing(false);
    setIsImporting(false);
    setParsedData(null);
    setSelectedStrategy('merge');
    setSelectedCategoryTab('all');
    setSearchQuery('');
    setFilterStatus('all');
    setReplaceConfirmed(false);
    setExecutionResult(null);
    setIsDragOver(false);
    setValidationError(null);
  };

  const handleFileProcess = async (file: File) => {
    setValidationError(null);
    setIsParsing(true);
    try {
      const text = await file.text();
      const result = await parseAndValidateImportFile(text, file.name, file.size);
      if (!result.isValid) {
        setValidationError(
          result.validationErrors.length > 0
            ? result.validationErrors.join('. ')
            : 'Unrecognized file schema or empty dataset.'
        );
        setParsedData(null);
      } else {
        setParsedData(result);
        setStep(2);
      }
    } catch (err: any) {
      setValidationError(err?.message || 'Failed to read or parse the selected file.');
      setParsedData(null);
    } finally {
      setIsParsing(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileProcess(file);
    }
  };

  const handleDownloadSafetyBackup = async () => {
    try {
      const data = await exportBackup();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `afinity_safety_backup_before_import_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      onSuccessToast('Safety backup exported (unencrypted JSON)');
    } catch {
      onSuccessToast('Failed to generate safety backup');
    }
  };

  const handleProceedToImport = async () => {
    if (!parsedData || isImportingRef.current || isImporting || isParsing) return;

    if (selectedStrategy === 'replace' && !parsedData.canFullReplace) {
      setValidationError(
        'Full Vault Replace is disabled for CSV or partial imports. Choose Merge & Update or Add New Only.'
      );
      return;
    }

    if (selectedStrategy === 'replace' && step === 2) {
      setValidationError(null);
      setStep(3);
      return;
    }

    setValidationError(null);
    isImportingRef.current = true;
    setIsImporting(true);
    try {
      const res = await executeImport(parsedData, selectedStrategy);
      if (res.success) {
        await refreshAllData();
        setExecutionResult(res);
        setStep(4);
        onSuccessToast(
          res.warnings && res.warnings.length > 0
            ? `Imported ${res.addedCount + res.updatedCount} records with ${res.warnings.length} notice(s)`
            : `Successfully imported ${res.addedCount + res.updatedCount} records`
        );
      } else {
        setValidationError(
          res.errors.join('. ') || 'Import failed during database transaction. Vault unchanged.'
        );
      }
    } catch (err: any) {
      setValidationError(
        err?.message || 'An unexpected error occurred during import. Vault unchanged.'
      );
    } finally {
      isImportingRef.current = false;
      setIsImporting(false);
    }
  };

  const filteredDiffItems = (parsedData?.diffItems || []).filter((item) => {
    if (selectedCategoryTab !== 'all' && item.category !== selectedCategoryTab) return false;
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !item.name?.toLowerCase().includes(q) &&
        !item.subtitle?.toLowerCase().includes(q) &&
        !item.categoryLabel?.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const getCategoryIcon = (cat: ImportCategory) => {
    const cls = 'w-3.5 h-3.5 text-[var(--color-text-muted)]';
    switch (cat) {
      case 'bankAccounts': return <Building2 className={cls} />;
      case 'fixedDeposits': return <Layers className={cls} />;
      case 'cashHoldings': return <Banknote className={cls} />;
      case 'wallets': return <Smartphone className={cls} />;
      case 'creditCards': return <CreditCard className={cls} />;
      case 'creditLimitGroups': return <Layers className={cls} />;
      case 'investmentHoldings': return <TrendingUp className={cls} />;
      case 'ipoApplications': return <Sparkles className={cls} />;
      case 'khatabookEntries': return <BookOpen className={cls} />;
      case 'snapshots': return <History className={cls} />;
      default: return <Database className={cls} />;
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      disableClose={isImporting}
      closeOnBackdrop={!isImporting}
      closeOnEscape={!isImporting}
      onClose={() => {
        if (isImporting) return;
        resetModal();
        onClose();
      }}
      title={
        <div className="flex items-center gap-2.5" data-ui-v2="true">
          <div className="w-9 h-9 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
            <UploadCloud className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold font-heading text-[var(--color-text-primary)] leading-tight truncate">
              Import Financial Data
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Validate Afinity JSON backups or CSV ledgers before committing
            </p>
          </div>
        </div>
      }
      maxWidth="max-w-3xl"
    >
      <div id="import-data-modal" data-ui-v2="true" className="space-y-4 py-1">
        {/* Step Indicator */}
        <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)] border-b border-[var(--color-border-subtle)] pb-2.5">
          {(['1. File', '2. Review & Strategy', '3. Confirm', '4. Complete'] as const).map((label, idx) => {
            const num = (idx + 1) as 1 | 2 | 3 | 4;
            const active = step === num;
            const done = step > num;
            return (
              <span
                key={label}
                className={cn(
                  'whitespace-nowrap',
                  active && 'font-semibold text-[var(--color-accent-primary-hover)]',
                  done && 'text-[var(--color-positive)]'
                )}
              >
                {label}
              </span>
            );
          })}
        </div>

        {/* STEP 1: FILE SELECTION */}
        {step === 1 && (
          <div className="space-y-4">
            {validationError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)] flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <strong className="font-semibold block">File Validation Failed</strong>
                  <p className="leading-relaxed">{validationError}</p>
                </div>
              </div>
            )}

            <button
              type="button"
              onDrop={handleDrop}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'w-full p-8 sm:p-10 rounded-2xl border-2 border-dashed transition-colors cursor-pointer text-center flex flex-col items-center justify-center gap-3',
                isDragOver
                  ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                  : 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-border-highlight)]'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.csv,text/csv,application/json"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <div className="w-12 h-12 rounded-2xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] flex items-center justify-center text-[var(--color-accent-primary-hover)]">
                <UploadCloud className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
                  {isParsing
                    ? 'Validating file contents…'
                    : isDragOver
                    ? 'Drop file to inspect'
                    : 'Choose or drop an Afinity backup or CSV'}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] max-w-md">
                  Accepts unencrypted Afinity JSON snapshots (<code className="font-mono">.json</code>) and Master/Table CSV ledgers (<code className="font-mono">.csv</code>). Everything is parsed locally in your browser.
                </p>
              </div>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-1">
                <div className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                  <ShieldCheck className="w-4 h-4 text-[var(--color-positive)]" />
                  <span>Preview Before Write</span>
                </div>
                <p className="text-[var(--color-text-muted)] leading-relaxed">
                  Inspect additions, modifications, and checksum integrity before touching a single stored record.
                </p>
              </div>
              <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-1">
                <div className="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                  <Database className="w-4 h-4 text-[var(--color-info)]" />
                  <span>Supported Ledgers</span>
                </div>
                <p className="text-[var(--color-text-muted)] leading-relaxed">
                  Banks, FDs, Cash, Wallets, Credit Cards, Investments, IPOs, Khatabook, Categories, Cashflow &amp; Snapshots.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PREVIEW & STRATEGY */}
        {step === 2 && parsedData && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
                  {parsedData.format === 'json' ? (
                    <FileJson className="w-5 h-5" />
                  ) : (
                    <FileSpreadsheet className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-semibold font-heading text-[var(--color-text-primary)] truncate">
                    {parsedData.fileName}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                    {parsedData.format === 'json'
                      ? 'JSON Vault Backup'
                      : parsedData.format === 'master_csv'
                      ? 'Master CSV'
                      : 'Table CSV'}{' '}
                    · {(parsedData.fileSize / 1024).toFixed(1)} KB · {parsedData.totalRecordsCount} records
                    {parsedData.backupVersion ? ` · v${parsedData.backupVersion}` : ''}
                    {parsedData.databaseVersion !== undefined ? ` (DB v${parsedData.databaseVersion})` : ''}
                    {parsedData.exportedAt ? ` · ${formatFinancialDate(parsedData.exportedAt)}` : ''}
                  </p>
                  {parsedData.format === 'json' && (
                    <p className="text-[11px] font-medium">
                      Integrity:{' '}
                      {parsedData.checksumValid === true && parsedData.checksumAlgorithm === 'sha256' ? (
                        <span className="text-[var(--color-positive)]">SHA-256 Verified</span>
                      ) : parsedData.checksumValid === true && parsedData.checksumAlgorithm === 'fnv-fallback' ? (
                        <span className="text-[var(--color-warning)]">Fallback Checksum (FNV)</span>
                      ) : parsedData.checksumValid === false ? (
                        <span className="text-[var(--color-negative)]">Checksum Mismatch — Blocked</span>
                      ) : (
                        <span className="text-[var(--color-warning)]">Legacy Unverified (no checksum)</span>
                      )}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer shrink-0"
              >
                Change File
              </button>
            </div>

            {validationError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)] flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            {parsedData.warnings && parsedData.warnings.length > 0 && (
              <div className="p-3 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[11px] text-[var(--color-warning)] space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Compatibility &amp; Integrity Notices</span>
                </div>
                {parsedData.warnings.map((w, idx) => (
                  <p key={idx} className="pl-5 text-[var(--color-text-secondary)]">
                    • {w}
                  </p>
                ))}
              </div>
            )}

            {/* Differential Counters */}
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  ['new', 'New', `+${parsedData.counts.newCount}`, 'text-[var(--color-positive)]'],
                  ['update', 'Updates', `${parsedData.counts.updateCount}`, 'text-[var(--color-warning)]'],
                  ['unchanged', 'Identical', `${parsedData.counts.unchangedCount}`, 'text-[var(--color-text-muted)]'],
                ] as const
              ).map(([status, label, value, colorClass]) => {
                const active = filterStatus === status;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilterStatus(active ? 'all' : status)}
                    className={cn(
                      'p-3 rounded-xl border text-left cursor-pointer transition-colors',
                      active
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                        : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                    )}
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] block">
                      {label}
                    </span>
                    <span className={cn('text-lg font-semibold font-heading af-tabular-num', colorClass)}>
                      {value}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Category Strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryTab('all')}
                className={cn(
                  'min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border',
                  selectedCategoryTab === 'all'
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                All ({parsedData.totalRecordsCount})
              </button>
              {parsedData.categoriesPresent.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategoryTab(cat)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer border inline-flex items-center gap-1.5',
                    selectedCategoryTab === cat
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                      : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  )}
                >
                  {getCategoryIcon(cat)}
                  <span>{CATEGORY_META[cat]?.label || cat}</span>
                  <span className="af-tabular-num text-[11px] opacity-75">
                    {parsedData.counts.byCategory[cat]?.total || 0}
                  </span>
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--color-text-dim)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter preview records by name, institution, or category…"
                className="w-full min-h-[42px] pl-9 pr-9 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-highlight)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Itemized Record Preview */}
            <div className="max-h-56 overflow-y-auto divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-primary)]">
              {filteredDiffItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-[var(--color-text-muted)]">
                  No records match the active filter.
                </p>
              ) : (
                filteredDiffItems.map((item) => (
                  <div
                    key={`${item.category}_${item.id}`}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[var(--color-bg-subtle)] flex items-center justify-center shrink-0">
                        {getCategoryIcon(item.category)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[var(--color-text-primary)] truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-[var(--color-text-muted)] truncate">
                          {item.categoryLabel}
                          {item.subtitle ? ` · ${item.subtitle}` : ''}
                        </p>
                        {item.diffSummary && item.diffSummary.length > 0 && (
                          <p className="text-[10px] text-[var(--color-warning)] truncate font-mono">
                            {item.diffSummary.join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {item.amountOrValue !== undefined && (
                        <span className="font-mono font-semibold text-[var(--color-text-primary)] af-tabular-num">
                          {formatRupee(item.amountOrValue)}
                        </span>
                      )}
                      <span
                        className={cn(
                          'text-[10px] font-semibold uppercase',
                          item.status === 'new' && 'text-[var(--color-positive)]',
                          item.status === 'update' && 'text-[var(--color-warning)]',
                          item.status === 'unchanged' && 'text-[var(--color-text-dim)]'
                        )}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Strategy Selection */}
            <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
              <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
                Import Strategy
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: 'merge' as ImportStrategy,
                    title: 'Merge & Update',
                    desc: 'Updates matching records and inserts new ones. Never deletes untouched records.',
                    disabled: false,
                  },
                  {
                    id: 'add_only' as ImportStrategy,
                    title: 'Add New Only',
                    desc: 'Only inserts missing records. Existing entries remain untouched.',
                    disabled: false,
                  },
                  {
                    id: 'replace' as ImportStrategy,
                    title: 'Replace Vault',
                    desc: parsedData.canFullReplace
                      ? 'Replaces all 20 stores atomically. Device passcodes stay intact.'
                      : 'Disabled for CSV or partial files to protect unrelated stores.',
                    disabled: !parsedData.canFullReplace,
                  },
                ].map((opt) => {
                  const active = selectedStrategy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={opt.disabled}
                      aria-pressed={active}
                      onClick={() => !opt.disabled && setSelectedStrategy(opt.id)}
                      className={cn(
                        'p-3.5 rounded-xl border text-left transition-colors flex flex-col justify-between gap-1.5',
                        opt.disabled
                          ? 'opacity-50 cursor-not-allowed border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]'
                          : active && opt.id === 'replace'
                          ? 'cursor-pointer border-[var(--color-negative-border)] bg-[var(--color-negative-soft)]'
                          : active
                          ? 'cursor-pointer border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)]'
                          : 'cursor-pointer border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] hover:border-[var(--color-border-strong)]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            'text-xs font-semibold font-heading',
                            opt.id === 'replace' && !opt.disabled
                              ? 'text-[var(--color-negative)]'
                              : 'text-[var(--color-text-primary)]'
                          )}
                        >
                          {opt.title}
                        </span>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />}
                      </div>
                      <p className="text-[11px] text-[var(--color-text-muted)] leading-snug">
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => void handleProceedToImport()}
                disabled={isImporting}
                className={cn(
                  'flex-1 min-h-[44px] px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50',
                  selectedStrategy === 'replace'
                    ? 'bg-[var(--color-negative)] text-white'
                    : 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                )}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isImporting
                    ? 'Importing…'
                    : selectedStrategy === 'replace'
                    ? 'Review & Confirm Replace'
                    : selectedStrategy === 'add_only'
                    ? `Import ${parsedData.counts.newCount} New Records`
                    : `Merge (${parsedData.counts.newCount} new, ${parsedData.counts.updateCount} updates)`}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: STRICT REPLACE CONFIRMATION */}
        {step === 3 && parsedData && (
          <div className="space-y-4 py-1">
            <div className="p-4 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] flex items-start gap-3 text-xs">
              <AlertTriangle className="w-5 h-5 text-[var(--color-negative)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold font-heading text-[var(--color-negative)]">
                  Confirm Full Vault Replacement
                </h3>
                <p className="text-[var(--color-text-primary)] leading-relaxed">
                  All financial records across AfinityDB&apos;s 20 stores will be replaced atomically with{' '}
                  <strong>{parsedData.fileName}</strong> ({parsedData.totalRecordsCount} records).
                </p>
                <p className="text-[var(--color-text-secondary)]">
                  Your device-local passcode hash and WebAuthn credentials remain untouched. If anything fails mid-transaction, IndexedDB rolls back completely.
                </p>
              </div>
            </div>

            {validationError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-xs text-[var(--color-negative)]"
              >
                {validationError}
              </div>
            )}

            <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <strong className="font-semibold text-[var(--color-text-primary)] block">
                  Save Unencrypted Safety Backup First
                </strong>
                <span className="text-[var(--color-text-muted)]">
                  Downloads a local JSON snapshot of your current vault before replacement.
                </span>
              </div>
              <button
                type="button"
                onClick={() => void handleDownloadSafetyBackup()}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save Backup</span>
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] cursor-pointer text-xs text-[var(--color-text-primary)]">
              <input
                type="checkbox"
                checked={replaceConfirmed}
                onChange={(e) => setReplaceConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--color-negative)] cursor-pointer"
              />
              <span>
                I understand this will replace my current local vault with the selected backup file.
              </span>
            </label>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
              >
                Cancel &amp; Use Merge
              </button>
              <button
                type="button"
                onClick={() => void handleProceedToImport()}
                disabled={!replaceConfirmed || isImporting}
                className="flex-1 min-h-[44px] px-4 rounded-xl bg-[var(--color-negative)] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isImporting ? 'Replacing Vault…' : 'Replace Vault Now'}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: SUMMARY */}
        {step === 4 && executionResult && (
          <div className="space-y-4 py-1">
            <div className="p-5 rounded-2xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-center space-y-2">
              <CheckCircle2 className="w-9 h-9 text-[var(--color-positive)] mx-auto" />
              <h3 className="text-base font-semibold font-heading text-[var(--color-text-primary)]">
                Import Completed
              </h3>
              <p className="text-xs text-[var(--color-text-secondary)] af-tabular-num">
                Processed <strong>{executionResult.totalProcessed}</strong> records in {executionResult.durationMs}ms using{' '}
                {executionResult.strategy === 'merge'
                  ? 'Merge & Update'
                  : executionResult.strategy === 'add_only'
                  ? 'Add New Only'
                  : 'Full Replace'}.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--color-text-primary)]">Ledger Breakdown</span>
                <span className="font-mono text-[11px] text-[var(--color-text-muted)] af-tabular-num">
                  +{executionResult.addedCount} added · {executionResult.updatedCount} updated
                </span>
              </div>
              <div className="divide-y divide-[var(--color-border-subtle)] text-xs">
                {executionResult.categoryBreakdown.map((cat) => (
                  <div key={cat.category} className="py-2 flex items-center justify-between">
                    <span className="text-[var(--color-text-secondary)]">{cat.category}</span>
                    <span className="font-mono font-semibold text-[var(--color-positive)] af-tabular-num">
                      {cat.added + cat.updated}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/accounts');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Accounts</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/investments');
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Investments</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Dashboard</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
