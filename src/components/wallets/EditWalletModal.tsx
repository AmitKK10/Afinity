import React, { useState, useEffect } from 'react';
import {
  X,
  Wallet,
  ShieldCheck,
  EyeOff,
  Tag,
  User,
  AlertCircle,
} from 'lucide-react';
import {
  DigitalWallet,
  WalletType,
  WalletProvider,
  WalletOwner,
} from '../../types';
import { SelectField } from '../ui/SelectionSheet';

interface EditWalletModalProps {
  isOpen: boolean;
  wallet: DigitalWallet | null;
  onClose: () => void;
  onUpdate: (id: string, updates: Partial<DigitalWallet>) => Promise<DigitalWallet>;
}

export const EditWalletModal: React.FC<EditWalletModalProps> = ({
  isOpen,
  wallet,
  onClose,
  onUpdate,
}) => {
  const [name, setName] = useState('');
  const [provider, setProvider] = useState<WalletProvider>('custom');
  const [providerName, setProviderName] = useState<string>('');
  const [walletType, setWalletType] = useState<WalletType>('DIGITAL_WALLET');
  const [owner, setOwner] = useState<WalletOwner>('SELF');
  const [includeInNetWorth, setIncludeInNetWorth] = useState<boolean>(true);
  const [allowNegativeBalance, setAllowNegativeBalance] = useState<boolean>(false);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (wallet) {
      setName(wallet.displayName || wallet.name || '');
      setProvider(wallet.provider || 'custom');
      setProviderName(wallet.providerName || wallet.institutionName || '');
      setWalletType((wallet.walletType || 'DIGITAL_WALLET').toUpperCase() as WalletType);
      setOwner((wallet.owner || 'SELF').toUpperCase() as WalletOwner);
      setIncludeInNetWorth(wallet.includeInNetWorth !== false);
      setAllowNegativeBalance(wallet.allowNegativeBalance === true);
      setNotes(wallet.notes || '');
      setError(null);
    }
  }, [wallet]);

  if (!isOpen || !wallet) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name.trim()) {
      setError('Please provide a name for this wallet');
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);

      await onUpdate(wallet.id, {
        name: name.trim(),
        displayName: name.trim(),
        provider,
        providerName: providerName.trim() || undefined,
        institutionName: providerName.trim() || undefined,
        walletType,
        owner,
        includeInNetWorth,
        allowNegativeBalance,
        notes: notes.trim() || undefined,
      });

      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to update wallet');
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
        id={`edit-wallet-modal-${wallet.id}`}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-[1.5rem] sm:rounded-[1.5rem] bg-[var(--color-bg-modal)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] text-[var(--color-text-primary)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-divider)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border border-[var(--color-border-highlight)] flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg text-[var(--color-text-primary)] leading-tight truncate">
                Edit Wallet Details
              </h2>
              <p className="text-xs text-[var(--color-text-muted)] truncate">
                Update name, provider, owner & net worth rules
              </p>
            </div>
          </div>
          <button
            id="close-edit-wallet-modal-btn"
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[40px] min-h-[40px] rounded-xl text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
              Wallet Name *
            </label>
            <input
              id="edit-wallet-name-input"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Amazon Pay, Paytm"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:border-[var(--color-border-focus)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectField
              label="Provider"
              value={provider}
              onChange={(val) => {
                const p = val as WalletProvider;
                setProvider(p);
                if (p === 'amazon_pay') setProviderName('Amazon Pay');
                else if (p === 'paytm') setProviderName('Paytm');
                else if (p === 'phonepe') setProviderName('PhonePe');
                else if (p === 'mobikwik') setProviderName('MobiKwik');
                else if (p === 'bajaj') setProviderName('Bajaj Finserv');
                else if (p === 'sbi') setProviderName('SBI Cashback');
              }}
              options={[
                { value: 'amazon_pay', label: 'Amazon Pay', sublabel: 'Amazon balance / UPI wallet', badge: 'Amazon', badgeColor: 'amber' },
                { value: 'paytm', label: 'Paytm Wallet', sublabel: 'Paytm Payments Bank / Wallet', badge: 'Paytm', badgeColor: 'blue' },
                { value: 'phonepe', label: 'PhonePe Wallet', sublabel: 'PhonePe gift / wallet', badge: 'PhonePe', badgeColor: 'purple' },
                { value: 'mobikwik', label: 'MobiKwik', sublabel: 'MobiKwik wallet / ZIP', badge: 'MobiKwik', badgeColor: 'cyan' },
                { value: 'bajaj', label: 'Bajaj Finserv', sublabel: 'Bajaj Pay wallet', badge: 'Bajaj', badgeColor: 'blue' },
                { value: 'sbi', label: 'SBI Cashback', sublabel: 'SBI card / cashback wallet', badge: 'SBI', badgeColor: 'blue' },
                { value: 'custom', label: 'Custom Provider', sublabel: 'Manual custom provider', badge: 'Custom', badgeColor: 'slate' },
              ]}
            />

            <div>
              <label className="block text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5">
                Provider Name
              </label>
              <input
                id="edit-provider-name-input"
                type="text"
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                placeholder="e.g. Amazon, Paytm"
                className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectField
              label="Wallet Type"
              value={walletType}
              onChange={(val) => setWalletType(val as WalletType)}
              options={[
                { value: 'DIGITAL_WALLET', label: 'Digital Wallet', sublabel: 'Prepaid digital wallet', badge: 'Wallet', badgeColor: 'blue' },
                { value: 'CASHBACK', label: 'Cashback / Reward', sublabel: 'Reward points or store credits', badge: 'Rewards', badgeColor: 'amber' },
                { value: 'STORED_VALUE', label: 'Stored Value', sublabel: 'Prepaid transit or meal card', badge: 'Prepaid', badgeColor: 'purple' },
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

          {/* Toggles */}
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
                    ? 'Contributing directly to total assets & Net Worth.'
                    : 'Excluded from net worth.'}
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
              <input
                id="edit-toggle-net-worth"
                type="checkbox"
                checked={includeInNetWorth}
                onChange={(e) => setIncludeInNetWorth(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] rounded-full peer peer-checked:bg-[var(--color-positive)] peer-checked:border-[var(--color-positive)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[18px] after:w-[18px] after:shadow-sm after:transition-all peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--color-divider)] flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-semibold text-[var(--color-text-primary)] block">
                Allow Negative Balance
              </span>
              <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">
                Allow balance updates below ₹0 for postpaid credit or overdraft facilities.
              </p>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0 mt-0.5">
              <input
                id="edit-toggle-allow-negative"
                type="checkbox"
                checked={allowNegativeBalance}
                onChange={(e) => setAllowNegativeBalance(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[var(--color-bg-subtle)] border border-[var(--color-border-strong)] rounded-full peer peer-checked:bg-[var(--color-warning)] peer-checked:border-[var(--color-warning)] after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-white after:rounded-full after:h-[18px] after:w-[18px] after:shadow-sm after:transition-all peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Tag className="w-3 h-3" /> Notes
            </label>
            <input
              id="edit-wallet-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. For food delivery & groceries"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs focus:outline-none focus:border-[var(--color-border-focus)] placeholder:text-[var(--color-text-dim)]"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5 shrink-0 bg-[var(--color-bg-modal)]">
          <button
            type="button"
            id="cancel-edit-wallet-btn"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            id="submit-edit-wallet-btn"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold shadow-sm transition-all cursor-pointer"
          >
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
