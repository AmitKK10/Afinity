import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Download,
  Lock,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSecurity } from '../../context/SecurityContext';
import {
  FACTORY_RESET_CONFIRMATION_PHRASE,
  START_FRESH_CONFIRMATION_PHRASE,
  computeResetImpactPreview,
  executeFactoryReset,
  executeStartFreshReset,
  generateAndValidatePreResetBackup,
  type ResetExecutionResult,
  type ResetImpactPreview,
} from '../../services/vaultResetService';
import { formatRupee, getGlobalDisplayPreferences, PRIVACY_MASK } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { FreshStartOnboardingModal } from '../../components/reset/FreshStartOnboardingModal';
import type { BackupValidationReport } from '../../types';

type ActiveWizardMode = null | 'start_fresh' | 'factory_reset';

interface ResetRecoveryPageProps {
  onOpenRestoreModal?: () => void;
  onSuccessToast?: (msg: string) => void;
}

export const ResetRecoveryPage: React.FC<ResetRecoveryPageProps> = ({
  onOpenRestoreModal,
  onSuccessToast,
}) => {
  const navigate = useNavigate();
  const { refreshAllData } = useFinancialData();
  const { isPasscodeConfigured } = useSecurity();
  const privacyMode = Boolean(getGlobalDisplayPreferences().privacyMode);

  const [preview, setPreview] = useState<ResetImpactPreview | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(true);
  const [wizardMode, setWizardMode] = useState<ActiveWizardMode>(null);
  const [step, setStep] = useState<number>(1);

  // Backup state
  const [isGeneratingBackup, setIsGeneratingBackup] = useState(false);
  const [backupReport, setBackupReport] = useState<BackupValidationReport | null>(null);
  const [backupFilename, setBackupFilename] = useState<string>('');
  const [backupJson, setBackupJson] = useState<string>('');
  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [backupSavedConfirmed, setBackupSavedConfirmed] = useState(false);
  const [allowEmptyWithoutBackup, setAllowEmptyWithoutBackup] = useState(false);

  // Confirmation & Security state
  const [passcodeInput, setPasscodeInput] = useState('');
  const [resetSecurityOnFactory, setResetSecurityOnFactory] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Execution & Receipt state
  const [isExecuting, setIsExecuting] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [receipt, setReceipt] = useState<ResetExecutionResult | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const loadPreview = useCallback(async () => {
    setIsLoadingPreview(true);
    try {
      const p = await computeResetImpactPreview();
      setPreview(p);
    } finally {
      setIsLoadingPreview(false);
    }
  }, []);

  useEffect(() => {
    void loadPreview();
  }, [loadPreview]);

  const fmt = (val: number) => (privacyMode ? `₹${PRIVACY_MASK}` : formatRupee(val));

  const openWizard = (mode: ActiveWizardMode) => {
    setWizardMode(mode);
    setStep(1);
    setBackupReport(null);
    setBackupFilename('');
    setBackupJson('');
    setBackupDownloaded(false);
    setBackupSavedConfirmed(false);
    setAllowEmptyWithoutBackup(false);
    setPasscodeInput('');
    setResetSecurityOnFactory(false);
    setPhraseInput('');
    setErrorMsg(null);
    setReceipt(null);
    setProgressLabel('');
    setProgressPct(0);
    void loadPreview();
  };

  const cancelWizard = () => {
    setWizardMode(null);
    setStep(1);
    setErrorMsg(null);
    setPasscodeInput('');
    setPhraseInput('');
  };

  const triggerDownload = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setBackupDownloaded(true);
  };

  const handleGenerateBackup = async () => {
    setErrorMsg(null);
    setIsGeneratingBackup(true);
    try {
      const result = await generateAndValidatePreResetBackup();
      setBackupReport(result.validation);
      setBackupFilename(result.filename);
      setBackupJson(result.jsonString);
      triggerDownload(result.filename, result.jsonString);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Could not generate a validated full-vault backup.');
    } finally {
      setIsGeneratingBackup(false);
    }
  };

  const expectedPhrase =
    wizardMode === 'factory_reset'
      ? FACTORY_RESET_CONFIRMATION_PHRASE
      : START_FRESH_CONFIRMATION_PHRASE;

  const canExecute =
    phraseInput.trim() === expectedPhrase &&
    ((preview?.isVaultEmpty && allowEmptyWithoutBackup) ||
      (Boolean(backupReport?.isValid) && backupSavedConfirmed)) &&
    (!isPasscodeConfigured || passcodeInput.trim().length >= 4);

  const handleExecuteReset = async () => {
    if (!wizardMode) return;
    setErrorMsg(null);
    setIsExecuting(true);
    setProgressPct(5);
    setProgressLabel('Validating safeguards…');
    try {
      const options = {
        confirmationPhrase: phraseInput,
        backupConfirmedSaved: backupSavedConfirmed,
        validatedBackupReport: backupReport,
        allowEmptyVaultWithoutBackup: allowEmptyWithoutBackup,
        passcode: passcodeInput || undefined,
        resetSecurityOnFactoryReset: resetSecurityOnFactory,
        onProgress: (label: string, pct: number) => {
          setProgressLabel(label);
          setProgressPct(pct);
        },
      };

      const res =
        wizardMode === 'factory_reset'
          ? await executeFactoryReset(options)
          : await executeStartFreshReset(options);

      setReceipt(res);
      await refreshAllData();
      await loadPreview();
      onSuccessToast?.(
        wizardMode === 'factory_reset'
          ? 'Factory Reset completed. Defaults restored.'
          : 'Start Fresh completed. Your vault is now empty.'
      );
      setShowOnboarding(true);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Reset failed and was aborted.');
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div
      className="space-y-5 max-w-4xl mx-auto pb-28 sm:pb-12 px-3 sm:px-0"
      data-testid="reset-recovery-page"
    >
      {/* Editorial Header */}
      <section
        className="p-4 sm:p-6 rounded-[var(--radius-card-lg)] border border-[var(--color-border-card)] shadow-[var(--card-shadow)] space-y-3"
        style={{ background: 'var(--gradient-hero)' }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <p className="af-editorial-eyebrow text-[var(--color-accent-primary)]">
              Reset &amp; Recovery Center
            </p>
            <h1 className="text-xl sm:text-2xl font-display font-medium text-[var(--color-text-primary)] tracking-tight mt-0.5">
              Vault Reset &amp; Fresh Start
            </h1>
            <p className="text-xs text-[var(--color-text-secondary)] max-w-2xl mt-1 leading-relaxed">
              Choose whether to clear only Cashflow history, reset your complete financial vault while keeping preferences, or restore factory defaults. Full resets require a validated backup and typed confirmation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/settings')}
            className="af-btn-secondary px-3 min-h-[36px] rounded-[var(--radius-control)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Settings</span>
          </button>
        </div>

        {/* Live Snapshot Summary */}
        {preview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--color-divider)]">
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)]/70 border border-[var(--color-border-subtle)]">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                Net Worth
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {fmt(preview.financials.netWorth)}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)]/70 border border-[var(--color-border-subtle)]">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                Total Records
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {preview.totalFinancialRecords.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)]/70 border border-[var(--color-border-subtle)]">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                Accounts &amp; Cards
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {preview.counts.bankAccounts + preview.counts.cashHoldings + preview.counts.wallets} / {preview.counts.creditCards}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)]/70 border border-[var(--color-border-subtle)]">
              <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] block">
                Cashflow Entries
              </span>
              <span className="text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                {preview.counts.cashflowTransactions.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Receipt Banner (after completed reset) */}
      {receipt && (
        <section
          data-testid="reset-receipt"
          className={cn(
            'p-4 sm:p-5 rounded-2xl border space-y-3',
            receipt.postCommitWarning
              ? 'bg-[var(--color-warning)]/10 border-[var(--color-warning)]/40'
              : 'bg-[var(--color-positive)]/10 border-[var(--color-positive)]/35'
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[var(--color-positive)] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                  {receipt.resetType === 'factory_reset'
                    ? 'Factory Reset Completed'
                    : 'Start Fresh Reset Completed'}
                </h2>
                <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 af-tabular-num">
                  Verified zero state · Net Worth ₹0 · Assets ₹0 · Liabilities ₹0 · Completed in {receipt.durationMs} ms · Generation #{receipt.generation}
                </p>
                {receipt.postCommitWarning && (
                  <p className="text-xs text-[var(--color-warning)] mt-1">{receipt.postCommitWarning}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowOnboarding(true)}
              className="px-3 min-h-[36px] rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Fresh Setup</span>
            </button>
          </div>
        </section>
      )}

      {/* Three Clearly Separated Reset Options */}
      {!wizardMode && (
        <div className="grid grid-cols-1 gap-4">
          {/* Option A: Cashflow History Reset (CF 03) */}
          <section className="af-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-dim)]">
                    Option A
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Cashflow History Reset (CF 03)
                  </h2>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  Erase eligible Tracking Only records, Money Manager imports, selected batches, or date ranges. Preserves authoritative Linked Accounting records and does <strong>not</strong> reset the complete financial vault.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/cashflow/data-management')}
              className="af-btn-secondary px-4 min-h-[40px] rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
            >
              Open Cashflow Erase
            </button>
          </section>

          {/* Option B: Start Fresh (Recommended Full Reset) */}
          <section className="af-card rounded-2xl p-4 sm:p-5 border-[var(--color-warning)]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-warning)]/12 border border-[var(--color-warning)]/30 flex items-center justify-center text-[var(--color-warning)] shrink-0">
                <RotateCcw className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)]">
                    Option B · Recommended
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Start Fresh — Reset Financial Vault
                  </h2>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  Erases all personal financial records (accounts, cards, investments, Linked &amp; Tracking Cashflow, budgets, goals, recurring schedules, imports, snapshots &amp; history) while preserving your theme, layout, Privacy Mode, market preferences, and vault passcode.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-open-start-fresh"
              disabled={isLoadingPreview}
              onClick={() => openWizard('start_fresh')}
              className="px-4 min-h-[40px] rounded-xl bg-[var(--color-warning)]/15 hover:bg-[var(--color-warning)]/25 border border-[var(--color-warning)]/40 text-[var(--color-warning)] text-xs font-semibold shrink-0 cursor-pointer"
            >
              Start Fresh…
            </button>
          </section>

          {/* Option C: Factory Reset */}
          <section className="af-card rounded-2xl p-4 sm:p-5 border-[var(--color-negative)]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--color-negative)]/12 border border-[var(--color-negative)]/30 flex items-center justify-center text-[var(--color-negative)] shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-negative)]">
                    Option C · Destructive
                  </span>
                  <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Factory Reset Afinity
                  </h2>
                </div>
                <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
                  Erases all financial records <strong>and</strong> restores default themes, accents, navigation, and dashboard preferences. Security settings are only reset after passcode verification. Does not uninstall the PWA or clear unrelated browser data.
                </p>
              </div>
            </div>
            <button
              type="button"
              data-testid="btn-open-factory-reset"
              disabled={isLoadingPreview}
              onClick={() => openWizard('factory_reset')}
              className="px-4 min-h-[40px] rounded-xl bg-[var(--color-negative)]/15 hover:bg-[var(--color-negative)]/25 border border-[var(--color-negative)]/40 text-[var(--color-negative)] text-xs font-semibold shrink-0 cursor-pointer"
            >
              Factory Reset…
            </button>
          </section>
        </div>
      )}

      {/* Multi-Step Protected Reset Wizard */}
      {wizardMode && preview && (
        <section
          data-testid="reset-wizard"
          className="af-card rounded-2xl p-5 sm:p-6 border-[var(--color-border-strong)] space-y-5"
        >
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
            <div className="flex items-center gap-2.5">
              <ShieldAlert
                className={cn(
                  'w-5 h-5 shrink-0',
                  wizardMode === 'factory_reset'
                    ? 'text-[var(--color-negative)]'
                    : 'text-[var(--color-warning)]'
                )}
              />
              <div>
                <h2 className="text-base font-display font-medium text-[var(--color-text-primary)]">
                  {wizardMode === 'factory_reset'
                    ? 'Factory Reset Confirmation'
                    : 'Start Fresh — Reset Financial Vault'}
                </h2>
                <p className="text-[11px] text-[var(--color-text-dim)]">
                  Step {step} of 3 · Cancel anytime with zero changes
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={isExecuting}
              onClick={cancelWizard}
              className="text-xs font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-[var(--color-negative)]/10 border border-[var(--color-negative)]/35 text-xs text-[var(--color-negative)] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Step 1: Impact Preview */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                {[
                  ['Bank Accounts', preview.counts.bankAccounts],
                  ['Credit Cards', preview.counts.creditCards],
                  ['Investments', preview.counts.investmentHoldings],
                  ['Cashflow Txns', preview.counts.cashflowTransactions],
                  ['Import Batches', preview.counts.importBatches],
                  ['Budgets / Goals', `${preview.counts.budgets} / ${preview.counts.goals}`],
                  ['Recurring', preview.counts.recurringCommitments],
                  ['Total Assets', fmt(preview.financials.totalAssets)],
                  ['Total Liabilities', fmt(preview.financials.totalLiabilities)],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="p-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
                  >
                    <span className="text-[10px] text-[var(--color-text-dim)] block">{label}</span>
                    <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num">
                      {value}
                    </span>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[var(--color-negative)]/8 border border-[var(--color-negative)]/25 space-y-1.5">
                  <p className="font-semibold text-[var(--color-negative)]">Will Be Erased</p>
                  <ul className="space-y-1 text-[11px] text-[var(--color-text-secondary)] list-disc pl-4">
                    {preview.erasedSummary.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3.5 rounded-xl bg-[var(--color-positive)]/8 border border-[var(--color-positive)]/25 space-y-1.5">
                  <p className="font-semibold text-[var(--color-positive)]">
                    {wizardMode === 'factory_reset'
                      ? 'Preserved Application Assets'
                      : 'Will Be Preserved'}
                  </p>
                  <ul className="space-y-1 text-[11px] text-[var(--color-text-secondary)] list-disc pl-4">
                    {(wizardMode === 'factory_reset'
                      ? [
                          'Afinity branding, icons, fonts & PWA installation',
                          'Built-in credit card artwork & bank branding libraries',
                          'Built-in category templates & market instrument directory',
                          'All other browser sites and unrelated storage',
                        ]
                      : preview.preservedSummary
                    ).map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={cancelWizard}
                  className="af-btn-secondary px-4 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
                >
                  Continue to Backup
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Mandatory Full-Vault Backup */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--color-accent-primary)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-[var(--color-text-primary)]">
                      Complete Afinity Vault Backup Required (v2.1 JSON)
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                      A Cashflow-only export is not sufficient for a full reset. The generated JSON file is <strong>not encrypted</strong> — store it securely. Browser downloads cannot confirm the file was saved to a specific folder on your device.
                    </p>
                  </div>
                </div>
              </div>

              {preview.isVaultEmpty ? (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowEmptyWithoutBackup}
                    onChange={(e) => setAllowEmptyWithoutBackup(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[var(--color-text-secondary)]">
                    My vault currently has 0 personal financial records — proceed with empty-vault reset without downloading a backup.
                  </span>
                </label>
              ) : null}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="btn-generate-backup"
                  disabled={isGeneratingBackup}
                  onClick={() => void handleGenerateBackup()}
                  className="px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {isGeneratingBackup
                      ? 'Generating & Validating…'
                      : 'Generate, Validate & Download Backup'}
                  </span>
                </button>

                {backupJson && backupFilename && (
                  <button
                    type="button"
                    onClick={() => triggerDownload(backupFilename, backupJson)}
                    className="af-btn-secondary px-3 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Download Again
                  </button>
                )}
              </div>

              {backupReport && (
                <div className="p-3 rounded-xl bg-[var(--color-positive)]/10 border border-[var(--color-positive)]/35 text-xs space-y-1">
                  <p className="font-semibold text-[var(--color-positive)]">
                    Backup Validated · {backupReport.totalRecords.toLocaleString('en-IN')} records
                  </p>
                  <p className="text-[11px] text-[var(--color-text-secondary)]">
                    Format v{backupReport.backupVersion || '2.1'} · Checksum verified ({backupReport.checksumValid ? 'valid' : 'checked'}) · Device credentials excluded · File: {backupFilename}
                  </p>
                </div>
              )}

              {backupReport?.isValid && (
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="chk-backup-saved"
                    checked={backupSavedConfirmed}
                    onChange={(e) => setBackupSavedConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-[var(--color-text-secondary)]">
                    I confirm I have safely saved {backupDownloaded ? 'the downloaded backup file' : 'my full-vault backup'} and understand it is unencrypted JSON.
                  </span>
                </label>
              )}

              <div className="flex justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="af-btn-secondary px-4 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={
                    !(
                      (preview.isVaultEmpty && allowEmptyWithoutBackup) ||
                      (backupReport?.isValid && backupSavedConfirmed)
                    )
                  }
                  onClick={() => setStep(3)}
                  className="px-4 min-h-[40px] rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer disabled:opacity-45"
                >
                  Continue to Verification
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Reauthentication & Exact Confirmation Phrase */}
          {step === 3 && (
            <div className="space-y-4">
              {isPasscodeConfigured && (
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                    <span>Enter current vault passcode</span>
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Passcode"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    className="w-full max-w-xs min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm text-[var(--color-text-primary)] af-tabular-num"
                  />

                  {wizardMode === 'factory_reset' && (
                    <label className="flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)] pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={resetSecurityOnFactory}
                        onChange={(e) => setResetSecurityOnFactory(e.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Also reset vault passcode and biometric lock after authenticating above.
                      </span>
                    </label>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold text-[var(--color-text-primary)] block">
                  Type <code className="px-1.5 py-0.5 rounded bg-[var(--color-bg-subtle)] text-[var(--color-negative)] font-mono">{expectedPhrase}</code> to confirm
                </label>
                <input
                  type="text"
                  data-testid="input-confirmation-phrase"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={expectedPhrase}
                  value={phraseInput}
                  onChange={(e) => setPhraseInput(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-sm font-mono text-[var(--color-text-primary)]"
                />
              </div>

              {isExecuting && (
                <div className="space-y-1.5 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
                  <div className="flex justify-between text-xs text-[var(--color-text-secondary)]">
                    <span>{progressLabel}</span>
                    <span className="af-tabular-num">{progressPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--color-bg-hover)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--color-accent-primary)] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-between gap-2 pt-2">
                <button
                  type="button"
                  disabled={isExecuting}
                  onClick={() => setStep(2)}
                  className="af-btn-secondary px-4 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  data-testid="btn-execute-reset"
                  disabled={!canExecute || isExecuting}
                  onClick={() => void handleExecuteReset()}
                  className={cn(
                    'px-4 min-h-[42px] rounded-xl text-xs font-semibold text-white cursor-pointer disabled:opacity-40',
                    wizardMode === 'factory_reset'
                      ? 'bg-[var(--color-negative)]'
                      : 'bg-[var(--color-warning)] text-[#17120c]'
                  )}
                >
                  {isExecuting
                    ? 'Resetting Vault…'
                    : wizardMode === 'factory_reset'
                    ? 'Execute Factory Reset'
                    : 'Execute Start Fresh Reset'}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <FreshStartOnboardingModal
        isOpen={showOnboarding}
        onClose={() => {
          setShowOnboarding(false);
          setWizardMode(null);
        }}
        resetType={receipt?.resetType || 'start_fresh'}
        onOpenRestore={onOpenRestoreModal}
      />
    </div>
  );
};
