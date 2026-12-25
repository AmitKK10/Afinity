import React, { useState } from 'react';
import {
  Download,
  Upload,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  FileSpreadsheet,
  FileText,
  Layers,
  ShieldCheck,
  RotateCcw,
  HardDrive,
  Info,
  UploadCloud,
  Check,
  ShieldAlert,
  Hash,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useFinancialData } from '../../context/FinancialDataContext';
import { ExportedBackupData, BackupValidationReport } from '../../types';
import { formatFinancialDate } from '../../utils/formatters';
import { generateRepositoryCsvs, downloadCsvFile } from '../../utils/csvExporter';
import { validateBackupPayload } from '../../services/backupRestoreService';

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
    importBackup,
  } = useFinancialData();

  const [isExporting, setIsExporting] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<ExportedBackupData | null>(null);
  const [validationReport, setValidationReport] = useState<BackupValidationReport | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleExport = async () => {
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
      onSuccessToast('✓ Versioned JSON backup (v2.1) exported with SHA-256 checksum');
      onClose();
    } catch {
      onSuccessToast('Export failed. Please check local storage permissions.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMasterCsv = async () => {
    setIsExportingCsv(true);
    try {
      const data = await exportBackup();
      const { masterCsv } = generateRepositoryCsvs(data);
      const timestamp = new Date().toISOString().slice(0, 10);
      downloadCsvFile(masterCsv, `afinity_complete_financial_vault_${timestamp}.csv`);
      onSuccessToast('✓ Complete CSV repository exported successfully');
      onClose();
    } catch {
      onSuccessToast('CSV Export failed');
    } finally {
      setIsExportingCsv(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValidationError(null);
    setValidationReport(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        // Run deep pre-restore dry-run validation (non-destructive)
        const report = await validateBackupPayload(parsed);
        setValidationReport(report);

        if (!report.isValid) {
          setValidationError(
            report.errors.length > 0
              ? report.errors.join(' • ')
              : 'Backup validation failed. Unsupported or corrupt schema.'
          );
          setPendingBackup(null);
        } else {
          setPendingBackup(parsed as ExportedBackupData);
        }
      } catch (err: any) {
        setValidationError(err?.message || 'Corrupted or unreadable JSON backup file');
        setPendingBackup(null);
        setValidationReport(null);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setIsRestoring(true);
    try {
      await importBackup(pendingBackup);
      setPendingBackup(null);
      setValidationReport(null);
      onSuccessToast('✓ Vault restored atomically. Net Worth & Data Integrity verified.');
      onClose();
    } catch (err: any) {
      setValidationError(err?.message || 'Restore failed. Existing database was left untouched.');
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        setPendingBackup(null);
        setValidationReport(null);
        setValidationError(null);
        onClose();
      }}
      title="Data Vault Backup & Restore"
      subtitle="Complete local persistence export and atomic schema restoration"
    >
      <div className="space-y-4 py-1 text-slate-200">
        {/* Pending Backup Validation Preview */}
        {pendingBackup && validationReport ? (
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="p-4 rounded-2xl bg-gradient-to-b from-cyan-950/60 to-slate-900/80 border border-cyan-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs font-heading">
                  <FileJson className="w-4 h-4 text-cyan-400" />
                  <span>Backup Schema Validated (Ready to Restore)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-700/60 text-cyan-300 font-semibold">
                  v{validationReport.backupVersion} (DB v{validationReport.databaseVersion})
                </span>
              </div>

              {/* Checksum Status */}
              <div className="flex items-center gap-2 text-[11px] text-slate-300 bg-slate-950/60 px-3 py-1.5 rounded-xl border border-slate-800">
                <Hash className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                <span>Checksum: </span>
                {validationReport.checksumValid === true ? (
                  <span className="text-emerald-400 font-semibold flex items-center gap-1 font-mono">
                    <Check className="w-3 h-3" /> SHA-256 Verified
                  </span>
                ) : validationReport.checksumValid === false ? (
                  <span className="text-amber-400 font-semibold font-mono">
                    Mismatch (File may have been edited outside Afinity)
                  </span>
                ) : (
                  <span className="text-slate-400 font-mono">Computed: {validationReport.checksum?.slice(0, 12)}...</span>
                )}
              </div>

              <div className="text-xs text-slate-300">
                Exported on:{' '}
                <span className="font-semibold text-white">
                  {validationReport.createdAt ? formatFinancialDate(validationReport.createdAt) : 'Recent'}
                </span>{' '}
                • Total Records: <span className="font-semibold text-cyan-300">{validationReport.totalRecords}</span>
              </div>

              {/* Record Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-slate-300 font-mono">
                <div>• Bank Accounts: {validationReport.storeCounts.bankAccounts || 0}</div>
                <div>• Fixed Deposits: {validationReport.storeCounts.fixedDeposits || 0}</div>
                <div>• Cash Vaults: {validationReport.storeCounts.cashHoldings || 0}</div>
                <div>• Wallets: {validationReport.storeCounts.wallets || 0}</div>
                <div>• Credit Cards: {validationReport.storeCounts.creditCards || 0}</div>
                <div>• Investments: {validationReport.storeCounts.investmentHoldings || 0}</div>
                <div>• SIP Mandates: {validationReport.storeCounts.sips || 0}</div>
                <div>• Khatabook: {validationReport.storeCounts.khatabookEntries || 0}</div>
                <div>• Cashflow Txns: {validationReport.storeCounts.cashflowTransactions || 0}</div>
                <div>• Categories: {validationReport.storeCounts.transactionCategories || 0}</div>
                <div>• Snapshots: {validationReport.storeCounts.snapshots || 0}</div>
                <div>• Audit Logs: {validationReport.storeCounts.auditEvents || 0}</div>
              </div>

              {/* Warnings (if any) */}
              {validationReport.warnings.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-[11px] text-amber-200/90 space-y-1">
                  <div className="font-semibold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Compatibility Notes:</span>
                  </div>
                  {validationReport.warnings.map((w, idx) => (
                    <div key={idx} className="pl-5 text-[10px] text-amber-200/80">• {w}</div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <span>
                Restoring will atomically replace current local database records with this verified backup file.
                An in-memory rollback snapshot protects your existing data if anything unexpected occurs.
              </span>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPendingBackup(null);
                  setValidationReport(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmRestore}
                disabled={isRestoring}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isRestoring ? 'Atomically Restoring...' : 'Confirm Restore'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Validation Error Message */}
            {validationError && (
              <div className="p-3.5 rounded-2xl bg-rose-950/50 border border-rose-800/80 text-xs text-rose-200 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Restore Blocked by Validation</span>
                  <span className="text-[11px] text-rose-300/90 leading-relaxed block mt-0.5">{validationError}</span>
                  <span className="text-[10px] text-rose-400/80 block mt-1">Existing database remains 100% untouched.</span>
                </div>
              </div>
            )}

            {/* Current Vault Ledger Contents */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300 font-heading">Vault Contents</span>
                <span className="text-[10px] text-emerald-400 font-bold bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-800/40">
                  Ready to Export (v2.1)
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px] text-slate-400 font-mono pt-1">
                <div>• Bank Accounts: {bankAccounts.length}</div>
                <div>• Fixed Deposits: {fixedDeposits?.length || 0}</div>
                <div>• Cash Vaults: {cashHoldings.length}</div>
                <div>• Wallets: {wallets.length}</div>
                <div>• Credit Cards: {creditCards.length}</div>
                <div>• Investments: {investments.length}</div>
                <div>• SIP Mandates: {sips?.length || 0}</div>
                <div>• Khatabook: {khatabookEntries.length}</div>
                <div>• Cashflow Txns: {cashflowTransactions?.length || 0}</div>
                <div>• Categories: {transactionCategories?.length || 0}</div>
                <div>• Transfers: {transfers?.length || 0}</div>
                <div>• Snapshots: {snapshots.length}</div>
                <div>• History Logs: {balanceHistory.length}</div>
                <div>• Audit Logs: {auditEvents.length}</div>
              </div>
            </div>

            {/* Export & Import Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
              <button
                type="button"
                id="export-pdf-backup-btn"
                onClick={() => {
                  onClose();
                  onOpenPdfModal?.();
                }}
                className="py-3 px-3.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-950/40 transition-all active:scale-[0.98]"
              >
                <FileText className="w-4 h-4" />
                <span>Export PDF Statement</span>
              </button>

              <button
                type="button"
                id="export-csv-direct-btn"
                onClick={handleExportMasterCsv}
                disabled={isExportingCsv || isExporting}
                className="py-3 px-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-950/40 transition-all active:scale-[0.98] disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{isExportingCsv ? 'Exporting CSV...' : 'Export All CSV'}</span>
              </button>

              <button
                type="button"
                onClick={handleExport}
                disabled={isExporting || isExportingCsv}
                className="py-3 px-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-50"
              >
                <Download className="w-4 h-4 text-cyan-400" />
                <span>{isExporting ? 'Exporting...' : 'Export JSON (v2.1)'}</span>
              </button>
            </div>

            {/* Additional Actions: Advanced Import, CSV Table Explorer & JSON Restore */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {onOpenImportModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenImportModal();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm"
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Import Data (JSON/CSV)</span>
                </button>
              )}

              {onOpenCsvModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCsvModal();
                  }}
                  className="py-2.5 px-3 rounded-xl bg-slate-950/80 hover:bg-slate-900 text-emerald-400 border border-emerald-800/40 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Customize CSV</span>
                </button>
              )}

              <label className="py-2.5 px-3 rounded-xl bg-slate-950/80 hover:bg-slate-900 text-slate-300 border border-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all text-center">
                <Upload className="w-3.5 h-3.5 text-slate-400" />
                <span>Quick JSON Restore</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </div>

            {/* Unencrypted File Security Notice */}
            <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200/90 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                <span>Security Notice: Unencrypted JSON Export</span>
              </div>
              <p className="text-[11px] text-amber-200/80 leading-relaxed font-normal">
                The exported backup is an unencrypted plain-text JSON file containing your complete balances, accounts, cards, investments, and cashflow records. Passcode hashes and biometric tokens are automatically sanitized. Store this file securely in a password-protected folder or encrypted storage.
              </p>
            </div>

            {/* Atomic Protection Guarantee */}
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0" />
              <span>Atomic Restore Protection: If validation or restoration fails, existing data is left completely intact.</span>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
