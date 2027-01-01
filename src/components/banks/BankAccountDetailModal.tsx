import React, { useState } from 'react';
import {
  X,
  Scale,
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ArrowRightLeft,
  Info,
  Clock,
  History,
  ShieldCheck,
  Calculator,
  Plus,
  ChevronRight,
} from 'lucide-react';
import {
  BankAccount,
  BankAverageBalanceRecord,
  AverageBalancePeriod,
  AverageBalanceSource,
} from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { getBankBrandTheme } from '../../utils/bankThemes';
import {
  getBankAccountAverageBalanceStatus,
  calculateEstimatedAverageBalanceFromHistory,
} from '../../services/calculations';
import { cn } from '../../utils/cn';

const formatDate = (dateStr?: string) => {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

interface BankAccountDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount | null;
  onEditAccount: (account: BankAccount) => void;
  onUpdateBalance: (account: BankAccount) => void;
  onTransfer: (account: BankAccount) => void;
  onCloseAccount: (account: BankAccount) => void;
}

export const BankAccountDetailModal: React.FC<BankAccountDetailModalProps> = ({
  isOpen,
  onClose,
  account,
  onEditAccount,
  onUpdateBalance,
  onTransfer,
}) => {
  const { balanceHistory, fixedDeposits, logBankAccountAverageBalance, updateBankAccount } =
    useFinancialData();

  const [activeTab, setActiveTab] = useState<'overview' | 'log_average' | 'history' | 'settings'>(
    'overview'
  );

  const [logAmount, setLogAmount] = useState<string>('');
  const [logPeriod, setLogPeriod] = useState<AverageBalancePeriod>('monthly');
  const [logPeriodLabel, setLogPeriodLabel] = useState<string>(() => {
    const d = new Date();
    return d.toLocaleString('default', { month: 'long', year: 'numeric' });
  });
  const [logDate, setLogDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [logSource, setLogSource] = useState<AverageBalanceSource>('manual');
  const [logNotes, setLogNotes] = useState<string>('');
  const [isLogging, setIsLogging] = useState<boolean>(false);
  const [logSuccessMessage, setLogSuccessMessage] = useState<string | null>(null);
  const [logErrorMessage, setLogErrorMessage] = useState<string | null>(null);

  const [calculationPreview, setCalculationPreview] = useState<{
    averageBalance: number;
    sampleCount: number;
    periodDays: number;
    startDate: string;
    endDate: string;
    method: string;
  } | null>(null);

  const [settingsMonitoringEnabled, setSettingsMonitoringEnabled] = useState<boolean>(false);
  const [settingsRequiredAmount, setSettingsRequiredAmount] = useState<string>('0');
  const [settingsPeriod, setSettingsPeriod] = useState<AverageBalancePeriod>('monthly');
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);
  const [settingsSuccessMessage, setSettingsSuccessMessage] = useState<string | null>(null);

  React.useEffect(() => {
    if (account) {
      const req = account.averageBalanceRequirement ?? account.requiredAverageBalance ?? 0;
      setSettingsMonitoringEnabled(Boolean(account.averageBalanceMonitoringEnabled || req > 0));
      setSettingsRequiredAmount(String(req));
      setSettingsPeriod(account.averageBalancePeriod || 'monthly');
      setLogPeriod(account.averageBalancePeriod || 'monthly');
      setLogAmount(
        account.actualAverageBalance !== undefined
          ? String(account.actualAverageBalance)
          : String(account.balance || 0)
      );
    }
  }, [account]);

  if (!isOpen || !account) return null;

  const brandTheme = getBankBrandTheme(
    account.institutionName || account.bankName || account.displayName || account.name
  );
  const isOverdrawn = Number(account.balance) < 0;
  const normalizedStatus = (account.status || 'active').toLowerCase();
  const isInactive = normalizedStatus === 'inactive' || normalizedStatus === 'paused' || normalizedStatus === 'deactivated';
  const isArchived = normalizedStatus === 'archived' || normalizedStatus === 'closed';
  const avgStatus = getBankAccountAverageBalanceStatus(account);
  const records: BankAverageBalanceRecord[] = account.averageBalanceRecords || [];

  const linkedFDs = (fixedDeposits || []).filter(
    (fd) => fd.linkedAccountId === account.id && fd.status === 'active'
  );

  const handleRunAutoCalculation = () => {
    const result = calculateEstimatedAverageBalanceFromHistory(account, balanceHistory, logPeriod);
    setCalculationPreview(result);
    setLogAmount(String(result.averageBalance));
    setLogSource('calculated');
    setLogNotes(
      result.sampleCount > 0
        ? `Calculated from ${result.sampleCount} balance events (${result.startDate} to ${result.endDate})`
        : `Calculated from steady account balance (${result.periodDays} days)`
    );
  };

  const handleLogAverageBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogErrorMessage(null);
    setLogSuccessMessage(null);

    const amountNum = parseFloat(logAmount);
    if (isNaN(amountNum)) {
      setLogErrorMessage('Please enter a valid numeric average balance amount.');
      return;
    }

    setIsLogging(true);
    try {
      await logBankAccountAverageBalance(account.id, {
        date: logDate,
        period: logPeriod,
        periodLabel:
          logPeriodLabel.trim() ||
          (logPeriod === 'monthly' ? 'Monthly Average' : 'Quarterly Average'),
        amount: amountNum,
        source: logSource,
        requiredAmount: avgStatus.requiredAmount,
        notes: logNotes.trim() || undefined,
      });

      setLogSuccessMessage(
        `Average balance record of ${formatRupee(amountNum)} logged successfully.`
      );
      setTimeout(() => {
        setLogSuccessMessage(null);
        setActiveTab('overview');
      }, 1200);
    } catch (err: any) {
      console.error('Failed to log average balance:', err);
      setLogErrorMessage(err?.message || 'Failed to record average balance.');
    } finally {
      setIsLogging(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSettings(true);
    setSettingsSuccessMessage(null);

    const reqNum = parseFloat(settingsRequiredAmount) || 0;
    try {
      await updateBankAccount(account.id, {
        averageBalanceMonitoringEnabled: settingsMonitoringEnabled,
        averageBalanceRequirement: reqNum,
        requiredAverageBalance: reqNum,
        averageBalancePeriod: settingsPeriod,
        lastAverageBalanceUpdate: new Date().toISOString(),
      });

      setSettingsSuccessMessage('Average balance requirements updated successfully.');
      setTimeout(() => {
        setSettingsSuccessMessage(null);
        setActiveTab('overview');
      }, 1000);
    } catch (err: any) {
      console.error('Failed to update requirement settings:', err);
    } finally {
      setIsSavingSettings(false);
    }
  };

  return (
    <div
      id="modal-bank-account-detail"
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-sm overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl rounded-t-2xl sm:rounded-2xl bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] max-h-[94vh] flex flex-col overflow-hidden">
        {/* Top institution accent hairline */}
        <div
          className="h-[3px] w-full shrink-0"
          style={{
            background: isOverdrawn
              ? 'var(--color-negative)'
              : `linear-gradient(90deg, ${brandTheme.accentColor} 0%, transparent 90%)`,
          }}
        />

        {/* Editorial Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-[var(--color-divider)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <BankBrandBadge
              bankName={account.bankName}
              institutionName={account.institutionName || account.displayName || account.name}
              size="lg"
            />
            <div className="min-w-0">
              <h2 className="text-xl sm:text-2xl font-semibold text-[var(--color-text-primary)] font-serif leading-tight truncate">
                {account.displayName || account.name}
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] mt-1 truncate">
                <span className="font-medium text-[var(--color-text-secondary)]">
                  {account.institutionName || account.bankName || brandTheme.name}
                </span>
                <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                <span className="capitalize">{account.accountType}</span>
                <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                <span className="font-mono tabular-nums">
                  {account.accountNumberMasked ||
                    (account.last4 ? `•••• ${account.last4}` : '•••• ••••')}
                </span>
                {account.ifscCode && (
                  <>
                    <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                    <span className="font-mono">{account.ifscCode}</span>
                  </>
                )}
                {isInactive && (
                  <>
                    <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-warning)] font-semibold">Inactive</span>
                  </>
                )}
                {isArchived && (
                  <>
                    <span className="mx-1.5 text-[var(--color-text-dim)]">·</span>
                    <span className="text-[var(--color-text-dim)] font-semibold">Closed</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              id="btn-header-edit-bank-details"
              type="button"
              onClick={() => onEditAccount(account)}
              className="af-btn-secondary hidden sm:inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
              <span>Edit</span>
            </button>
            <button
              id="btn-close-bank-detail"
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-6 pt-3 shrink-0 overflow-x-auto no-scrollbar">
          <div className="grid grid-cols-4 sm:flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-[11px] sm:text-xs">
            <button
              id="tab-btn-overview"
              type="button"
              onClick={() => setActiveTab('overview')}
              className={cn(
                'min-h-[36px] px-2 sm:px-3 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer text-center',
                activeTab === 'overview'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              Overview
            </button>
            <button
              id="tab-btn-log-average"
              type="button"
              onClick={() => setActiveTab('log_average')}
              className={cn(
                'min-h-[36px] px-2 sm:px-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer',
                activeTab === 'log_average'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Plus className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span>Log Avg</span>
            </button>
            <button
              id="tab-btn-history"
              type="button"
              onClick={() => setActiveTab('history')}
              className={cn(
                'min-h-[36px] px-2 sm:px-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer',
                activeTab === 'history'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <History className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span>History ({records.length})</span>
            </button>
            <button
              id="tab-btn-settings"
              type="button"
              onClick={() => setActiveTab('settings')}
              className={cn(
                'min-h-[36px] px-2 sm:px-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer',
                activeTab === 'settings'
                  ? 'bg-[var(--color-bg-card)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              )}
            >
              <Scale className="w-3 h-3 shrink-0 hidden sm:inline" />
              <span>Rules</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Hairline 2-column Ledger & Average Balance strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-0 sm:divide-x sm:divide-[var(--color-divider)] pb-5 border-b border-[var(--color-divider)]">
                <div className="sm:pr-6 space-y-1.5">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)] block">
                    {isOverdrawn ? 'Overdrawn Liability' : 'Current Ledger Balance'}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <MoneyDisplay
                      amount={account.balance}
                      size="2xl"
                      className={cn(
                        'font-serif af-display-num',
                        isOverdrawn ? 'text-[var(--color-negative)]' : 'text-[var(--color-text-primary)]'
                      )}
                    />
                    {isOverdrawn && (
                      <span className="text-[11px] font-semibold text-[var(--color-negative)] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" /> Overdraft
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--color-text-dim)] inline-flex items-center gap-1.5">
                    <Clock className="w-3 h-3" />
                    <span>Updated {formatDate(account.lastUpdated || account.updatedAt)}</span>
                  </p>
                </div>

                <div className="sm:pl-6 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                      {avgStatus.periodLabel}
                    </span>
                    <span
                      className={cn(
                        'text-[11px] font-semibold inline-flex items-center gap-1',
                        avgStatus.status === 'maintained'
                          ? 'text-[var(--color-positive)]'
                          : avgStatus.status === 'deficit'
                          ? 'text-[var(--color-warning)]'
                          : 'text-[var(--color-text-muted)]'
                      )}
                    >
                      {avgStatus.status === 'maintained' && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {avgStatus.status === 'deficit' && <AlertTriangle className="w-3.5 h-3.5" />}
                      {avgStatus.requiredAmount === 0 && avgStatus.monitoringEnabled && (
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                      )}
                      <span>
                        {avgStatus.status === 'maintained'
                          ? 'Maintained'
                          : avgStatus.status === 'deficit'
                          ? 'Below Req.'
                          : avgStatus.requiredAmount === 0 && avgStatus.monitoringEnabled
                          ? 'Zero Balance'
                          : 'Unmonitored'}
                      </span>
                    </span>
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-serif font-semibold text-[var(--color-text-primary)] af-display-num">
                      {formatRupee(avgStatus.actualAmount)}
                    </span>
                    {avgStatus.monitoringEnabled && avgStatus.requiredAmount > 0 && (
                      <span className="text-xs text-[var(--color-text-muted)] tabular-nums">
                        / {formatRupee(avgStatus.requiredAmount)}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--color-text-dim)]">
                    <span>Source: {avgStatus.source === 'manual' ? 'Manual Entry' : 'Calculated'}</span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('log_average')}
                      className="text-[var(--color-accent-primary)] font-semibold inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                    >
                      Update <ChevronRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Deficit Alert */}
              {avgStatus.hasAlert && (
                <div
                  id="alert-below-requirement"
                  className="p-4 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] space-y-2"
                >
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-4 h-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-semibold text-[var(--color-warning)]">
                        Average balance below configured requirement
                      </h4>
                      <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed tabular-nums">
                        Recorded average of{' '}
                        <strong className="text-[var(--color-text-primary)]">
                          {formatRupee(avgStatus.actualAmount)}
                        </strong>{' '}
                        is{' '}
                        <strong className="text-[var(--color-warning)]">
                          {formatRupee(avgStatus.deficit)}
                        </strong>{' '}
                        below your {avgStatus.period.toUpperCase()} target of{' '}
                        <strong className="text-[var(--color-text-primary)]">
                          {formatRupee(avgStatus.requiredAmount)}
                        </strong>
                        .
                      </p>
                      <p className="text-[11px] text-[var(--color-text-muted)] flex items-start gap-1.5 pt-1">
                        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          Informational reminder based on your configured rules. Actual bank charges depend on daily closing balances and branch terms.
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Account Specifications */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                    Instrument Specifications
                  </h4>
                  <button
                    id="btn-specs-edit-bank-details"
                    type="button"
                    onClick={() => onEditAccount(account)}
                    className="text-xs font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Details</span>
                  </button>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 text-xs py-3 border-y border-[var(--color-divider)]">
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">Institution</dt>
                    <dd className="font-semibold text-[var(--color-text-primary)] mt-0.5">
                      {account.institutionName || account.bankName || 'Direct Account'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">Type</dt>
                    <dd className="font-semibold text-[var(--color-text-primary)] capitalize mt-0.5">
                      {account.accountType}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">Masked Number</dt>
                    <dd className="font-mono font-semibold text-[var(--color-text-primary)] mt-0.5 tabular-nums">
                      {account.accountNumberMasked || '•••• ••••'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">IFSC</dt>
                    <dd className="font-mono font-semibold text-[var(--color-text-primary)] mt-0.5">
                      {account.ifscCode || 'Not provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">Debit Card</dt>
                    <dd className="font-semibold text-[var(--color-text-primary)] mt-0.5">
                      {account.hasDebitCard ? 'Active' : 'None'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--color-text-muted)]">Status</dt>
                    <dd
                      className={cn(
                        'font-semibold capitalize mt-0.5',
                        isArchived ? 'text-[var(--color-warning)]' : 'text-[var(--color-positive)]'
                      )}
                    >
                      {account.status || 'Active'}
                    </dd>
                  </div>
                </dl>

                {account.notes && (
                  <p className="text-xs text-[var(--color-text-secondary)] italic">
                    "{account.notes}"
                  </p>
                )}
              </div>

              {/* Linked Fixed Deposits (if any) */}
              {linkedFDs.length > 0 && (
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-positive)]">
                    Linked Fixed Deposits ({linkedFDs.length})
                  </h4>
                  <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
                    {linkedFDs.map((fd) => (
                      <div key={fd.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--color-text-primary)] truncate block">
                            {fd.displayName || fd.name}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
                            {Number(fd.interestRate || 0).toFixed(2)}% p.a.
                            {fd.maturityDate ? ` · Matures ${formatDate(fd.maturityDate)}` : ''}
                          </span>
                        </div>
                        <MoneyDisplay
                          amount={fd.estimatedCurrentValue ?? fd.principal ?? fd.balance}
                          size="sm"
                          className="text-[var(--color-positive)] af-tabular-num shrink-0"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'log_average' && (
            <form onSubmit={handleLogAverageBalance} className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-[var(--color-text-primary)] font-serif">
                  Log Periodic Average Balance
                </h3>
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  Record an official statement MAB/QAB or compute a time-weighted estimate from history
                </p>
              </div>

              {logSuccessMessage && (
                <div className="p-3 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-positive)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{logSuccessMessage}</span>
                </div>
              )}

              {logErrorMessage && (
                <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-xs text-[var(--color-negative)] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{logErrorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    Evaluation Period
                  </label>
                  <select
                    value={logPeriod}
                    onChange={(e) => setLogPeriod(e.target.value as AverageBalancePeriod)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="monthly">Monthly Average (MAB)</option>
                    <option value="quarterly">Quarterly Average (QAB)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    Period Label
                  </label>
                  <input
                    type="text"
                    value={logPeriodLabel}
                    onChange={(e) => setLogPeriodLabel(e.target.value)}
                    placeholder="e.g. December 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    Tracked Average Balance (₹)
                  </label>
                  <button
                    type="button"
                    onClick={handleRunAutoCalculation}
                    className="text-xs font-semibold text-[var(--color-accent-primary)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" /> Auto-calculate from history
                  </button>
                </div>
                <input
                  id="input-log-average-amount"
                  type="number"
                  step="100"
                  value={logAmount}
                  onChange={(e) => {
                    setLogAmount(e.target.value);
                    setLogSource('manual');
                  }}
                  placeholder="e.g. 15000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono font-semibold text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>

              {calculationPreview && (
                <div className="p-3.5 rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-xs space-y-1">
                  <div className="flex items-center justify-between font-semibold text-[var(--color-accent-primary)]">
                    <span>Estimated Time-Weighted Average</span>
                    <span className="font-mono text-[var(--color-text-primary)] tabular-nums">
                      {formatRupee(calculationPreview.averageBalance)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-secondary)]">
                    {calculationPreview.sampleCount > 0
                      ? `Computed across ${calculationPreview.sampleCount} balance events (${calculationPreview.startDate} to ${calculationPreview.endDate}).`
                      : `Computed from current steady balance across ${calculationPreview.periodDays} days.`}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    Source
                  </label>
                  <select
                    value={logSource}
                    onChange={(e) => setLogSource(e.target.value as AverageBalanceSource)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                  >
                    <option value="manual">Manual Entry (Statement)</option>
                    <option value="calculated">Calculated from History</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                    As-Of Date
                  </label>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                  Statement Reference (Optional)
                </label>
                <input
                  type="text"
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="e.g. Monthly bank statement summary"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  id="btn-submit-log-average"
                  type="submit"
                  disabled={isLogging}
                  className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isLogging ? 'Saving...' : 'Save Average Record'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                  Logged Average Balance History
                </h3>
                <span className="text-xs text-[var(--color-text-dim)] tabular-nums">
                  {records.length} {records.length === 1 ? 'record' : 'records'}
                </span>
              </div>

              {records.length === 0 ? (
                <div className="py-10 px-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] text-center space-y-2.5">
                  <Scale className="w-6 h-6 text-[var(--color-text-dim)] mx-auto" />
                  <p className="text-sm font-semibold text-[var(--color-text-primary)]">
                    No average balance records yet
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Log a monthly or quarterly statement figure to track compliance over time.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('log_average')}
                    className="af-btn-secondary inline-flex items-center gap-1.5 px-4 min-h-[38px] rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Log First Record
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)]">
                  {records.map((rec) => {
                    const reqAmt = rec.requiredAmount ?? avgStatus.requiredAmount;
                    const isMaint =
                      rec.isMaintained !== undefined ? rec.isMaintained : rec.amount >= reqAmt;

                    return (
                      <div key={rec.id} className="py-3.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                              {rec.periodLabel ||
                                (rec.period === 'monthly' ? 'Monthly Average' : 'Quarterly Average')}
                            </span>
                            <span
                              className={cn(
                                'text-[11px] font-semibold inline-flex items-center gap-1',
                                isMaint ? 'text-[var(--color-positive)]' : 'text-[var(--color-warning)]'
                              )}
                            >
                              {isMaint ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <AlertTriangle className="w-3 h-3" />
                              )}
                              {isMaint ? 'Maintained' : 'Deficit'}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 tabular-nums">
                            {formatDate(rec.date)} ·{' '}
                            {rec.source === 'manual' ? 'Manual' : 'Calculated'}
                          </p>
                          {rec.notes && (
                            <p className="text-xs text-[var(--color-text-secondary)] italic mt-1">
                              "{rec.notes}"
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <span className="text-sm font-mono font-semibold text-[var(--color-text-primary)] tabular-nums block">
                            {formatRupee(rec.amount)}
                          </span>
                          {reqAmt > 0 && (
                            <span className="text-[10px] text-[var(--color-text-dim)] tabular-nums block">
                              Req. {formatRupee(reqAmt)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                Configure Average Balance Rule
              </h3>

              {settingsSuccessMessage && (
                <div className="p-3 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-xs text-[var(--color-positive)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{settingsSuccessMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-between p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-divider)] gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-[var(--color-text-primary)]">
                    Enable Monitoring
                  </h4>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    Surface deficit reminders when recorded average falls below target
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={settingsMonitoringEnabled}
                    onChange={(e) => setSettingsMonitoringEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[var(--color-border-strong)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--color-accent-primary)]" />
                </label>
              </div>

              {settingsMonitoringEnabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                      Period
                    </label>
                    <select
                      value={settingsPeriod}
                      onChange={(e) => setSettingsPeriod(e.target.value as AverageBalancePeriod)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                    >
                      <option value="monthly">Monthly Average (MAB)</option>
                      <option value="quarterly">Quarterly Average (QAB)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-text-secondary)]">
                      Required Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      value={settingsRequiredAmount}
                      onChange={(e) => setSettingsRequiredAmount(e.target.value)}
                      placeholder="0 for zero-balance"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono text-xs sm:text-sm focus:outline-none focus:border-[var(--color-accent-primary)]"
                    />
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSavingSettings}
                  className="af-btn-primary px-5 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isSavingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-between gap-2 shrink-0 bg-[var(--color-bg-modal)]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              id="btn-footer-transfer"
              type="button"
              onClick={() => onTransfer(account)}
              className="af-btn-primary inline-flex items-center gap-1.5 px-3 sm:px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Transfer</span>
            </button>
            <button
              id="btn-footer-update-balance"
              type="button"
              onClick={() => onUpdateBalance(account)}
              className="af-btn-secondary px-3 sm:px-3.5 min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <span className="sm:hidden">Adjust</span>
              <span className="hidden sm:inline">Adjust Balance</span>
            </button>
            <button
              id="btn-footer-edit-account"
              type="button"
              onClick={() => onEditAccount(account)}
              className="px-2.5 sm:px-3 min-h-[40px] rounded-xl text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] cursor-pointer whitespace-nowrap"
            >
              <span className="sm:hidden">Edit</span>
              <span className="hidden sm:inline">Edit Details</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 sm:px-3.5 min-h-[40px] rounded-xl text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer shrink-0 whitespace-nowrap"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
