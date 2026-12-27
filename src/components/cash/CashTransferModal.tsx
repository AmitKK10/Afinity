import React, { useState } from 'react';
import {
  ArrowRightLeft,
  Landmark,
  Banknote,
  Check,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { BankBrandBadge } from '../brand/BankBrandBadge';
import { useFinancialData } from '../../context/FinancialDataContext';
import { formatRupee } from '../../utils/formatters';

interface CashTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  mode?: 'transfer' | 'atm';
  onSuccess?: (message: string) => void;
}

const PRESET_AMOUNTS = [500, 1000, 2000, 5000, 10000];

export const CashTransferModal: React.FC<CashTransferModalProps> = ({
  isOpen,
  onClose,
  mode = 'transfer',
  onSuccess,
}) => {
  const {
    cashHoldings,
    bankAccounts,
    transferCashBetweenVaults,
    withdrawBankToCash,
  } = useFinancialData();

  const [transferType, setTransferType] = useState<'transfer' | 'atm'>(mode);
  const [fromCashId, setFromCashId] = useState<string>('');
  const [toCashId, setToCashId] = useState<string>('');
  const [fromBankId, setFromBankId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [remarks, setRemarks] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeCash = cashHoldings.filter((c) => c.status === 'active');
  const activeBanks = bankAccounts.filter((b) => b.status === 'active');

  React.useEffect(() => {
    setTransferType(mode);
    setError(null);
    if (activeCash.length >= 2) {
      setFromCashId(activeCash[0].id);
      setToCashId(activeCash[1].id);
    } else if (activeCash.length === 1) {
      setFromCashId(activeCash[0].id);
      setToCashId(activeCash[0].id);
    }
    if (activeBanks.length > 0) {
      setFromBankId(activeBanks[0].id);
    }
  }, [mode, isOpen, activeCash.length, activeBanks.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amountNum = parseFloat(amount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setError('Please enter a valid amount greater than zero.');
      return;
    }

    if (transferType === 'transfer') {
      if (!fromCashId || !toCashId) {
        setError('Select both source and destination cash vaults.');
        return;
      }
      if (fromCashId === toCashId) {
        setError('Source and destination vaults must be different.');
        return;
      }
      const sourceVault = activeCash.find((c) => c.id === fromCashId);
      if (sourceVault && Number(sourceVault.balance || 0) < amountNum) {
        setError(
          `Insufficient cash in ${sourceVault.displayName || sourceVault.name}. Available: ${formatRupee(Number(sourceVault.balance || 0))}`
        );
        return;
      }
    } else {
      if (!fromBankId || !toCashId) {
        setError('Select both source bank account and target cash vault.');
        return;
      }
      const sourceBank = activeBanks.find((b) => b.id === fromBankId);
      if (sourceBank && sourceBank.accountType !== 'overdraft' && Number(sourceBank.balance || 0) < amountNum) {
        setError(
          `Insufficient balance in ${sourceBank.displayName || sourceBank.name}. Available: ${formatRupee(Number(sourceBank.balance || 0))}`
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (transferType === 'transfer') {
        await transferCashBetweenVaults(fromCashId, toCashId, amountNum, remarks);
        const fromVault = activeCash.find((c) => c.id === fromCashId);
        const toVault = activeCash.find((c) => c.id === toCashId);
        onSuccess?.(
          `✓ Transferred ${formatRupee(amountNum)} from ${fromVault?.name} to ${toVault?.name}`
        );
      } else {
        await withdrawBankToCash(fromBankId, toCashId, amountNum, remarks);
        const bank = activeBanks.find((b) => b.id === fromBankId);
        const toVault = activeCash.find((c) => c.id === toCashId);
        onSuccess?.(
          `✓ ATM Withdrawal: ${formatRupee(amountNum)} from ${bank?.name} to ${toVault?.name}`
        );
      }

      setAmount('');
      setRemarks('');
      onClose();
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Transfer could not be completed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={transferType === 'atm' ? 'ATM Cash Withdrawal' : 'Physical Cash Transfer'}
      subtitle="Move physical currency between vaults or withdraw from a bank account"
    >
      <form id="cash-transfer-form" data-ui-v2="" onSubmit={handleSubmit} className="space-y-4">
        {/* Segmented Mode Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
          <button
            type="button"
            onClick={() => {
              setTransferType('transfer');
              setError(null);
            }}
            className={`flex-1 min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              transferType === 'transfer'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Vault Transfer</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTransferType('atm');
              setError(null);
            }}
            className={`flex-1 min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              transferType === 'atm'
                ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] shadow-sm'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
            }`}
          >
            <Landmark className="w-3.5 h-3.5" />
            <span>ATM Withdrawal</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Source Picker */}
        {transferType === 'transfer' ? (
          <SelectField
            label="From Cash Vault"
            value={fromCashId}
            onChange={(val) => setFromCashId(val)}
            options={activeCash.map((c) => ({
              value: c.id,
              label: c.displayName || c.name,
              sublabel: c.location || 'Physical Vault',
              badge: formatRupee(Number(c.balance || 0)),
              badgeColor: 'amber' as const,
              icon: <Banknote className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />,
            }))}
          />
        ) : (
          <SelectField
            label="Source Bank Account"
            value={fromBankId}
            onChange={(val) => setFromBankId(val)}
            options={activeBanks.map((b) => ({
              value: b.id,
              label: b.institutionName || b.bankName || b.name,
              sublabel: b.displayName || b.name,
              badge: formatRupee(Number(b.balance || 0)),
              badgeColor: 'blue' as const,
              icon: (
                <BankBrandBadge
                  bankName={b.institutionName || b.bankName || b.name}
                  size="sm"
                  showIconOnly={true}
                />
              ),
            }))}
          />
        )}

        {/* Destination Cash Vault */}
        <SelectField
          label={transferType === 'atm' ? 'Deposit Into Cash Vault' : 'To Cash Vault'}
          value={toCashId}
          onChange={(val) => setToCashId(val)}
          options={activeCash
            .filter((c) => transferType !== 'transfer' || activeCash.length < 2 || c.id !== fromCashId)
            .map((c) => ({
              value: c.id,
              label: c.displayName || c.name,
              sublabel: c.location || 'Physical Vault',
              badge: formatRupee(Number(c.balance || 0)),
              badgeColor: 'emerald' as const,
              icon: <Banknote className="w-4 h-4 text-[var(--color-positive)]" />,
            }))}
        />

        {/* Amount + Quick Presets */}
        <div className="space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block">
            Amount (₹) *
          </label>
          <input
            id="input-cash-transfer-amount"
            type="number"
            min="1"
            step="any"
            required
            inputMode="decimal"
            placeholder="e.g. 2000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-lg font-display tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className="min-h-[34px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-[11px] font-semibold tabular-nums cursor-pointer"
              >
                {formatRupee(preset)}
              </button>
            ))}
          </div>
        </div>

        {/* Remarks */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-secondary)] block mb-1.5">
            Note / Reference (Optional)
          </label>
          <input
            type="text"
            placeholder={
              transferType === 'atm'
                ? 'e.g. HDFC ATM near office'
                : 'e.g. Moved spare notes to wallet'
            }
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] text-xs focus:outline-none focus:border-[var(--color-border-focus)]"
          />
        </div>

        {/* Net-worth Neutral Reassurance */}
        <div className="p-3 rounded-xl bg-[var(--color-info-soft)] border border-[var(--color-info-border)] flex items-start gap-2.5 text-[11px] text-[var(--color-info)]">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Internal movement: Total net worth remains unchanged because both accounts belong to you.
          </span>
        </div>

        {/* Actions */}
        <div className="pt-3 border-t border-[var(--color-divider)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            id="btn-submit-cash-transfer"
            disabled={isSubmitting || !amount || parseFloat(amount) <= 0}
            className="min-h-[42px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>
              {isSubmitting
                ? 'Processing...'
                : transferType === 'atm'
                ? 'Record Withdrawal'
                : 'Transfer Cash'}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
};
