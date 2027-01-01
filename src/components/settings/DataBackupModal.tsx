import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  FileText,
  Hash,
  ShieldAlert,
  ShieldCheck,
  Upload,
  UploadCloud,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import type { BackupValidationReport, ExportedBackupData } from '../../types';
import { formatFinancialDate } from '../../utils/formatters';
import { downloadCsvFile, generateRepositoryCsvs } from '../../utils/csvExporter';
import {
  executeAtomicRestore,
  MAX_BACKUP_FILE_SIZE_BYTES,
  validateBackupPayload,
} from '../../services/backupRestoreService';

interface DataBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
  onOpenCsvModal?: () => void;
  onOpenImportModal?: () => void;
  onOpenPdfModal?: () => void;
}

export const DataBackupModal: React.FC<DataBackupModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
  onOpenCsvModal,
  onOpenImportModal,
  onOpenPdfModal,
}) => {
  const {
    bankAccounts,
    fixedDeposits,
    cashHoldings,
    wallets,
    creditCards,
    investments,
    sips,
    khatabookEntries,
    transfers,
    snapshots,
    balanceHistory,
    auditEvents,
    cashflowTransactions,
    transactionCategories,
    exportBackup,
    refreshAllData,
  } = useFinancialData();

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const isRestoringRef = useRef(false);
  const [restorePhase, setRestorePhase] = useState<
    'idle' | 'reading' | 'validating' | 'ready' | 'restoring' | 'failed'
  >('idle');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [selectedFileSize, setSelectedFileSize] = useState(0);
  const [pendingBackup, setPendingBackup] = useState<ExportedBackupData | null>(null);
  const [validationReport, setValidationReport] = useState<BackupValidationReport | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [replaceConfirmed, setReplaceConfirmed] = useState(false);

  const resetRestoreState = () => {
    setPendingBackup(null);
    setValidationReport(null);
    setValidationError(null);
    setSelectedFileName('');
    setSelectedFileSize(0);
    setReplaceConfirmed(false);
    setRestorePhase('idle');
  };

  const handleExport = async () => {
    if (isExporting || isExportingCsv || isRestoring) return;
    setIsExporting(true);
    try {
      const data = await exportBackup();
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `afinity_vault_backup_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      const algLabel = data.metadata?.checksumAlgorithm === 'sha256' ? 'SHA-256' : 'fallback';
      onSuccessToast(`Unencrypted JSON backup (v2.1) exported with ${algLabel} checksum`);
      onClose();
    } catch {
      onSuccessToast('Export failed. Please check local storage permissions.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMasterCsv = async () => {
    if (isExporting || isExportingCsv || isRestoring) return;
    setIsExportingCsv(true);
    try {
      const data = await exportBackup({ recordAudit: false });
      const { masterCsv } = generateRepositoryCsvs(data);
      const timestamp = new Date().toISOString().slice(0, 10);
      downloadCsvFile(masterCsv, `afinity_complete_financial_vault_${timestamp}.csv`);
      onSuccessToast('Combined CSV spreadsheet exported');
      onClose();
    } catch {
      onSuccessToast('CSV export failed');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError(null);
    setValidationReport(null);
    setPendingBackup(null);
    setReplaceConfirmed(false);
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFileName(file.name);
    setSelectedFileSize(file.size);

    if (file.size > MAX_BACKUP_FILE_SIZE_BYTES) {
      setRestorePhase('failed');
      setValidationError(
        `File exceeds maximum allowed size (${Math.round(MAX_BACKUP_FILE_SIZE_BYTES / (1024 * 1024))} MB).`
      );
      e.target.value = '';
      return;
    }

    setRestorePhase('reading');
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        setRestorePhase('validating');
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        const report = await validateBackupPayload(parsed, {
          fileSizeBytes: file.size,
          requireCompleteBackup: true,
        });
        setValidationReport(report);

        if (!report.isValid) {
          setRestorePhase('failed');
          setValidationError(
            report.errors.length > 0
              ? report.errors.join(' · ')
              : 'Backup validation failed. Unsupported or corrupted schema.'
          );
          setPendingBackup(null);
        } else {
          setPendingBackup(parsed as ExportedBackupData);
          setRestorePhase('ready');
        }
      } catch (err: any) {
        setRestorePhase('failed');
        setValidationError(err?.message || 'Corrupted or unreadable JSON backup file.');
        setPendingBackup(null);
        setValidationReport(null);
      }
    };
    reader.onerror = () => {
      setRestorePhase('failed');
      setValidationError('Could not read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup || isRestoringRef.current || isRestoring || !replaceConfirmed) return;
    isRestoringRef.current = true;
    setIsRestoring(true);
    setRestorePhase('restoring');
    setValidationError(null);
    try {
      const result = await executeAtomicRestore(pendingBackup, {
        fileSizeBytes: selectedFileSize,
      });
      await refreshAllData();
      resetRestoreState();
      if (result.warnings && result.warnings.length > 0) {
        onSuccessToast(
          `Vault restored atomically with ${result.warnings.length} notice(s). Device lock preserved.`
        );
      } else {
        onSuccessToast('Vault restored atomically across all 20 stores.');
      }
      onClose();
    } catch (err: any) {
      setRestorePhase('failed');
      setValidationError(
        err?.message || 'Restore failed before commit. Existing database remains unchanged.'
      );
    } finally {
      isRestoringRef.current = false;
      setIsRestoring(false);
    }
  };

  const liveCounts: ReadonlyArray<[string, number]> = [
    ['Bank Accounts', bankAccounts.length],
    ['Fixed Deposits', fixedDeposits?.length || 0],
    ['Cash Vaults', cashHoldings.length],
    ['Wallets', wallets.length],
    ['Credit Cards', creditCards.length],
    ['Investments', investments.length],
    ['SIP Mandates', sips?.length || 0],
    ['Khatabook', khatabookEntries.length],
    ['Cashflow Txns', cashflowTransactions?.length || 0],
    ['Categories', transactionCategories?.length || 0],
    ['Transfers', transfers?.length || 0],
    ['Snapshots', snapshots.length],
    ['Balance Logs', balanceHistory.length],
    ['Audit Events', auditEvents.length],
  ];

  return (
    <Modal
      isOpen={isOpen}
      size="lg"
      disableClose={isRestoring}
      closeOnBackdrop={!isRestoring}
      closeOnEscape={!isRestoring}
      onClose={() => {
        if (isRestoring) return;
        resetRestoreState();
        onClose();
      }}
      title="Vault Recovery Center"
      subtitle="Unencrypted JSON snapshots (v2.1), SHA-256 verification & atomic restore"
    >
      <div data-ui-v2="" className="space-y-4">
        {/* Reading / Validating state */}
        {(restorePhase === 'reading' || restorePhase === 'validating') && (
          <div className="p-3.5 rounded-2xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-xs text-[var(--color-text-primary)] flex items-center gap-2.5">
            <Hash className="w-4 h-4 text-[var(--color-accent-primary-hover)] shrink-0" />
            <span>
              {restorePhase === 'reading'
                ? `Reading ${selectedFileName}…`
                : `Validating schema, checksum & relationships for ${selectedFileName}…`}
            </span>
          </div>
        )}

        {/* Staged Pre-Restore Validation Report */}
        {pendingBackup && validationReport ? (
          <div className="space-y-4">
            <div className="p-4 sm:p-5 rounded-2xl border border-[var(--color-border-highlight)] bg-[var(--color-bg-subtle)] space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-text-primary)] min-w-0">
                  <FileJson className="w-4 h-4 text-[var(--color-accent-primary-hover)] shrink-0" />
                  <span className="truncate">{selectedFileName || 'Validated backup file'}</span>
                </div>
                <span className="text-[11px] af-tabular-num text-[var(--color-text-dim)] shrink-0">
                  v{validationReport.backupVersion} · DB v{validationReport.databaseVersion}
                </span>
              </div>

              <div className="flex items-center flex-wrap gap-2 text-xs px-3 py-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
                <Hash className="w-3.5 h-3.5 text-[var(--color-text-muted)] shrink-0" />
                <span className="text-[var(--color-text-muted)]">Integrity check:</span>
                {validationReport.checksumValid === true && validationReport.checksumAlgorithm === 'sha256' ? (
                  <span className="text-[var(--color-positive)] font-semibold inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> SHA-256 Verified
                  </span>
                ) : validationReport.checksumValid === true && validationReport.checksumAlgorithm === 'fnv-fallback' ? (
                  <span className="text-[var(--color-warning)] font-semibold">
                    Fallback checksum matched (FNV — non-cryptographic)
                  </span>
                ) : validationReport.checksumValid === false ? (
                  <span className="text-[var(--color-negative)] font-semibold">
                    Checksum mismatch — restore blocked
                  </span>
                ) : (
                  <span className="text-[var(--color-warning)] font-semibold">
                    Legacy backup — no embedded checksum
                  </span>
                )}
              </div>

              <p className="text-xs text-[var(--color-text-secondary)] af-tabular-num">
                Exported:{' '}
                <strong className="text-[var(--color-text-primary)]">
                  {validationReport.createdAt ? formatFinancialDate(validationReport.createdAt) : 'Unknown'}
                </strong>{' '}
                · Total records:{' '}
                <strong className="text-[var(--color-text-primary)]">{validationReport.totalRecords}</strong>
              </p>

              {/* Full 20-Store Inventory */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 pt-2 border-t border-[var(--color-border-subtle)] text-[11px] af-tabular-num">
                {Object.entries(validationReport.storeCounts).map(([storeName, count]) => (
                  <div key={storeName} className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
                    <span className="truncate">{storeName}</span>
                    <span className="text-[var(--color-text-primary)] font-semibold">{count}</span>
                  </div>
                ))}
              </div>

              {validationReport.warnings.length > 0 && (
                <div className="p-3 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[11px] text-[var(--color-text-secondary)] space-y-1">
                  <p className="font-semibold text-[var(--color-warning)] flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Validation notices</span>
                  </p>
                  {validationReport.warnings.map((w, idx) => (
                    <p key={idx} className="pl-5">• {w}</p>
                  ))}
                </div>
              )}
            </div>

            {validationError && (
              <div className="p-3.5 rounded-2xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[var(--color-negative)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--color-negative)] block">
                    Restore Failed — Vault Unchanged
                  </span>
                  <span className="text-[11px] text-[var(--color-text-secondary)] block mt-0.5">
                    {validationError}
                  </span>
                </div>
              </div>
            )}

            {/* Explicit Replace Confirmation */}
            <label className="flex items-start gap-2.5 p-3.5 rounded-2xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-xs text-[var(--color-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={replaceConfirmed}
                onChange={(e) => setReplaceConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--color-warning)] shrink-0"
              />
              <span>
                I understand restoring replaces all financial records atomically across all 20 IndexedDB stores. Current device passcode and biometric settings remain local and untouched.
              </span>
            </label>

            <div className="flex gap-2.5">
              <button
                type="button"
                disabled={isRestoring}
                onClick={resetRestoreState}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRestore()}
                disabled={isRestoring || !replaceConfirmed}
                className="flex-1 af-btn-primary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isRestoring ? 'Restoring Atomically…' : 'Confirm Atomic Restore'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {validationError && (
              <div className="p-3.5 rounded-2xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-[var(--color-negative)] shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-[var(--color-negative)] block">
                    Restore Blocked by Validation
                  </span>
                  <span className="text-[11px] text-[var(--color-text-secondary)] block mt-0.5">
                    {validationError}
                  </span>
                  <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
                    Existing vault records remain completely untouched.
                  </span>
                </div>
              </div>
            )}

            {/* Current Vault Record Breakdown */}
            <div className="p-4 sm:p-5 rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                  Current Vault Inventory · AfinityDB v11
                </span>
                <span className="text-[11px] font-semibold text-[var(--color-positive)]">
                  Backup v2.1 Ready
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-[11px] af-tabular-num">
                {liveCounts.map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between gap-2 text-[var(--color-text-muted)]">
                    <span>{label}</span>
                    <span className="font-semibold text-[var(--color-text-primary)]">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Primary Recovery Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => void handleExport()}
                disabled={isExporting || isExportingCsv}
                className="af-btn-primary min-h-[46px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'Exporting…' : 'Export JSON (v2.1)'}</span>
              </button>

              <label className="min-h-[46px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:border-[var(--color-accent-primary)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
                <span>Validate &amp; Restore</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>

              {onOpenImportModal ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenImportModal();
                  }}
                  className="min-h-[46px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] hover:bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4" />
                  <span>Import JSON / CSV</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="export-csv-direct-btn"
                  onClick={() => void handleExportMasterCsv()}
                  disabled={isExportingCsv || isExporting}
                  className="min-h-[46px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{isExportingCsv ? 'Exporting…' : 'Export All CSV'}</span>
                </button>
              )}
            </div>

            {/* Secondary Export Bridges */}
            <div className="flex flex-wrap items-center gap-2">
              {onOpenPdfModal && (
                <button
                  type="button"
                  id="export-pdf-backup-btn"
                  onClick={() => {
                    onClose();
                    onOpenPdfModal();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Report Studio (PDF)</span>
                </button>
              )}
              {onOpenCsvModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCsvModal();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-base)] text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Spreadsheet Export (CSV)</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.location.hash = '#/settings/reset-recovery';
                }}
                className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-bg-base)] text-xs font-medium text-[var(--color-warning)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Reset &amp; Recovery Center</span>
              </button>
            </div>

            {/* Honest Unencrypted Notice */}
            <div className="p-4 rounded-2xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-xs space-y-1">
              <p className="font-semibold text-[var(--color-warning)] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Unencrypted plain-text JSON backup</span>
              </p>
              <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed">
                Exported JSON files are NOT encrypted and contain your full balances, accounts, investments, and cashflow ledger. Device-local passcode hashes and WebAuthn credentials are always excluded. Store backup files inside an encrypted folder or vault.
              </p>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-dim)] pt-1">
              <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
              <span>
                Atomic rollback guarantee: if validation or write fails mid-restore, existing records remain intact.
              </span>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
