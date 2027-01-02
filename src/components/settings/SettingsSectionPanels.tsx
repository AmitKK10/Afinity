import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  HelpCircle,
  Info,
  KeyRound,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tags,
  Trash2,
  Upload,
  UploadCloud,
  WifiOff,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import { useSecurity } from '../../context/SecurityContext';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import {
  BalanceImpactMode,
  InvestmentPriceRefreshFrequency,
} from '../../types';
import {
  DEFAULT_PRIMARY_NAV_DESTINATIONS,
  DEFAULT_QUICK_ACTION_ORDER,
  DefaultReportingPeriodId,
  LAUNCH_MODE_OPTIONS,
  LaunchModeId,
  NumberDisplayMode,
  NumberingSystemMode,
  exportPortableAppearanceJson,
  importPortableAppearanceJson,
  resetAppearancePreferences,
  resetNavigationPreferences,
  resetSupportedSettingsOnly,
} from '../../services/themeEngine';
import { DEFAULT_DASHBOARD_ORDER } from '../../services/dashboardConfig';
import { DEVELOPER_PROFILE } from '../../config/developerProfile';
import { formatPriceUpdatedTime, formatRupee } from '../../utils/formatters';
import { cn } from '../../utils/cn';
import { DataManagementCenter } from './DataManagementCenter';
import { getIndianMarketSession } from '../../services/marketPrice/marketSession';
import { APP_VERSION, CURRENT_BACKUP_VERSION } from '../../services/backupRestoreService';

/* ── 1. Financial & Recording Preferences Panel ────────────────────────────── */

export const FinancialPreferencesPanel: React.FC<{
  onOpenCategories?: () => void;
  onCloseParent: () => void;
  onSuccessToast: (msg: string) => void;
}> = ({ onOpenCategories, onCloseParent, onSuccessToast }) => {
  const { settings, updateUserSettings } = useFinancialData();
  const { appearance, updateAppearance } = useSystemThemeSync();

  const recordingMode: BalanceImpactMode =
    settings.defaultCashflowRecordingMode || 'LINKED_ACCOUNTING';
  const reportingPeriod: DefaultReportingPeriodId =
    appearance.defaultReportingPeriod || '6M';

  const handleRecordingModeChange = async (mode: BalanceImpactMode) => {
    try {
      await updateUserSettings({ defaultCashflowRecordingMode: mode });
      onSuccessToast(
        mode === 'TRACKING_ONLY'
          ? '✓ Future eligible transactions default to Tracking Only'
          : '✓ Future eligible transactions default to Linked Accounting'
      );
    } catch {
      onSuccessToast('Could not update recording mode default');
    }
  };

  const handleReportingPeriodChange = async (period: DefaultReportingPeriodId) => {
    const next = updateAppearance({ defaultReportingPeriod: period });
    try {
      await updateUserSettings({
        appearance: {
          version: next.version,
          themeId: next.themeId,
          accentPreset: next.accentPreset,
          customAccentHex: next.customAccentHex,
          fontFamily: next.fontFamily,
          fontScale: next.fontScale,
          density: next.density,
          cardStyle: next.cardStyle,
          cardRadius: next.cardRadius,
          numberDisplayMode: next.numberDisplayMode,
          numberingSystem: next.numberingSystem,
          numberDecimals: next.numberDecimals,
          showChartGrid: next.showChartGrid,
          showChartLegend: next.showChartLegend,
          chartPaletteMode: next.chartPaletteMode,
          animations: next.animations,
          effectIntensity: next.effectIntensity,
          navigationStyle: next.navigationStyle,
          showNavLabels: next.showNavLabels,
          primaryNavDestinations: next.primaryNavDestinations,
          quickActionOrder: next.quickActionOrder,
          defaultReportingPeriod: period,
        },
      });
    } catch {
      // Keep local runtime state responsive
    }
    onSuccessToast(`✓ Default reporting horizon set to ${period}`);
  };

  const specimenExact = formatRupee(12456789.25, {
    numberingSystem: appearance.numberingSystem,
    compact: false,
    decimals: appearance.numberDecimals,
    maskIfPrivate: false,
  });
  const specimenCompact = formatRupee(12456789.25, {
    numberingSystem: appearance.numberingSystem,
    compact: true,
    decimals: appearance.numberDecimals,
    maskIfPrivate: false,
  });

  return (
    <div id="financial-preferences-panel" data-ui-v2="" className="space-y-6">
      {/* Currency & Numbering */}
      <div className="space-y-3">
        <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
          Currency &amp; Numbering Format
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">Base Currency</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">Authoritative vault denomination</p>
            </div>
            <span className="font-mono text-xs font-semibold text-[var(--color-accent-primary-hover)]">
              ₹ INR
            </span>
          </div>

          <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[var(--color-text-primary)]">Grouping System</p>
              <p className="text-[11px] text-[var(--color-text-muted)]">
                {appearance.numberingSystem === 'indian' ? 'Lakhs & Crores (2,2,3)' : 'Millions & Billions (3,3,3)'}
              </p>
            </div>
            <div className="flex gap-1">
              {(['indian', 'international'] as NumberingSystemMode[]).map((sys) => (
                <button
                  key={sys}
                  type="button"
                  onClick={() => {
                    updateAppearance({ numberingSystem: sys });
                    void updateUserSettings({ numberingSystem: sys });
                  }}
                  className={cn(
                    'min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer',
                    appearance.numberingSystem === sys
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                      : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                  )}
                >
                  {sys === 'indian' ? 'IN' : 'INTL'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          <span className="text-[var(--color-text-muted)]">
            Exact: <strong className="text-[var(--color-text-primary)]">{specimenExact}</strong>
          </span>
          <span className="text-[var(--color-text-muted)]">
            Compact: <strong className="text-[var(--color-text-primary)]">{specimenCompact}</strong>
          </span>
          <div className="flex items-center gap-1">
            {(['exact', 'compact'] as NumberDisplayMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateAppearance({ numberDisplayMode: mode })}
                className={cn(
                  'min-h-[32px] px-2.5 rounded-md border text-[11px] font-semibold capitalize cursor-pointer',
                  appearance.numberDisplayMode === mode
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)]'
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Default Cashflow Recording Mode */}
      <div className="space-y-3 pt-4 border-t border-[var(--color-border-subtle)]">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            Default Cashflow Recording Mode
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
            Applies strictly to <strong>future</strong> eligible cashflow entries. Existing transactions, bank balances, and imported Money Manager batches are never rewritten retroactively.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {(
            [
              {
                id: 'LINKED_ACCOUNTING' as BalanceImpactMode,
                title: 'Linked Accounting',
                desc: 'Updates connected bank, cash, or card balances alongside each ledger record.',
              },
              {
                id: 'TRACKING_ONLY' as BalanceImpactMode,
                title: 'Tracking Only',
                desc: 'Logs cashflow analytics and budgets without altering account balances.',
              },
            ]
          ).map((opt) => {
            const active = recordingMode === opt.id;
            return (
              <button
                key={opt.id}
                id={`recording-mode-${opt.id.toLowerCase()}`}
                type="button"
                aria-pressed={active}
                onClick={() => void handleRecordingModeChange(opt.id)}
                className={cn(
                  'text-left p-4 rounded-xl border cursor-pointer transition-colors space-y-1',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                    {opt.title}
                  </span>
                  {active && <Check className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Reporting Period */}
      <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
        <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
          Default Reporting Horizon
        </h4>
        <div className="grid grid-cols-5 gap-1.5">
          {(['1M', '3M', '6M', '1Y', 'ALL'] as DefaultReportingPeriodId[]).map((p) => (
            <button
              key={p}
              type="button"
              id={`reporting-period-${p.toLowerCase()}`}
              aria-pressed={reportingPeriod === p}
              onClick={() => void handleReportingPeriodChange(p)}
              className={cn(
                'min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer tabular-nums',
                reportingPeriod === p
                  ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                  : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Cashflow Categories Shortcut */}
      {onOpenCategories && (
        <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
              Cashflow Categories
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
              Organize 2-level income and expense categories, icons, and priority order.
            </p>
          </div>
          <button
            id="open-category-management-btn"
            type="button"
            onClick={() => {
              onCloseParent();
              onOpenCategories();
            }}
            className="min-h-[44px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Tags className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
            <span>Manage Categories</span>
          </button>
        </div>
      )}
    </div>
  );
};

/* ── 2. Privacy & Security Center ──────────────────────────────────────────── */

export const PrivacySecurityPanel: React.FC<{
  onOpenPasscodeModal: (mode: 'setup' | 'change' | 'disable') => void;
  onCloseParent: () => void;
  onSuccessToast: (msg: string) => void;
}> = ({ onOpenPasscodeModal, onCloseParent, onSuccessToast }) => {
  const { updateUserSettings } = useFinancialData();
  const { appearance, updateAppearance } = useSystemThemeSync();
  const {
    isPasscodeConfigured,
    passcodeLength,
    lockTimeoutSeconds,
    biometricEnabled,
    biometricAvailable,
    hasBiometricCredential,
    enableBiometrics,
    disableBiometrics,
    lockVault,
  } = useSecurity();

  const biometricStateLabel = !biometricAvailable
    ? 'Unsupported on this browser/device'
    : hasBiometricCredential && biometricEnabled
    ? 'Configured & active'
    : hasBiometricCredential
    ? 'Passkey registered (paused)'
    : 'Supported · Not configured yet';

  return (
    <div id="privacy-security-panel" data-ui-v2="" className="space-y-5">
      {/* Privacy Mode */}
      <div className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {appearance.privacyMode ? (
              <EyeOff className="w-4 h-4 text-[var(--color-warning)] mt-0.5 shrink-0" />
            ) : (
              <Eye className="w-4 h-4 text-[var(--color-info)] mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                Privacy Mode (Visual Masking)
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                Masks rupee values on Home, Accounts, Analytics, Integrity, and preview screens on this device only. Privacy Mode is a shoulder-surfing aid, <strong>not</strong> storage encryption.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={appearance.privacyMode}
            aria-label="Toggle Privacy Mode"
            onClick={() => {
              const next = !appearance.privacyMode;
              updateAppearance({ privacyMode: next });
              onSuccessToast(next ? '✓ Privacy Mode enabled' : '✓ Privacy Mode disabled');
            }}
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
              appearance.privacyMode
                ? 'bg-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-strong)]'
            )}
          >
            <span
              className={cn(
                'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
                appearance.privacyMode ? 'translate-x-6' : 'translate-x-1'
              )}
            />
          </button>
        </div>
      </div>

      {/* Passcode Lock */}
      <div className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            {isPasscodeConfigured ? (
              <Lock className="w-4 h-4 text-[var(--color-positive)] mt-0.5 shrink-0" />
            ) : (
              <KeyRound className="w-4 h-4 text-[var(--color-text-muted)] mt-0.5 shrink-0" />
            )}
            <div>
              <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                {isPasscodeConfigured
                  ? `${passcodeLength}-Digit Passcode Active`
                  : 'App Passcode Lock (Optional)'}
              </p>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                Protected with salted PBKDF2-SHA256 hashing and progressive failed-attempt lockout.
              </p>
            </div>
          </div>

          {!isPasscodeConfigured ? (
            <button
              type="button"
              onClick={() => onOpenPasscodeModal('setup')}
              className="min-h-[40px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer"
            >
              Set Passcode
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onCloseParent();
                  lockVault();
                }}
                className="min-h-[40px] px-3 rounded-lg border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] text-[var(--color-warning)] text-xs font-semibold cursor-pointer"
              >
                Lock Now
              </button>
              <button
                type="button"
                onClick={() => onOpenPasscodeModal('change')}
                className="min-h-[40px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-primary)] text-xs font-semibold cursor-pointer"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => onOpenPasscodeModal('disable')}
                className="min-h-[40px] px-3 rounded-lg border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] text-[var(--color-negative)] text-xs font-semibold cursor-pointer"
              >
                Turn Off
              </button>
            </div>
          )}
        </div>

        {/* Biometrics & Auto-lock */}
        {isPasscodeConfigured && (
          <div className="pt-3 border-t border-[var(--color-border-subtle)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Fingerprint className="w-4 h-4 text-[var(--color-info)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                    Biometric Fast Unlock (WebAuthn)
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)]">{biometricStateLabel}</p>
                </div>
              </div>
              {biometricAvailable && (
                <button
                  type="button"
                  onClick={async () => {
                    if (biometricEnabled) {
                      await disableBiometrics();
                      onSuccessToast('✓ Biometric unlock disabled');
                    } else {
                      const res = await enableBiometrics();
                      onSuccessToast(
                        res.success
                          ? '✓ Biometric passkey registered'
                          : `Notice: ${res.error || 'Biometrics setup cancelled'}`
                      );
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer"
                >
                  {biometricEnabled ? 'Disable' : 'Set Up Passkey'}
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--color-text-secondary)] inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--color-info)]" />
                  Auto-Lock Timeout
                </span>
                <span className="font-mono text-[11px] text-[var(--color-text-muted)]">
                  {lockTimeoutSeconds === 0 ? 'Immediately' : `${lockTimeoutSeconds}s`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { seconds: 0, label: 'Instant' },
                  { seconds: 30, label: '30s' },
                  { seconds: 60, label: '1 min' },
                  { seconds: 300, label: '5 min' },
                ].map((opt) => (
                  <button
                    key={opt.seconds}
                    type="button"
                    onClick={async () => {
                      await updateUserSettings({ lockTimeoutSeconds: opt.seconds });
                      onSuccessToast(`✓ Auto-lock set to ${opt.label}`);
                    }}
                    className={cn(
                      'min-h-[40px] rounded-lg border text-xs font-semibold cursor-pointer',
                      (lockTimeoutSeconds ?? 0) === opt.seconds
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-start gap-2.5 text-xs text-[var(--color-text-secondary)]">
        <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Afinity never requests or stores bank passwords, OTPs, UPI PINs, card CVVs, or broker login credentials. All vault data stays local on this device.
        </p>
      </div>
    </div>
  );
};

/* ── 3. Data, Backup & Portable Preferences Panel ──────────────────────────── */

export const DataBackupPanel: React.FC<{
  onOpenBackupModal: () => void;
  onOpenCsvModal?: () => void;
  onOpenImportModal?: () => void;
  onOpenPdfModal?: () => void;
  onCloseParent: () => void;
  onSuccessToast: (msg: string) => void;
}> = ({
  onOpenBackupModal,
  onOpenCsvModal,
  onOpenImportModal,
  onOpenPdfModal,
  onCloseParent,
  onSuccessToast,
}) => {
  const { appearance, updateAppearance } = useSystemThemeSync();
  const { updateUserSettings } = useFinancialData();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'positive' | 'negative';
    text: string;
  } | null>(null);

  const handleExportAppearance = () => {
    const json = exportPortableAppearanceJson(appearance);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afinity-appearance-preferences-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onSuccessToast('✓ Portable appearance preferences exported (privacy & credentials excluded)');
  };

  const handleImportAppearanceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = importPortableAppearanceJson(text);
      if (result.ok === false) {
        setImportFeedback({ tone: 'negative', text: result.error });
        return;
      }
      const next = updateAppearance({
        ...result.preferences,
        privacyMode: appearance.privacyMode,
      });
      await updateUserSettings({ appearance: result.preferences, numberingSystem: next.numberingSystem });
      setImportFeedback({
        tone: 'positive',
        text:
          result.warnings.length > 0
            ? `Appearance imported. ${result.warnings.join(' ')}`
            : 'Appearance preferences validated and applied. Financial records were not touched.',
      });
      onSuccessToast('✓ Portable appearance preferences imported');
    } catch {
      setImportFeedback({ tone: 'negative', text: 'Failed to read the selected file.' });
    }
  };

  const actions = [
    {
      id: 'open-import-modal-btn',
      title: 'Import Financial Data',
      desc: 'Afinity JSON backups, CSV ledgers & Money Manager archives with preview.',
      label: 'Import Data',
      icon: UploadCloud,
      onClick: () => {
        onCloseParent();
        (onOpenImportModal || onOpenBackupModal)();
      },
    },
    {
      id: 'open-pdf-export-modal-btn',
      title: 'Financial Report Studio (PDF)',
      desc: 'Unencrypted print-ready local statements with Indian FY presets and editorial styles.',
      label: 'Report Studio',
      icon: FileText,
      onClick: () => {
        onCloseParent();
        (onOpenPdfModal || onOpenBackupModal)();
      },
    },
    {
      id: 'open-csv-export-modal-btn',
      title: 'Export Spreadsheet (CSV)',
      desc: 'Formula-safe unencrypted spreadsheet exports for Excel, Sheets, or archival review.',
      label: 'Export CSV',
      icon: FileSpreadsheet,
      onClick: () => {
        onCloseParent();
        (onOpenCsvModal || onOpenBackupModal)();
      },
    },
    {
      id: 'open-backup-modal-btn',
      title: 'Vault Recovery Center',
      desc: 'Unencrypted JSON snapshots (v2.1) across 20 AfinityDB stores with SHA-256 checksum.',
      label: 'Recovery Center',
      icon: Database,
      onClick: () => {
        onCloseParent();
        onOpenBackupModal();
      },
    },
  ];

  return (
    <div id="data-backup-panel" data-ui-v2="" className="space-y-6">
      <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Icon className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{item.desc}</p>
                </div>
              </div>
              <button
                id={item.id}
                type="button"
                onClick={item.onClick}
                className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] hover:border-[var(--color-border-strong)] text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer shrink-0"
              >
                {item.label}
              </button>
            </div>
          );
        })}
      </div>

      {/* Portable Appearance Preferences Import/Export */}
      <div className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-3">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            Portable Appearance Preferences
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
            Share or back up only your validated visual, typography, navigation, and formatting preferences. Excludes device-local Privacy Mode, financial records, and all security credentials.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            id="export-appearance-prefs-btn"
            type="button"
            onClick={handleExportAppearance}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Preferences</span>
          </button>
          <button
            id="import-appearance-prefs-btn"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Preferences</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportAppearanceFile(e)}
            className="hidden"
          />
        </div>

        {importFeedback && (
          <p
            role="status"
            className={cn(
              'text-xs flex items-start gap-1.5 pt-1',
              importFeedback.tone === 'positive'
                ? 'text-[var(--color-positive)]'
                : 'text-[var(--color-negative)]'
            )}
          >
            {importFeedback.tone === 'positive' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{importFeedback.text}</span>
          </p>
        )}
      </div>

      <DataManagementCenter
        onOpenPdfModal={onOpenPdfModal}
        onCloseParent={onCloseParent}
        onSuccessToast={onSuccessToast}
      />
    </div>
  );
};

/* ── 4. Market Data & Integrations Panel ───────────────────────────────────── */

export const MarketIntegrationsPanel: React.FC<{
  onSuccessToast: (msg: string) => void;
}> = ({ onSuccessToast }) => {
  const {
    settings,
    investments,
    updatePriceRefreshFrequency,
    refreshInvestmentPrices,
    isPriceRefreshing,
  } = useFinancialData();

  const activeInvestments = investments.filter((h) => (h.status || 'active') === 'active');
  const staleCount = activeInvestments.filter((h) => h.priceStatus === 'stale' || h.priceFreshness === 'STALE').length;
  const manualLockedCount = activeInvestments.filter((h) => h.manualPriceLocked).length;
  const unsupportedCount = activeInvestments.filter((h) => {
    const t = String(h.assetType || h.type || '').toUpperCase();
    return t === 'UNLISTED_EQUITY' || t === 'IPO' || t === 'GOLD' || t === 'SGB' || t === 'JEWELLERY' || h.priceStatus === 'unlisted';
  }).length;
  const marketSession = getIndianMarketSession();

  const handleFrequencyChange = async (freq: InvestmentPriceRefreshFrequency) => {
    try {
      await updatePriceRefreshFrequency(freq);
      onSuccessToast(`✓ Price sync set to ${freq.replace('_', ' ')}`);
    } catch {
      onSuccessToast('Failed to update price refresh frequency');
    }
  };

  const handleManualSync = async () => {
    try {
      const summary = await refreshInvestmentPrices({ force: true });
      if (summary.isCompleteSuccess) {
        onSuccessToast(
          summary.totalUpdated > 0
            ? `✓ Updated ${summary.totalUpdated} investment price${summary.totalUpdated === 1 ? '' : 's'}`
            : summary.statusHeadline || '✓ All eligible investment prices checked'
        );
      } else {
        onSuccessToast(
          summary.statusHeadline || `Checked holdings (${summary.totalFailed} unavailable)`
        );
      }
    } catch {
      onSuccessToast('Price update unavailable or offline');
    }
  };

  const provenanceLegend = [
    { label: 'Delayed', desc: 'Public exchange quote (~15m delayed during IST trading hours).', tone: 'text-[var(--color-info)]' },
    { label: 'Closing', desc: 'Latest completed trading session close or daily AMFI NAV.', tone: 'text-[var(--color-positive)]' },
    { label: 'Stale', desc: 'Older than the latest completed trading session; tap Refresh All.', tone: 'text-[var(--color-warning)]' },
    { label: 'Manual', desc: 'User-entered valuation; lockable to skip automatic refreshes.', tone: 'text-[var(--color-text-secondary)]' },
    { label: 'Unavailable', desc: 'Endpoint unreachable, unlisted equity, or ticker needs remapping.', tone: 'text-[var(--color-negative)]' },
  ];

  return (
    <div id="market-integrations-panel" data-ui-v2="" className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Investment Price Refresh Schedule
            </h4>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {settings.lastMarketPriceRefreshAt
                ? `Last successful sync: ${formatPriceUpdatedTime(settings.lastMarketPriceRefreshAt)}`
                : 'No automated price sync recorded yet.'}
            </p>
            {settings.lastMarketPriceFailureAt && (
              <p className="text-[11px] text-[var(--color-warning)] mt-0.5">
                Last failed check: {formatPriceUpdatedTime(settings.lastMarketPriceFailureAt)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void handleManualSync()}
            disabled={isPriceRefreshing}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isPriceRefreshing && 'animate-spin')} />
            <span>{isPriceRefreshing ? 'Syncing…' : 'Refresh All'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[
            { key: 'twice_daily' as const, label: 'Twice Daily (12h)' },
            { key: 'once_daily' as const, label: 'Once Daily (24h)' },
            { key: 'manual_only' as const, label: 'Manual Only' },
          ].map((opt) => {
            const active = (settings.priceRefreshFrequency || 'twice_daily') === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => void handleFrequencyChange(opt.key)}
                className={cn(
                  'min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] text-[var(--color-text-secondary)]'
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Providers & Portfolio Coverage */}
      <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Active Data Providers &amp; Session
          </h4>
          <span className="text-[11px] text-[var(--color-text-dim)]">
            {marketSession.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="p-3 rounded-lg bg-[var(--color-bg-subtle)]">
            <span className="font-semibold text-[var(--color-text-primary)] block">Stocks &amp; ETFs (NSE / BSE)</span>
            <span className="text-[11px] text-[var(--color-text-muted)] block mt-0.5">
              Same-origin proxy · Yahoo Finance v8 Chart (delayed, no key required)
            </span>
          </div>
          <div className="p-3 rounded-lg bg-[var(--color-bg-subtle)]">
            <span className="font-semibold text-[var(--color-text-primary)] block">Mutual Funds (AMFI)</span>
            <span className="text-[11px] text-[var(--color-text-muted)] block mt-0.5">
              AMFI Open API (api.mfapi.in) · Daily closing NAV (no key required)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--color-border-subtle)] tabular-nums text-center">
          <div>
            <span className="block text-sm font-semibold text-[var(--color-warning)]">{staleCount}</span>
            <span className="block text-[10px] text-[var(--color-text-dim)]">Stale</span>
          </div>
          <div>
            <span className="block text-sm font-semibold text-[var(--color-text-primary)]">{manualLockedCount}</span>
            <span className="block text-[10px] text-[var(--color-text-dim)]">Manual Locked</span>
          </div>
          <div>
            <span className="block text-sm font-semibold text-[var(--color-text-muted)]">{unsupportedCount}</span>
            <span className="block text-[10px] text-[var(--color-text-dim)]">Manual / Unlisted</span>
          </div>
        </div>

        <p className="text-[10px] text-[var(--color-text-dim)]">
          {marketSession.holidayCalendarNotice}
        </p>
      </div>

      {/* Honest Provenance Legend */}
      <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2.5">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
          Price Provenance States
        </h4>
        <div className="divide-y divide-[var(--color-border-subtle)]">
          {provenanceLegend.map((item) => (
            <div key={item.label} className="flex items-start justify-between gap-3 py-2 first:pt-0 last:pb-0 text-xs">
              <span className={cn('font-semibold w-24 shrink-0', item.tone)}>{item.label}</span>
              <span className="text-[var(--color-text-muted)] flex-1">{item.desc}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[var(--color-text-dim)] pt-2 border-t border-[var(--color-border-subtle)] flex items-start gap-1.5">
          <WifiOff className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>Public ticker lookups never transmit your holding quantities, cost basis, portfolio value, or API keys.</span>
        </p>
      </div>
    </div>
  );
};

/* ── 5. Performance & Accessibility Center ─────────────────────────────────── */

export const PerformanceAccessibilityPanel: React.FC<{
  onNavigateTab: (tab: 'appearance') => void;
  onSuccessToast: (msg: string) => void;
}> = ({ onNavigateTab, onSuccessToast }) => {
  const { appearance, updateAppearance } = useSystemThemeSync();
  const osReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  return (
    <div id="performance-accessibility-panel" data-ui-v2="" className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2">
          <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
            Visual Effect Intensity
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Currently set to <strong className="capitalize text-[var(--color-text-primary)]">{appearance.effectIntensity}</strong>.
            Choose Minimal on older phones or battery-saver sessions.
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('appearance')}
            className="text-xs font-semibold text-[var(--color-accent-primary-hover)] hover:underline cursor-pointer"
          >
            Open Appearance Atelier →
          </button>
        </div>

        <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2">
          <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
            High-Contrast Daylight Mode
          </p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Archival White maximizes daylight contrast with crisp borders and deep forest ink.
          </p>
          <button
            type="button"
            onClick={() => {
              updateAppearance({ themeId: 'high_contrast_light', accentPreset: 'theme_default', customAccentHex: null });
              onSuccessToast('✓ Switched to Archival White high-contrast theme');
            }}
            className="text-xs font-semibold text-[var(--color-accent-primary-hover)] hover:underline cursor-pointer"
          >
            Enable Archival White →
          </button>
        </div>
      </div>

      <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold font-heading text-[var(--color-text-primary)]">
            Motion &amp; OS Reduced-Motion Compliance
          </span>
          <span className={osReducedMotion ? 'text-[var(--color-warning)] font-semibold' : 'text-[var(--color-text-muted)]'}>
            {osReducedMotion ? 'OS Reduce Motion: ON' : 'OS Reduce Motion: Standard'}
          </span>
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          Even when Cinematic effect intensity is selected, Afinity honors your operating system&apos;s reduced-motion setting and suppresses decorative transitions automatically.
        </p>
      </div>

      {/* Launch Experience Selector (UI 18.1) */}
      <div
        id="launch-experience-section"
        className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold font-heading text-[var(--color-text-primary)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Launch Experience</span>
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Choose the cold-start animated splash sequence. Internal navigation never replays the launch screen.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[var(--color-accent-primary)]">
            {LAUNCH_MODE_OPTIONS.find((m) => m.id === (appearance.launchMode || 'cinematic'))?.durationLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="radiogroup" aria-label="Application launch mode">
          {LAUNCH_MODE_OPTIONS.map((opt) => {
            const active = (appearance.launchMode || 'cinematic') === opt.id;
            return (
              <button
                key={opt.id}
                id={`launch-mode-${opt.id}`}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  updateAppearance({ launchMode: opt.id as LaunchModeId });
                  onSuccessToast(`✓ Launch Experience set to ${opt.label}`);
                }}
                className={cn(
                  'p-3.5 rounded-xl border text-left transition-colors cursor-pointer space-y-1',
                  active
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                    : 'border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-hover)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                    {opt.label}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] af-tabular-num">
                    {opt.durationLabel}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
                  {opt.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold font-heading text-[var(--color-text-primary)]">
            Offline &amp; Runtime Status
          </span>
          <span className={isOnline ? 'text-[var(--color-positive)] font-semibold' : 'text-[var(--color-warning)] font-semibold'}>
            {isOnline ? 'Online' : 'Offline Mode'}
          </span>
        </div>
        <p className="text-[11px] text-[var(--color-text-muted)] leading-relaxed">
          Fraunces and Manrope fonts are bundled locally. Progressive Web App updates never clear your IndexedDB financial vault.
        </p>
      </div>
    </div>
  );
};

/* ── 6. Application Information & 5 Distinct Reset Safeguards ──────────────── */

export const AppInfoResetsPanel: React.FC<{
  onOpenOnboarding: () => void;
  onNavigateWidgets: () => void;
  onNavigateDeveloper?: () => void;
  onOpenClearDataConfirm: () => void;
  onOpenDemoDataConfirm: () => void;
  onCloseParent: () => void;
  onSuccessToast: (msg: string) => void;
}> = ({
  onOpenOnboarding,
  onNavigateWidgets,
  onNavigateDeveloper,
  onOpenClearDataConfirm,
  onOpenDemoDataConfirm,
  onCloseParent,
  onSuccessToast,
}) => {
  const { settings, updateUserSettings } = useFinancialData();
  const { appearance, updateAppearance } = useSystemThemeSync();
  const { isInstalled, canInstall, isIOS, promptInstall, resetDismissal } = usePwaInstall();

  const [pendingReset, setPendingReset] = useState<
    null | 'appearance' | 'navigation' | 'dashboard' | 'supported'
  >(null);

  const handleScopedReset = async (
    scope: 'appearance' | 'navigation' | 'dashboard' | 'supported'
  ) => {
    try {
      if (scope === 'appearance') {
        const next = resetAppearancePreferences({
          preservePrivacy: true,
          currentPrivacy: appearance.privacyMode,
          current: appearance,
        });
        updateAppearance(next);
        await updateUserSettings({ theme: 'titanium_dark' });
        onSuccessToast('✓ Appearance reset only (navigation, dashboard & data untouched)');
      } else if (scope === 'navigation') {
        const next = resetNavigationPreferences(appearance);
        updateAppearance({
          navigationStyle: next.navigationStyle,
          showNavLabels: next.showNavLabels,
          primaryNavDestinations: [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
          quickActionOrder: [...DEFAULT_QUICK_ACTION_ORDER],
        });
        onSuccessToast('✓ Navigation preferences reset only');
      } else if (scope === 'dashboard') {
        await updateUserSettings({
          dashboardCardOrder: [...DEFAULT_DASHBOARD_ORDER],
          hiddenDashboardCards: [],
          dashboardPreset: 'balanced',
        });
        onSuccessToast('✓ Dashboard arrangement reset only');
      } else if (scope === 'supported') {
        const next = resetSupportedSettingsOnly({
          preservePrivacy: true,
          currentPrivacy: appearance.privacyMode,
        });
        updateAppearance(next);
        await updateUserSettings({
          theme: 'titanium_dark',
          numberingSystem: 'indian',
          dashboardCardOrder: [...DEFAULT_DASHBOARD_ORDER],
          hiddenDashboardCards: [],
          dashboardPreset: 'balanced',
        });
        onSuccessToast('✓ Supported preferences reset (passcode & financial data preserved)');
      }
    } catch {
      onSuccessToast('Reset operation failed');
    } finally {
      setPendingReset(null);
    }
  };

  return (
    <div id="app-info-resets-panel" data-ui-v2="" className="space-y-6">
      {/* Metadata */}
      <div className="p-4 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] space-y-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--color-info)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Afinity Personal Wealth Vault <span className="text-xs font-medium text-[var(--color-accent-primary)] ml-1">v{APP_VERSION}</span>
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Local-first IndexedDB storage · AfinityDB v11 (20 object stores) · Backup v{CURRENT_BACKUP_VERSION}
              {settings.dataVersion ? ` · Data schema v${settings.dataVersion}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--color-border-subtle)]">
          {!isInstalled ? (
            <button
              id="settings-install-pwa-btn"
              type="button"
              onClick={async () => {
                resetDismissal();
                if (canInstall) {
                  const res = await promptInstall();
                  if (res === 'accepted') onSuccessToast('✓ Afinity installed!');
                } else if (isIOS) {
                  onSuccessToast('Safari Share → Add to Home Screen');
                } else {
                  onSuccessToast('Browser menu (⋮) → Install Afinity');
                }
              }}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Install App</span>
            </button>
          ) : (
            <span className="min-h-[42px] px-3.5 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-xs font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Standalone App Installed
            </span>
          )}

          <button
            id="settings-open-widgets-btn"
            type="button"
            onClick={() => {
              onCloseParent();
              onNavigateWidgets();
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Widget Studio</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseParent();
              onOpenOnboarding();
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Guided Tour</span>
          </button>
        </div>
      </div>

      {/* Compact Developer Preview Card (UI 18.1) */}
      <div
        id="settings-developer-preview-card"
        className="p-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 aspect-[4/5] rounded-xl overflow-hidden border border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)] shrink-0">
            <img
              src={DEVELOPER_PROFILE.portraitUrl}
              alt={DEVELOPER_PROFILE.portraitAlt}
              width={48}
              height={60}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-[45%_30%] block"
            />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--color-accent-primary)]">
              {DEVELOPER_PROFILE.attributionLabel}
            </p>
            <p className="text-sm font-semibold font-heading text-[var(--color-text-primary)] truncate">
              {DEVELOPER_PROFILE.name}
            </p>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {DEVELOPER_PROFILE.shortRole}
            </p>
          </div>
        </div>

        {onNavigateDeveloper && (
          <button
            id="settings-view-developer-btn"
            type="button"
            onClick={() => {
              onCloseParent();
              onNavigateDeveloper();
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-surface)] hover:bg-[var(--color-bg-hover)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <span>View Developer Profile</span>
            <ChevronRight className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
          </button>
        )}
      </div>

      {/* 5 Clearly Separated Reset Operations */}
      <div className="space-y-2.5">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            Scoped Preference Resets
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Customization resets never delete accounts, transactions, investments, or passcode locks.
          </p>
        </div>

        <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          {(
            [
              { key: 'appearance', title: '1. Reset Appearance Only', desc: 'Theme, accent, typography, density, surfaces & motion.' },
              { key: 'navigation', title: '2. Reset Navigation Only', desc: 'Dock style, labels, pinned destinations & Quick Update order.' },
              { key: 'dashboard', title: '3. Reset Dashboard Layout Only', desc: 'Restores all 20 Home cards to Balanced order.' },
              { key: 'supported', title: '4. Reset All Non-Financial Settings', desc: 'Resets appearance, navigation, dashboard & formatting defaults.' },
            ] as const
          ).map((item) => (
            <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-primary)]">{item.title}</p>
                <p className="text-[11px] text-[var(--color-text-muted)]">{item.desc}</p>
              </div>
              {pendingReset === item.key ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPendingReset(null)}
                    className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-default)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    id={`confirm-reset-${item.key}-btn`}
                    type="button"
                    onClick={() => void handleScopedReset(item.key)}
                    className="min-h-[38px] px-3 rounded-lg bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer"
                  >
                    Confirm
                  </button>
                </div>
              ) : (
                <button
                  id={`reset-scope-${item.key}-btn`}
                  type="button"
                  onClick={() => setPendingReset(item.key)}
                  className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-secondary)] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Operation 5: Destructive Vault Data Operations (Explicitly Separated) */}
      <div className="p-4 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-negative-soft)] space-y-3">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-negative)]">
            5. Destructive Vault Data Operations
          </h4>
          <p className="text-xs text-[var(--color-text-secondary)] mt-0.5 leading-relaxed">
            These actions erase or replace financial records inside IndexedDB. Export a JSON backup before proceeding.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            id="btn-open-reset-recovery"
            onClick={() => {
              window.location.hash = '#/settings/reset-recovery';
            }}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-xs font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Open Reset &amp; Recovery Center</span>
          </button>
          <button
            type="button"
            onClick={onOpenClearDataConfirm}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-warning)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Data (Start Empty)</span>
          </button>
          <button
            type="button"
            onClick={onOpenDemoDataConfirm}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--color-negative-border)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-negative)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Load Demo Data</span>
          </button>
        </div>
      </div>
    </div>
  );
};
