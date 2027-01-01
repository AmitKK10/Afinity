/**
 * EditCreditCardModal.tsx — Premium V3 Edit Credit Card Modal
 * Preserves card ID, payment history, and billing cycle configuration with semantic V3 styling.
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  ArrowRight,
  ShieldCheck,
  CreditCard as CreditCardIcon,
  Sparkles,
  AlertCircle,
  Landmark,
  Palette,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { useFinancialData } from '../../context/FinancialDataContext';
import { CreditCardVisual } from '../financial/CreditCardVisual';
import type { CardAppearancePatch } from '../credit/CardDesignGalleryModal';
import { CreditCard } from '../../types';
import { formatRupee } from '../../utils/formatters';
import {
  CARD_VISUAL_PRESETS,
  POPULAR_ISSUERS,
  getPresetsForIssuer,
} from '../../utils/creditCardThemes';

const CardDesignGalleryModal = lazy(() =>
  import('../credit/CardDesignGalleryModal').then((m) => ({ default: m.CardDesignGalleryModal }))
);

interface EditCreditCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: CreditCard | null;
  onSuccess?: (msg: string) => void;
}

export const EditCreditCardModal: React.FC<EditCreditCardModalProps> = ({
  isOpen,
  onClose,
  card,
  onSuccess,
}) => {
  const { updateCreditCard, creditLimitGroups, bankAccounts } = useFinancialData();

  const [selectedIssuer, setSelectedIssuer] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardNickname, setCardNickname] = useState('');
  const [lastFourDigits, setLastFourDigits] = useState('');
  const [cardNetwork, setCardNetwork] = useState<'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners'>('visa');
  const [cardholderName, setCardholderName] = useState('');
  const [expiryDisplay, setExpiryDisplay] = useState('');

  const [creditLimit, setCreditLimit] = useState('');
  const [outstandingBalance, setOutstandingBalance] = useState('');
  const [minAmountDue, setMinAmountDue] = useState('');

  const [paymentBankAccountId, setPaymentBankAccountId] = useState<string>('');
  const [autoPay, setAutoPay] = useState<boolean>(false);

  const [owner, setOwner] = useState<'SELF' | 'PARENT' | 'FAMILY' | 'OTHER'>('SELF');
  const [managedBy, setManagedBy] = useState<'ME' | 'PARENT' | 'OWNER' | 'OTHER'>('ME');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);

  const [statementDay, setStatementDay] = useState('15');
  const [dueDateType, setDueDateType] = useState<'DAYS_AFTER_STATEMENT' | 'FIXED_DAY'>('DAYS_AFTER_STATEMENT');
  const [daysAfterStatement, setDaysAfterStatement] = useState('20');
  const [dueDay, setDueDay] = useState('5');

  const [sharedLimitGroupId, setSharedLimitGroupId] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [skinPatch, setSkinPatch] = useState<CardAppearancePatch>({
    cardSkinId: undefined,
    cardSkinAutoMatch: true,
    cardArtworkMode: 'original_front',
    customArtworkDataUrl: undefined,
    customArtworkFit: 'cover',
    customArtworkBg: '#14171c',
  });
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeBanks = (bankAccounts || []).filter((b) => b.status === 'active');

  useEffect(() => {
    if (card) {
      setSelectedIssuer(card.issuer || card.bankName || 'SBI Card');
      setSelectedPresetId(card.cardVariant || 'custom_card');
      setCardName(card.cardName || card.displayName || card.name || '');
      setCardNickname(card.cardNickname || card.nickname || '');
      setLastFourDigits(card.lastFourDigits || '');
      setCardNetwork((card.cardNetwork as 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners') || 'visa');
      setCardholderName(card.cardholderName || '');
      setExpiryDisplay(card.expiryDisplay || '08/29');
      setCreditLimit(String(card.creditLimit ?? '100000'));
      setOutstandingBalance(String(card.outstanding !== undefined ? card.outstanding : card.outstandingBalance || 0));
      setMinAmountDue(String(card.minAmountDue !== undefined ? card.minAmountDue : card.minimumDue || 0));
      setPaymentBankAccountId(card.paymentBankAccountId || '');
      setAutoPay(card.autoPay === true || card.isAutoPayEnabled === true);
      setOwner((String(card.owner).toUpperCase() as 'SELF' | 'PARENT' | 'FAMILY' | 'OTHER') || 'SELF');
      setManagedBy((String(card.managedBy || 'ME').toUpperCase() as 'ME' | 'PARENT' | 'OWNER' | 'OTHER') || 'ME');
      setIncludeInNetWorth(card.includeInNetWorth !== false);
      setStatementDay(String(card.statementDay || card.billingCycleDate || 15));
      setDueDateType((card.dueDateType as 'DAYS_AFTER_STATEMENT' | 'FIXED_DAY') || 'DAYS_AFTER_STATEMENT');
      setDaysAfterStatement(String(card.daysAfterStatement || 20));
      setDueDay(String(card.dueDay || 5));
      setSharedLimitGroupId(card.creditLimitGroupId || card.sharedLimitGroupId || '');
      setNotes(card.notes || '');
      setSkinPatch({
        cardSkinId: card.cardSkinId,
        cardSkinAutoMatch: card.cardSkinAutoMatch !== false,
        cardArtworkMode: card.cardArtworkMode || 'original_front',
        customArtworkDataUrl: card.customArtworkDataUrl,
        customArtworkFit: card.customArtworkFit || 'cover',
        customArtworkBg: card.customArtworkBg || '#14171c',
      });
      setErrorMessage(null);
    }
  }, [card]);

  const availablePresets = getPresetsForIssuer(selectedIssuer);

  const handlePresetSelect = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = CARD_VISUAL_PRESETS[presetId];
    if (preset) {
      setCardName(preset.cardName);
      setCardNetwork(preset.defaultNetwork as 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners');
    }
  };

  const handleIssuerChange = (issuer: string) => {
    setSelectedIssuer(issuer);
    const presets = getPresetsForIssuer(issuer);
    if (presets.length > 0) handlePresetSelect(presets[0].id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!card || isSubmitting) return;

    setErrorMessage(null);
    const limit = parseFloat(creditLimit);
    const rawOut = outstandingBalance.trim();
    const outstanding = rawOut === '' || rawOut === '-' ? 0 : parseFloat(rawOut);
    const minDue = minAmountDue.trim() ? parseFloat(minAmountDue) : 0;

    if (isNaN(limit) || limit < 0) {
      setErrorMessage('Please enter a valid non-negative credit limit');
      return;
    }

    if (isNaN(outstanding)) {
      setErrorMessage('Please enter a valid numeric outstanding amount');
      return;
    }

    if (!cardName.trim()) {
      setErrorMessage('Card name is required');
      return;
    }

    setIsSubmitting(true);
    try {
      const selectedGroup = creditLimitGroups.find((g) => g.id === sharedLimitGroupId);
      const linkedBank = activeBanks.find((b) => b.id === paymentBankAccountId);
      const isNegative = outstanding < 0;
      const last4 = lastFourDigits.replace(/\D/g, '').slice(-4) || '0000';

      await updateCreditCard(card.id, {
        name: `${selectedIssuer} ${cardName.trim()}`,
        displayName: cardName.trim(),
        cardNickname: cardNickname.trim() || undefined,
        nickname: cardNickname.trim() || undefined,
        issuer: selectedIssuer,
        bankName: selectedIssuer,
        cardName: cardName.trim(),
        cardVariant: selectedPresetId,
        lastFourDigits: last4,
        maskedCardNumber: `•••• •••• •••• ${last4}`,
        cardNetwork,
        cardholderName: cardholderName.trim() || undefined,
        expiryDisplay: expiryDisplay.trim() || undefined,
        creditLimit: limit,
        outstanding,
        outstandingBalance: outstanding,
        minAmountDue: isNaN(minDue) ? 0 : minDue,
        minimumDue: isNaN(minDue) ? 0 : minDue,
        availableLimit: isNegative ? limit + Math.abs(outstanding) : Math.max(0, limit - outstanding),
        utilizationPercentage: limit > 0 && !isNegative ? Math.round((outstanding / limit) * 1000) / 10 : 0,
        paymentBankAccountId: paymentBankAccountId || undefined,
        paymentBankName: linkedBank?.displayName || linkedBank?.institutionName || undefined,
        autoPay,
        isAutoPayEnabled: autoPay,
        owner,
        managedBy,
        financialResponsibility: managedBy === 'ME' ? 'Self' : 'Parent',
        iPayThisCard: managedBy === 'ME',
        includeInNetWorth,
        statementDay: parseInt(statementDay, 10) || 15,
        billingCycleDate: parseInt(statementDay, 10) || 15,
        dueDateType,
        daysAfterStatement: parseInt(daysAfterStatement, 10) || 20,
        dueDay: parseInt(dueDay, 10) || 5,
        sharedLimitGroupId: sharedLimitGroupId || undefined,
        creditLimitGroupId: sharedLimitGroupId || undefined,
        sharedLimitGroupName: selectedGroup?.name,
        notes: notes.trim() || undefined,
        cardSkinId: skinPatch.cardSkinId,
        cardSkinAutoMatch: skinPatch.cardSkinAutoMatch,
        cardArtworkMode: skinPatch.cardArtworkMode,
        customArtworkDataUrl: skinPatch.customArtworkDataUrl,
        customArtworkFit: skinPatch.customArtworkFit,
        customArtworkBg: skinPatch.customArtworkBg,
      });

      onSuccess?.(`Updated Credit Card: ${selectedIssuer} ${cardName.trim()}`);
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to update card');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!card) return null;

  const previewCard = {
    issuer: selectedIssuer,
    cardName: cardName || 'Credit Card',
    cardNickname: cardNickname || undefined,
    lastFourDigits,
    cardNetwork,
    cardholderName: cardholderName || (owner === 'PARENT' ? "PARENT'S CARD" : 'CARDHOLDER'),
    expiryDisplay,
    cardVariant: selectedPresetId,
    owner,
    cardSkinId: skinPatch.cardSkinId,
    cardSkinAutoMatch: skinPatch.cardSkinAutoMatch,
    cardArtworkMode: skinPatch.cardArtworkMode,
    customArtworkDataUrl: skinPatch.customArtworkDataUrl,
    customArtworkFit: skinPatch.customArtworkFit,
    customArtworkBg: skinPatch.customArtworkBg,
  };

  const selectedBank = activeBanks.find((b) => b.id === paymentBankAccountId);
  const parsedOut = parseFloat(outstandingBalance || '0') || 0;
  const inputClass =
    'w-full p-2.5 rounded-xl bg-[var(--color-bg-input,var(--color-bg-subtle))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Credit Card"
      subtitle="Update card details, limits, billing cycle & local auto-pay link"
      id="edit-credit-card-modal"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Live Card Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-text-muted)] block">
              Card Preview
            </span>
            {cardNickname && (
              <span className="text-[10px] text-[var(--color-accent-primary)] font-semibold truncate">
                {cardNickname}
              </span>
            )}
          </div>
          <div className="max-w-sm mx-auto space-y-2">
            <CreditCardVisual card={previewCard} size="md" showPrivacyNote />
            <div className="flex justify-center">
              <button
                type="button"
                id="edit-card-change-design-btn"
                onClick={() => setIsGalleryOpen(true)}
                className="af-btn-secondary inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[var(--color-accent-primary)]" />
                <span>Change Card Design</span>
              </button>
            </div>
          </div>
        </div>

        {/* Issuer and Preset */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <SelectField
            label="Bank Issuer"
            required
            value={selectedIssuer}
            onChange={(val) => handleIssuerChange(val)}
            showSearch={true}
            searchPlaceholder="Search issuer..."
            options={POPULAR_ISSUERS.map((issuer) => ({
              value: issuer,
              label: issuer,
              icon: <BankBrandBadge bankName={issuer} size="sm" showIconOnly={true} />,
            }))}
          />

          <SelectField
            label="Card Variant Preset"
            required
            value={selectedPresetId}
            onChange={(val) => handlePresetSelect(val)}
            showSearch={true}
            options={[
              ...availablePresets.map((p) => ({
                value: p.id,
                label: p.cardName,
                sublabel: p.category.toUpperCase(),
                badge: (p.defaultNetwork || 'card').toUpperCase(),
                badgeColor: 'cyan' as const,
                icon: <CreditCardIcon className="w-4 h-4 text-[var(--color-accent-primary)]" />,
              })),
              {
                value: 'custom_card',
                label: 'Custom / Other Design',
                sublabel: 'Custom visual style',
                icon: <Sparkles className="w-4 h-4 text-[var(--color-warning)]" />,
              },
            ]}
          />
        </div>

        {/* Name & Nickname */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Card Name / Variant *</label>
            <input
              type="text"
              required
              value={cardName}
              onChange={(e) => setCardName(e.target.value)}
              className={`${inputClass} font-medium`}
            />
          </div>

          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">
              Card Nickname <span className="text-[var(--color-text-dim)] font-normal">(Optional)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Primary Spends, Travel"
              value={cardNickname}
              onChange={(e) => setCardNickname(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        {/* Last 4, Network, Holder, Expiry */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Last 4 Digits *</label>
            <input
              type="text"
              maxLength={4}
              value={lastFourDigits}
              onChange={(e) => setLastFourDigits(e.target.value.replace(/\D/g, ''))}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div>
            <SelectField
              label="Network"
              value={cardNetwork}
              onChange={(val) => setCardNetwork(val as 'visa' | 'mastercard' | 'rupay' | 'amex' | 'diners')}
              options={[
                { value: 'visa', label: 'Visa', badge: 'VISA', badgeColor: 'blue' },
                { value: 'mastercard', label: 'Mastercard', badge: 'MC', badgeColor: 'rose' },
                { value: 'rupay', label: 'RuPay', badge: 'RUPAY', badgeColor: 'emerald' },
                { value: 'amex', label: 'Amex', badge: 'AMEX', badgeColor: 'cyan' },
                { value: 'diners', label: 'Diners Club', badge: 'DINERS', badgeColor: 'purple' },
              ]}
            />
          </div>

          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Cardholder</label>
            <input
              type="text"
              value={cardholderName}
              onChange={(e) => setCardholderName(e.target.value)}
              className={`${inputClass} uppercase`}
            />
          </div>

          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Expiry</label>
            <input
              type="text"
              maxLength={5}
              value={expiryDisplay}
              onChange={(e) => setExpiryDisplay(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        {/* Limits, Outstanding & MAD */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Credit Limit (₹) *</label>
            <input
              type="number"
              required
              min="0"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              className={`${inputClass} font-mono font-bold`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[var(--color-text-secondary)] font-semibold">Outstanding (₹)</label>
              <span className="text-[10px] text-[var(--color-accent-primary)]">Neg. allowed</span>
            </div>
            <FinancialAmountInput
              id="input-edit-card-outstanding"
              value={outstandingBalance}
              onChange={setOutstandingBalance}
              allowNegative={true}
              currencySymbol={null}
              placeholder="0"
              inputClassName="p-2.5 rounded-xl bg-[var(--color-bg-input,var(--color-bg-card))] border border-[var(--color-border-default)] text-[var(--color-text-primary)] font-mono font-bold focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
          </div>

          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Min Due (₹)</label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={minAmountDue}
              onChange={(e) => setMinAmountDue(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        {/* Payment Safety & Auto-Pay */}
        <div className="p-3.5 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
              <span className="font-semibold text-[var(--color-text-primary)] font-heading">Payment Safety &amp; Auto-Pay</span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoPay}
              onClick={() => setAutoPay(!autoPay)}
              className="inline-flex items-center gap-2 cursor-pointer"
            >
              <span className="text-[11px] font-medium text-[var(--color-text-secondary)]">
                {autoPay ? 'Tracked On' : 'Manual'}
              </span>
              <span
                className="w-11 h-6 flex items-center rounded-full p-1 transition-colors"
                style={{
                  backgroundColor: autoPay ? 'var(--color-positive)' : 'var(--color-border-strong)',
                  justifyContent: autoPay ? 'flex-end' : 'flex-start',
                }}
              >
                <span className="w-4 h-4 rounded-full bg-white shadow-sm block" />
              </span>
            </button>
          </div>

          <SelectField
            label="Settlement Bank Account"
            value={paymentBankAccountId}
            onChange={(val) => setPaymentBankAccountId(val)}
            options={[
              { value: '', label: 'None / Manual Settlement', sublabel: 'No automated balance check' },
              ...activeBanks.map((b) => ({
                value: b.id,
                label: b.displayName || b.name,
                sublabel: `${b.institutionName || 'Bank'} · ${b.accountNumberMasked || `•••• ${b.last4 || ''}`} · Bal ${formatRupee(b.balance || 0)}`,
                badge: (b.balance || 0) < 0 ? 'Overdraft' : 'Active',
                badgeColor: ((b.balance || 0) >= 0 ? 'emerald' : 'rose') as 'emerald' | 'rose',
                icon: <BankBrandBadge bankName={b.institutionName || b.bankName || b.name} size="sm" showIconOnly={true} />,
              })),
            ]}
          />

          {selectedBank && (
            <div className="p-2.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <Landmark className="w-3.5 h-3.5 text-[var(--color-accent-primary)] shrink-0" />
                <span className="text-[var(--color-text-secondary)] truncate">
                  {selectedBank.displayName || selectedBank.name}
                </span>
              </div>
              <span
                className="font-semibold tabular-nums font-heading shrink-0"
                style={{ color: (selectedBank.balance || 0) >= parsedOut ? 'var(--color-positive)' : 'var(--color-negative)' }}
              >
                {formatRupee(selectedBank.balance || 0)}
                {(selectedBank.balance || 0) < parsedOut && autoPay && (
                  <span className="ml-1 font-normal">
                    (short {formatRupee(parsedOut - (selectedBank.balance || 0))})
                  </span>
                )}
              </span>
            </div>
          )}

          <p className="text-[10px] text-[var(--color-text-dim)] leading-relaxed">
            {autoPay
              ? 'Local tracking only — Afinity checks this bank balance before due dates for planning. This is not a bank-verified e-mandate and never auto-deducts money.'
              : 'Manual settlement mode. Auto-pay balance shortfall checks are disabled for this card.'}
          </p>
        </div>

        {/* Ownership & Responsibility */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectField
            label="Card Owner"
            required
            value={owner}
            onChange={(val) => setOwner(val as 'SELF' | 'PARENT' | 'FAMILY' | 'OTHER')}
            options={[
              { value: 'SELF', label: 'Self (My Card)', sublabel: 'Personal primary card', badge: 'ME', badgeColor: 'emerald' },
              { value: 'PARENT', label: 'Parent (Father / Mother)', sublabel: 'Family dependent card', badge: 'PARENT', badgeColor: 'blue' },
              { value: 'FAMILY', label: 'Family Member / Spouse', sublabel: 'Add-on / Joint holder', badge: 'FAMILY', badgeColor: 'purple' },
              { value: 'OTHER', label: 'Other / Corporate', sublabel: 'Business or other holder', badge: 'OTHER', badgeColor: 'slate' },
            ]}
          />

          <SelectField
            label="Paid / Managed By"
            required
            value={managedBy}
            onChange={(val) => setManagedBy(val as 'ME' | 'PARENT' | 'OWNER' | 'OTHER')}
            options={[
              { value: 'ME', label: 'I Pay / Manage This Card', sublabel: 'Included in my dues', badge: 'I PAY', badgeColor: 'emerald' },
              { value: 'PARENT', label: 'Parent Pays Directly', sublabel: 'Settled by parent', badge: 'PARENT', badgeColor: 'blue' },
              { value: 'OWNER', label: 'Cardholder Pays Directly', sublabel: 'Settled by owner', badge: 'OWNER', badgeColor: 'slate' },
            ]}
          />
        </div>

        {/* Billing Cycle */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Statement Day (1–31)</label>
            <input
              type="number"
              min="1"
              max="31"
              value={statementDay}
              onChange={(e) => setStatementDay(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>

          <SelectField
            label="Due Date Rule"
            value={dueDateType}
            onChange={(val) => setDueDateType(val as 'DAYS_AFTER_STATEMENT' | 'FIXED_DAY')}
            options={[
              { value: 'DAYS_AFTER_STATEMENT', label: 'Days After Statement', sublabel: 'Grace window' },
              { value: 'FIXED_DAY', label: 'Fixed Day of Month', sublabel: 'Calendar date' },
            ]}
          />

          {dueDateType === 'DAYS_AFTER_STATEMENT' ? (
            <div>
              <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Grace Days</label>
              <input
                type="number"
                min="1"
                max="45"
                value={daysAfterStatement}
                onChange={(e) => setDaysAfterStatement(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          ) : (
            <div>
              <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">Fixed Due Day</label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          )}
        </div>

        {/* Shared Pool */}
        {creditLimitGroups.length > 0 && (
          <SelectField
            label="Shared Limit Pool (Optional)"
            value={sharedLimitGroupId}
            onChange={(val) => setSharedLimitGroupId(val)}
            options={[
              { value: '', label: 'Standalone Card', sublabel: 'Independent credit limit' },
              ...creditLimitGroups.map((g) => ({
                value: g.id,
                label: g.name,
                sublabel: `Shared Limit: ${formatRupee(g.totalLimit || g.sharedLimit || 0)}`,
                badge: 'Shared',
                badgeColor: 'purple' as const,
              })),
            ]}
          />
        )}

        {/* Notes */}
        <div>
          <label className="text-[var(--color-text-secondary)] font-semibold block mb-1">
            Notes / Benefits <span className="text-[var(--color-text-dim)] font-normal">(Optional)</span>
          </label>
          <textarea
            rows={2}
            placeholder="e.g. Cashback categories, linked account notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={`${inputClass} resize-none`}
          />
        </div>

        {/* Net Worth */}
        <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] cursor-pointer select-none">
          <input
            type="checkbox"
            id="includeInNetWorth-edit"
            checked={includeInNetWorth}
            onChange={(e) => setIncludeInNetWorth(e.target.checked)}
            className="rounded border-[var(--color-border-default)] h-4 w-4 accent-[var(--color-accent-primary)]"
          />
          <span className="text-[var(--color-text-secondary)] text-xs">
            Include outstanding liability in Net Worth calculation
          </span>
        </label>

        {/* Sticky Footer */}
        <div className="sticky -bottom-2 bg-[var(--color-bg-card)] pt-3 pb-1 border-t border-[var(--color-border-subtle)] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="af-btn-secondary w-1/3 min-h-[44px] rounded-xl font-semibold text-xs cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="af-btn-primary w-2/3 min-h-[44px] rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer font-heading disabled:opacity-50"
          >
            <span>{isSubmitting ? 'Updating...' : 'Update Credit Card'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>
      {isGalleryOpen && (
        <Suspense fallback={null}>
          <CardDesignGalleryModal
            isOpen={isGalleryOpen}
            onClose={() => setIsGalleryOpen(false)}
            card={previewCard}
            onApply={(patch) => setSkinPatch(patch)}
          />
        </Suspense>
      )}
    </Modal>
  );
};
