import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  Building2,
  CheckCircle2,
  MinusCircle,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { useFinancialData } from '../../context/FinancialDataContext';
import { KhatabookEntry, KhatabookPaymentSourceType } from '../../types';
import { formatRupee } from '../../utils/formatters';
import { createAsyncSubmitGuard } from '../../utils/appSafety';
import { getLocalTodayDate, roundPaise } from '../../utils/transactionStudio';
import {
  computeSettlementPreview,
  getEntryRelationshipKind,
  getPersonMonogram,
  validateSettlementAmount,
} from '../../utils/khatabookStudio';
import {
  StudioAmountHero,
  StudioDateTimeRow,
  StudioDiscardBanner,
  StudioSuccessReceipt,
  StudioSuccessState,
  useStudioUnsavedGuard,
} from '../cashflow/studio';
import {
  normalizeKhatabookType,
  getKhatabookOriginalAmount,
  getKhatabookPaidAmount,
  getKhatabookRemainingAmount,
} from '../../services/calculations';
import { cn } from '../../utils/cn';

interface KhatabookSettlementModalProps {
  isOpen: boolean;
  entry: KhatabookEntry | null;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export const KhatabookSettlementModal: React.FC<KhatabookSettlementModalProps> = ({
  isOpen,
  entry,
  onClose,
  onSuccess,
}) => {
  const { settleKhatabook, bankAccounts, cashHoldings, wallets } = useFinancialData();

  const [settlementAmount, setSettlementAmount] = useState<string>('');
  const [sourceType, setSourceType] = useState<KhatabookPaymentSourceType>('bank');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [settlementDate, setSettlementDate] = useState<string>(() => getLocalTodayDate());
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successReceipt, setSuccessReceipt] = useState<StudioSuccessReceipt | null>(null);

  const submitGuardRef = useRef(createAsyncSubmitGuard());
  const prevIsOpenRef = useRef(false);
  const prevEntryIdRef = useRef<string | null>(null);

  const activeBankAccounts = useMemo(
    () => bankAccounts.filter((b) => (b.status || '').toString().toLowerCase() !== 'archived'),
    [bankAccounts]
  );
  const activeCashHoldings = useMemo(
    () => cashHoldings.filter((c) => (c.status || '').toString().toLowerCase() !== 'archived'),
    [cashHoldings]
  );
  const activeWallets = useMemo(
    () => wallets.filter((w) => (w.status || '').toString().toLowerCase() !== 'archived'),
    [wallets]
  );

  // Guard initialization strictly to open-transition or entry change so context refreshes never wipe receipt
  useEffect(() => {
    const justOpened = isOpen && !prevIsOpenRef.current;
    const entryChanged = isOpen && entry?.id && entry.id !== prevEntryIdRef.current;
    prevIsOpenRef.current = isOpen;
    prevEntryIdRef.current = isOpen ? entry?.id ?? null : null;

    if (!isOpen) {
      setSuccessReceipt(null);
      setErrorMessage(null);
      return;
    }

    if ((justOpened || entryChanged) && entry) {
      const remaining = getKhatabookRemainingAmount(entry);
      setSettlementAmount(remaining > 0 ? String(roundPaise(remaining)) : '');
      setSettlementDate(getLocalTodayDate());
      setReferenceNumber('');
      setNotes('');
      setErrorMessage(null);
      setSuccessReceipt(null);

      if (activeBankAccounts.length > 0) {
        setSourceType('bank');
        setSelectedAccountId(activeBankAccounts[0].id);
      } else if (activeCashHoldings.length > 0) {
        setSourceType('cash');
        setSelectedAccountId(activeCashHoldings[0].id);
      } else if (activeWallets.length > 0) {
        setSourceType('wallet');
        setSelectedAccountId(activeWallets[0].id);
      } else {
        setSourceType('none');
        setSelectedAccountId('');
      }
    }
  }, [isOpen, entry, activeBankAccounts, activeCashHoldings, activeWallets]);

  const isDirty = Boolean(
    isOpen &&
      !successReceipt &&
      (referenceNumber.trim() !== '' || notes.trim() !== '')
  );

  const { showDiscardConfirm, requestClose, confirmDiscard, cancelDiscard } =
    useStudioUnsavedGuard({
      formId: 'khatabook-settlement-modal',
      isOpen,
      isDirty,
      isBusy: isSubmitting,
      onConfirmClose: onClose,
    });

  const handleSourceTypeChange = (newType: KhatabookPaymentSourceType) => {
    setSourceType(newType);
    if (newType === 'bank' && activeBankAccounts.length > 0) {
      setSelectedAccountId(activeBankAccounts[0].id);
    } else if (newType === 'cash' && activeCashHoldings.length > 0) {
      setSelectedAccountId(activeCashHoldings[0].id);
    } else if (newType === 'wallet' && activeWallets.length > 0) {
      setSelectedAccountId(activeWallets[0].id);
    } else {
      setSelectedAccountId('');
    }
  };

  if (!entry) return null;

  const type = normalizeKhatabookType(entry.entryType || entry.type);
  const isReceivable = type === 'RECEIVABLE';
  const original = getKhatabookOriginalAmount(entry);
  const paid = getKhatabookPaidAmount(entry);
  const remaining = getKhatabookRemainingAmount(entry);
  const relationshipKind = getEntryRelationshipKind(entry);
  const settledPercent = original > 0 ? Math.min(100, Math.round((paid / original) * 100)) : 0;

  const parsedSettlementAmount = roundPaise(parseFloat(settlementAmount) || 0);
  const validation = validateSettlementAmount(parsedSettlementAmount, remaining);

  let selectedAccountBalance = 0;
  let selectedAccountName = '';

  if (sourceType === 'bank') {
    const b = activeBankAccounts.find((acc) => acc.id === selectedAccountId);
    if (b) {
      selectedAccountBalance = b.balance;
      selectedAccountName = b.displayName || b.name || b.bankName || 'Bank Account';
    }
  } else if (sourceType === 'cash') {
    const c = activeCashHoldings.find((acc) => acc.id === selectedAccountId);
    if (c) {
      selectedAccountBalance = c.balance;
      selectedAccountName = c.displayName || c.name || c.location || 'Cash Holding';
    }
  } else if (sourceType === 'wallet') {
    const w = activeWallets.find((acc) => acc.id === selectedAccountId);
    if (w) {
      selectedAccountBalance = w.balance;
      selectedAccountName = w.displayName || w.name || 'Digital Wallet';
    }
  }

  const hasAccount = sourceType !== 'none' && Boolean(selectedAccountId);
  const preview = computeSettlementPreview({
    original,
    paid,
    remaining,
    settlementAmount: parsedSettlementAmount,
    accountBalance: selectedAccountBalance,
    isReceivable,
    hasAccount,
  });

  const isFormInvalid =
    isSubmitting ||
    !validation.valid ||
    preview.isInsufficientFunds ||
    (sourceType !== 'none' && !selectedAccountId);

  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!validation.valid) {
      setErrorMessage(validation.reason || 'Please enter a valid settlement amount.');
      return;
    }

    if (sourceType !== 'none' && !selectedAccountId) {
      setErrorMessage('Please select a valid payment account.');
      return;
    }

    if (preview.isInsufficientFunds) {
      setErrorMessage(
        `Insufficient balance in ${selectedAccountName} (Available: ${formatRupee(
          selectedAccountBalance
        )}). Select another account or settle a smaller amount.`
      );
      return;
    }

    const result = await submitGuardRef.current.run(async () => {
      setIsSubmitting(true);
      try {
        const effectiveDate = settlementDate || getLocalTodayDate();
        await settleKhatabook({
          entryId: entry.id,
          amount: parsedSettlementAmount,
          settlementDate: effectiveDate,
          sourceOrDestinationType: sourceType,
          sourceOrDestinationAccountId: selectedAccountId || undefined,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        });

        const actionText = isReceivable ? 'received from' : 'paid to';
        onSuccess?.(
          `Settled ${formatRupee(parsedSettlementAmount)} ${actionText} ${entry.personName}`
        );

        setSuccessReceipt({
          title: preview.isFullSettlement
            ? `${entry.personName} · Fully Settled`
            : `${entry.personName} · Partial Settlement`,
          typeLabel: isReceivable ? 'Money Received' : 'Money Paid',
          amount: parsedSettlementAmount,
          tone: isReceivable ? 'positive' : 'neutral',
          accountLabel:
            sourceType === 'none'
              ? 'External / Direct Settlement'
              : selectedAccountName || sourceType.toUpperCase(),
          modeLabel: '₹0 Net Worth Change (Neutral Transfer)',
          date: effectiveDate,
          referenceNote: referenceNumber.trim() || notes.trim() || undefined,
        });
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to record settlement');
      } finally {
        setIsSubmitting(false);
      }
    });

    if (result === null && !errorMessage) return;
  };

  const sourceTabs: Array<{
    id: string;
    value: KhatabookPaymentSourceType;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'settle-source-bank', value: 'bank', label: 'Bank', icon: <Building2 className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'settle-source-cash', value: 'cash', label: 'Cash', icon: <Banknote className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'settle-source-wallet', value: 'wallet', label: 'Wallet', icon: <Wallet className="w-3.5 h-3.5" aria-hidden="true" /> },
    { id: 'settle-source-none', value: 'none', label: 'External', icon: <MinusCircle className="w-3.5 h-3.5" aria-hidden="true" /> },
  ];

  const halfAmount = roundPaise(remaining / 2);

  return (
    <Modal
      isOpen={isOpen}
      onClose={requestClose}
      id="khatabook-settlement-modal"
      title={isReceivable ? 'Record Money Received' : 'Record Money Paid'}
      subtitle={`Atomic settlement with ${entry.personName}`}
      size="md"
    >
      {successReceipt ? (
        <StudioSuccessState
          receipt={successReceipt}
          onDone={onClose}
        />
      ) : (
        <form onSubmit={handleSettleSubmit} className="space-y-4 text-xs" data-ui-v2="true">
          <StudioDiscardBanner
            visible={showDiscardConfirm}
            onKeepEditing={cancelDiscard}
            onDiscard={confirmDiscard}
          />

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl border text-xs font-medium flex items-start gap-2"
              style={{
                backgroundColor: 'var(--color-negative-soft)',
                borderColor: 'var(--color-negative-border)',
                color: 'var(--color-negative)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Smart Split Linkage Note */}
          {(entry.isSmartSplit || entry.cashflowTransactionId) && (
            <div
              className="p-3 rounded-xl border flex items-start gap-2.5 text-[11.5px]"
              style={{
                backgroundColor: 'var(--color-warning-soft)',
                borderColor: 'var(--color-warning-border)',
              }}
            >
              <Users className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-warning)' }} aria-hidden="true" />
              <div className="space-y-0.5">
                <span className="font-semibold text-[var(--color-text-primary)] block">
                  Smart Split Linked Receivable
                </span>
                <p className="text-[var(--color-text-secondary)]">
                  Settling credits your chosen account and clears {entry.personName}&apos;s share. The original Cashflow expense stays intact.
                </p>
              </div>
            </div>
          )}

          {/* Editorial Relationship Context Summary */}
          <div className="p-4 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-full border flex items-center justify-center text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: isReceivable
                      ? 'var(--color-positive-soft)'
                      : 'var(--color-negative-soft)',
                    borderColor: isReceivable
                      ? 'var(--color-positive-border)'
                      : 'var(--color-negative-border)',
                    color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)',
                  }}
                  aria-hidden="true"
                >
                  {getPersonMonogram(entry.personName)}
                </div>
                <div className="min-w-0">
                  <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)] truncate">
                    {entry.personName}
                  </div>
                  <div className="text-[11px] text-[var(--color-text-muted)] inline-flex items-center gap-1">
                    {isReceivable ? (
                      <ArrowDownLeft className="w-3 h-3" style={{ color: 'var(--color-positive)' }} aria-hidden="true" />
                    ) : (
                      <ArrowUpRight className="w-3 h-3" style={{ color: 'var(--color-negative)' }} aria-hidden="true" />
                    )}
                    <span>{relationshipKind}</span>
                  </div>
                </div>
              </div>

              <span
                className="text-[11px] font-semibold shrink-0"
                style={{ color: isReceivable ? 'var(--color-positive)' : 'var(--color-negative)' }}
              >
                {isReceivable ? 'Receivable' : 'Payable'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[var(--color-divider)] af-tabular-num">
              <div>
                <span className="text-[10.5px] text-[var(--color-text-dim)] block">Original</span>
                <span className="font-semibold text-[var(--color-text-primary)]">{formatRupee(original)}</span>
              </div>
              <div>
                <span className="text-[10.5px] text-[var(--color-text-dim)] block">Settled</span>
                <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
                  {formatRupee(paid)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10.5px] text-[var(--color-text-dim)] block">Remaining</span>
                <span
                  className="font-semibold"
                  style={{ color: isReceivable ? 'var(--color-accent-primary)' : 'var(--color-negative)' }}
                >
                  {formatRupee(remaining)}
                </span>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-[var(--color-bg-card)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${settledPercent}%`,
                  backgroundColor: 'var(--color-positive)',
                }}
              />
            </div>
          </div>

          {/* Settlement Amount Hero */}
          <div className="space-y-2">
            <StudioAmountHero
              id="khatabook-settle-amount-input"
              label="Settlement Amount"
              value={settlementAmount}
              onChange={setSettlementAmount}
              tone={isReceivable ? 'income' : 'expense'}
              error={settlementAmount !== '' && !validation.valid ? validation.reason : null}
              enableCalculator={false}
              rightSlot={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    id="settle-quick-full-btn"
                    onClick={() => setSettlementAmount(String(roundPaise(remaining)))}
                    className="min-h-[30px] px-2.5 rounded-lg bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Full
                  </button>
                  {remaining > 50 && (
                    <button
                      type="button"
                      id="settle-quick-half-btn"
                      onClick={() => setSettlementAmount(String(halfAmount))}
                      className="min-h-[30px] px-2.5 rounded-lg bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      50%
                    </button>
                  )}
                </div>
              }
            />
          </div>

          {/* Source / Destination Account Type */}
          <div className="space-y-2.5">
            <label className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
              {isReceivable ? 'Receive Into *' : 'Pay Money From *'}
            </label>

            <div className="grid grid-cols-4 gap-1 p-1 bg-[var(--color-bg-subtle)] rounded-xl border border-[var(--color-border-subtle)]">
              {sourceTabs.map((tab) => {
                const active = sourceType === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    id={tab.id}
                    onClick={() => handleSourceTypeChange(tab.value)}
                    className={cn(
                      'min-h-[40px] px-1.5 rounded-lg font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {sourceType === 'bank' && (
              <SelectField
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                options={activeBankAccounts.map((b) => ({
                  value: b.id,
                  label: b.displayName || b.name || b.bankName,
                  sublabel: b.institutionName || b.bankName || 'Bank Account',
                  badge: formatRupee(b.balance),
                  badgeColor: 'blue' as const,
                  icon: (
                    <BankBrandBadge
                      bankName={b.institutionName || b.bankName || b.name}
                      size="sm"
                      showIconOnly={true}
                    />
                  ),
                }))}
                triggerClassName="min-h-[48px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border-[var(--color-border-default)] text-xs"
              />
            )}

            {sourceType === 'cash' && (
              <SelectField
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                options={activeCashHoldings.map((c) => ({
                  value: c.id,
                  label: c.displayName || c.name || c.location || 'Cash Holding',
                  sublabel: c.location || 'Physical Cash',
                  badge: formatRupee(c.balance),
                  badgeColor: 'emerald' as const,
                  icon: <Banknote className="w-4 h-4" style={{ color: 'var(--color-positive)' }} aria-hidden="true" />,
                }))}
                triggerClassName="min-h-[48px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border-[var(--color-border-default)] text-xs"
              />
            )}

            {sourceType === 'wallet' && (
              <SelectField
                value={selectedAccountId}
                onChange={setSelectedAccountId}
                options={activeWallets.map((w) => ({
                  value: w.id,
                  label: w.displayName || w.name,
                  sublabel: w.providerName || w.provider || 'Digital Wallet',
                  badge: formatRupee(w.balance),
                  badgeColor: 'purple' as const,
                  icon: <Wallet className="w-4 h-4 text-[var(--color-accent-primary)]" aria-hidden="true" />,
                }))}
                triggerClassName="min-h-[48px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border-[var(--color-border-default)] text-xs"
              />
            )}

            {sourceType === 'none' && (
              <p className="text-[11px] text-[var(--color-text-secondary)] bg-[var(--color-bg-subtle)] p-3 rounded-xl border border-[var(--color-border-subtle)] leading-relaxed">
                <strong className="text-[var(--color-text-primary)]">External / Direct Settlement:</strong>{' '}
                Clears the Khatabook balance without modifying any tracked Bank, Cash, or Wallet balance.
              </p>
            )}
          </div>

          {/* Live Atomic Settlement Impact Preview */}
          {parsedSettlementAmount > 0 && validation.valid && (
            <div
              id="khatabook-settlement-preview"
              className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-accent-primary)]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Live Atomic Impact Preview</span>
                </span>
                <span
                  className="text-[11px] font-semibold af-tabular-num"
                  style={{ color: 'var(--color-positive)' }}
                >
                  ₹0 Net Worth Change
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] af-tabular-num">
                <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                  <span className="text-[var(--color-text-dim)] block">Remaining in Khatabook</span>
                  <div className="flex items-center gap-1.5 font-semibold mt-0.5">
                    <span className="text-[var(--color-text-muted)]">{formatRupee(remaining)}</span>
                    <ArrowRight className="w-3 h-3 text-[var(--color-accent-primary)]" aria-hidden="true" />
                    <span
                      style={{
                        color: preview.isFullSettlement
                          ? 'var(--color-positive)'
                          : 'var(--color-text-primary)',
                      }}
                    >
                      {formatRupee(preview.remainingAfter)}
                    </span>
                  </div>
                </div>

                {hasAccount && preview.accountAfter !== null ? (
                  <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                    <span className="text-[var(--color-text-dim)] block truncate">
                      {selectedAccountName}
                    </span>
                    <div className="flex items-center gap-1.5 font-semibold mt-0.5">
                      <span className="text-[var(--color-text-muted)]">
                        {formatRupee(selectedAccountBalance)}
                      </span>
                      <ArrowRight className="w-3 h-3 text-[var(--color-accent-primary)]" aria-hidden="true" />
                      <span
                        style={{
                          color: preview.isInsufficientFunds
                            ? 'var(--color-negative)'
                            : isReceivable
                            ? 'var(--color-positive)'
                            : 'var(--color-text-primary)',
                        }}
                      >
                        {formatRupee(preview.accountAfter)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
                    <span className="text-[var(--color-text-dim)] block">Tracked Accounts</span>
                    <span className="text-[var(--color-text-muted)] italic">No balance change</span>
                  </div>
                )}
              </div>

              <p className="text-[10.5px] text-[var(--color-text-muted)] leading-relaxed">
                {isReceivable
                  ? `${formatRupee(parsedSettlementAmount)} moves from Receivable Asset into ${selectedAccountName || 'external settlement'}. No artificial income is created.`
                  : `${formatRupee(parsedSettlementAmount)} moves from ${selectedAccountName || 'external source'} to settle Payable Liability. No artificial expense is created.`}
              </p>

              <div
                className="flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border"
                style={{
                  backgroundColor: preview.isFullSettlement
                    ? 'var(--color-positive-soft)'
                    : 'var(--color-info-soft)',
                  borderColor: preview.isFullSettlement
                    ? 'var(--color-positive-border)'
                    : 'var(--color-info-border)',
                  color: preview.isFullSettlement ? 'var(--color-positive)' : 'var(--color-info)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {preview.isFullSettlement
                    ? 'Will mark this entry FULLY SETTLED.'
                    : `Partial settlement: ${formatRupee(preview.remainingAfter)} remains outstanding.`}
                </span>
              </div>
            </div>
          )}

          {/* Date & Reference */}
          <StudioDateTimeRow
            id="khatabook-settle-date-input"
            label="Settlement Date"
            value={settlementDate}
            onChange={setSettlementDate}
            rightElement={
              <input
                type="text"
                id="khatabook-settle-ref-input"
                placeholder="UPI UTR / Ref (optional)"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                maxLength={80}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
              />
            }
          />

          {/* Notes */}
          <div className="space-y-1.5">
            <label
              htmlFor="khatabook-settle-notes-input"
              className="af-editorial-eyebrow text-[var(--color-text-muted)] block"
            >
              Settlement Notes (Optional)
            </label>
            <input
              type="text"
              id="khatabook-settle-notes-input"
              placeholder="e.g. Received via UPI after dinner"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={200}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] focus:border-[var(--color-accent-primary)] focus:outline-none text-base sm:text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>

          {/* Submit */}
          <button
            type="submit"
            id="khatabook-confirm-settle-btn"
            disabled={isFormInvalid}
            className="w-full min-h-[48px] px-4 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              backgroundColor: isReceivable
                ? 'var(--color-positive)'
                : 'var(--color-accent-primary)',
              color: isReceivable
                ? 'var(--color-text-inverse)'
                : 'var(--color-accent-contrast)',
            }}
          >
            <span>
              {isSubmitting
                ? 'Recording Settlement...'
                : `Confirm ${formatRupee(parsedSettlementAmount)} Settlement`}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      )}
    </Modal>
  );
};
