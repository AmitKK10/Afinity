import React, { useState } from 'react';
import {
  X,
  Wallet,
  ShieldCheck,
  EyeOff,
  Tag,
  Check,
  User,
  AlertCircle,
} from 'lucide-react';
import {
  DigitalWallet,
  WalletType,
  WalletProvider,
  WalletOwner,
  WALLET_PROVIDER_PRESETS,
} from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import { FinancialAmountInput } from '../ui/FinancialAmountInput';
import { SelectField } from '../ui/SelectionSheet';

interface AddWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd?: (
    data: Omit<DigitalWallet, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ) => Promise<DigitalWallet>;
  onCreateWallet?: (
    data: Omit<DigitalWallet, 'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'>
  ) => Promise<DigitalWallet>;
}

export const AddWalletModal: React.FC<AddWalletModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  onCreateWallet,
}) => {
  const { addWallet } = useFinancialData();
  const [selectedPresetId, setSelectedPresetId] = useState<string>('amazon_pay');
  const [provider, setProvider] = useState<WalletProvider>('amazon_pay');
  const [providerName, setProviderName] = useState<string>('Amazon Pay');
  const [name, setName] = useState('Amazon Pay');
  const [walletType, setWalletType] = useState<WalletType>('DIGITAL_WALLET');
  const [owner, setOwner] = useState<WalletOwner>('SELF');
  const [balance, setBalance] = useState<string>('0');
  const [includeInNetWorth, setIncludeInNetWorth] = useState<boolean>(true);
  const [allowNegativeBalance, setAllowNegativeBalance] = useState<boolean>(false);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectPreset = (preset: (typeof WALLET_PROVIDER_PRESETS)[0]) => {
    setSelectedPresetId(preset.id);
    setProvider(preset.provider);
    setProviderName(preset.providerName);
    setName(preset.name);
    setWalletType(preset.defaultType);
    setError(null);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name for this wallet');
      return;
    }

    const rawBal = balance.trim();
    const numBalance = rawBal === '' || rawBal === '-' ? 0 : parseFloat(rawBal);
    if (isNaN(numBalance)) {
      setError('Please enter a valid numeric opening balance (e.g. 0, 500)');
      return;
    }

    const effectiveAllowNegative = allowNegativeBalance || numBalance < 0;

    try {
      setIsSubmitting(true);
      setError(null);

      const preset = WALLET_PROVIDER_PRESETS.find((p) => p.id === selectedPresetId);

      const newWalletData: Omit<
        DigitalWallet,
        'id' | 'createdAt' | 'updatedAt' | 'lastUpdated'
      > = {
        name: name.trim(),
        displayName: name.trim(),
        institutionName: providerName.trim() || name.trim(),
        category: 'wallet',
        provider,
        providerName: providerName.trim() || name.trim(),
        walletType,
        owner,
        balance: numBalance,
        currency: 'INR',
        status: 'active',
        includeInNetWorth,
        allowNegativeBalance: effectiveAllowNegative,
        notes: notes.trim() || undefined,
        colorTheme: preset?.colorTheme || 'from-indigo-600 to-neutral-950',
        accentColor: preset?.accentColor || '#6366f1',
      };

      const handler = onCreateWallet || onAdd || addWallet;
      await handler(newWalletData);
      onClose();
    } catch (err: any) {
      console.error('Failed to create wallet:', err);
      setError(err?.message || 'Failed to create wallet');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-ui-v2=""
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[var(--color-bg-overlay)] backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        id="add-wallet-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] border border-[var(--color-info-border)] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Add Digital Wallet
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Prepaid wallets, UPI stores & reward balances
              </p>
            </div>
          </div>
          <button
            id="close-add-wallet-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-5 overflow-y-auto flex-1 space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Provider Presets */}
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-2">
                Provider Preset
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {WALLET_PROVIDER_PRESETS.map((preset) => {
                  const isSelected = selectedPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      id={`preset-${preset.id}`}
                      onClick={() => handleSelectPreset(preset)}
                      className={`min-h-[40px] flex items-center gap-2 px-3 py-2 rounded-xl text-left border transition-all text-xs font-medium cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)] font-semibold'
                          : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)] text-[var(--color-text-secondary)]'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: preset.accentColor }}
                      />
                      <span className="truncate">{preset.name}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)] ml-auto shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Name & Provider */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
                  Wallet Name *
                </label>
                <input
                  id="input-wallet-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Amazon Pay, Paytm"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
                  Provider Name
                </label>
                <input
                  id="input-provider-name"
                  type="text"
                  value={providerName}
                  onChange={(e) => {
                    setProviderName(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Amazon, SBI"
                  className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
                />
              </div>
            </div>

            {/* Wallet Type & Owner */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <SelectField
                label="Wallet Type"
                value={walletType}
                onChange={(val) => setWalletType(val as WalletType)}
                options={[
                  { value: 'DIGITAL_WALLET', label: 'Digital Wallet', sublabel: 'Prepaid wallet (Amazon Pay, Paytm)', badge: 'Wallet', badgeColor: 'blue' },
                  { value: 'CASHBACK', label: 'Cashback / Reward', sublabel: 'Reward points or store credit', badge: 'Rewards', badgeColor: 'amber' },
                  { value: 'STORED_VALUE', label: 'Stored Value', sublabel: 'Transit / Food / Metro cards', badge: 'Prepaid', badgeColor: 'purple' },
                  { value: 'CUSTOM', label: 'Custom Wallet', sublabel: 'Other digital funds', badge: 'Custom', badgeColor: 'emerald' },
                ]}
              />

              <SelectField
                label="Owner"
                value={owner}
                onChange={(val) => setOwner(val as WalletOwner)}
                options={[
                  { value: 'SELF', label: 'Self', sublabel: 'Primary account holder', icon: <User className="w-4 h-4 text-[var(--color-info)]" /> },
                  { value: 'PARENT', label: 'Parent / Family', sublabel: 'Family shared wallet', icon: <User className="w-4 h-4 text-[var(--color-accent-primary-hover)]" /> },
                  { value: 'OTHER', label: 'Other', sublabel: 'Secondary / business wallet', icon: <User className="w-4 h-4 text-[var(--color-text-muted)]" /> },
                ]}
              />
            </div>

            {/* Opening Balance */}
            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
                Opening Balance (₹) *
              </label>
              <FinancialAmountInput
                id="input-opening-balance"
                value={balance}
                onChange={(val) => {
                  setBalance(val);
                  if (error) setError(null);
                }}
                allowNegative={true}
                currencySymbol="₹"
                placeholder="0.00"
                inputClassName="text-base font-bold"
              />
              <p className="text-[11px] text-[var(--color-text-dim)] mt-1">
                Supports positive, zero, and negative / overdraft balances.
              </p>
            </div>

            {/* Include in Net Worth Toggle */}
            <div className="pt-3 border-t border-[var(--color-divider)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5 text-[var(--color-positive)] shrink-0">
                  {includeInNetWorth ? (
                    <ShieldCheck className="w-4 h-4" />
                  ) : (
                    <EyeOff className="w-4 h-4 text-[var(--color-warning)]" />
                  )}
                </span>
                <div>
                  <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                    Include in Net Worth
                  </span>
                  <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                    {includeInNetWorth
                      ? 'Contributes to total assets and Net Worth.'
                      : 'Excluded from total net worth calculation.'}
                  </p>
                </div>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                <input
                  id="toggle-net-worth"
                  type="checkbox"
                  checked={includeInNetWorth}
                  onChange={(e) => setIncludeInNetWorth(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] rounded-full peer peer-checked:bg-[var(--color-positive)] peer-checked:border-[var(--color-positive)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[18px] after:w-[18px] after:shadow-sm after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            {/* Allow Negative Balance Toggle */}
            <div className="pt-3 border-t border-[var(--color-divider)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                  Allow Negative Balance
                </span>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                  For post-paid, credit-backed, or overdraft balances.
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
                <input
                  id="toggle-allow-negative"
                  type="checkbox"
                  checked={allowNegativeBalance}
                  onChange={(e) => setAllowNegativeBalance(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] rounded-full peer peer-checked:bg-[var(--color-warning)] peer-checked:border-[var(--color-warning)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[18px] after:w-[18px] after:shadow-sm after:transition-all peer-checked:after:translate-x-5" />
              </label>
            </div>

            {/* Notes */}
            <div>
              <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5 flex items-center gap-1">
                <Tag className="w-3 h-3" /> Notes (Optional)
              </label>
              <input
                id="input-wallet-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Utility bill payments, cashback savings"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0 bg-[var(--color-bg-modal)]">
            <button
              type="button"
              id="cancel-add-wallet-btn"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="submit-add-wallet-btn"
              disabled={isSubmitting}
              className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm transition-all cursor-pointer"
            >
              {isSubmitting ? 'Creating...' : 'Create Wallet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
