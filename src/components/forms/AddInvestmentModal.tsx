import React, { useState } from 'react';
import { ArrowRight, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { useFinancialData } from '../../context/FinancialDataContext';
import { InvestmentType } from '../../types';
import {
  calculateInvestmentValue,
  calculateInvestedAmount,
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from '../../services/calculations';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { resolveUnlistedSecurity } from '../../services/marketPrice/indianMarketDirectory';
import { cn } from '../../utils/cn';

interface AddInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

const INDIAN_PRESETS = [
  { name: 'SBI Small Cap Fund Direct-G', symbol: '125497', type: 'mutual_fund' as const, broker: 'Groww', price: 182.4, avg: 145.0, qty: 350 },
  { name: 'SBI Nifty 50 ETF', symbol: 'SETFNIF50', type: 'etf' as const, broker: 'Zerodha', price: 264.0, avg: 242.0, qty: 100 },
  { name: 'Nippon India ETF Nifty BeES', symbol: 'NIFTYBEES', type: 'etf' as const, broker: 'Groww', price: 268.5, avg: 245.0, qty: 100 },
  { name: 'Tata Motors Ltd', symbol: 'TATAMOTORS', type: 'stock' as const, broker: 'Groww', price: 1025, avg: 840, qty: 50 },
  { name: 'Infosys Limited', symbol: 'INFY', type: 'stock' as const, broker: 'Zerodha', price: 1820, avg: 1480, qty: 25 },
  { name: 'Parag Parikh Flexi Cap Fund', symbol: '122639', type: 'mutual_fund' as const, broker: 'Groww', price: 82.5, avg: 65.0, qty: 1000 },
  { name: 'Nippon India ETF Gold BeES', symbol: 'GOLDBEES', type: 'etf' as const, broker: 'Zerodha', price: 69.8, avg: 58.2, qty: 500 },
  { name: 'Reliance Industries', symbol: 'RELIANCE', type: 'stock' as const, broker: 'Groww', price: 3020, avg: 2650, qty: 20 },
  { name: 'Sovereign Gold Bond 2028', symbol: 'SGB2028', type: 'gold' as const, broker: 'Direct', price: 8650, avg: 6200, qty: 5 },
];

const inputClass =
  'w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)] transition-colors';

const labelClass = 'text-[11px] font-semibold text-[var(--color-text-secondary)] block mb-1';

export const AddInvestmentModal: React.FC<AddInvestmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { addInvestment } = useFinancialData();

  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [type, setType] = useState<InvestmentType>('stock');
  const [broker, setBroker] = useState<string>('Groww');
  const [unitsHeld, setUnitsHeld] = useState('10');
  const [unit, setUnit] = useState<string>('UNIT');
  const [averageBuyPrice, setAverageBuyPrice] = useState('1000');
  const [currentPrice, setCurrentPrice] = useState('1200');
  const [includeInNetWorth, setIncludeInNetWorth] = useState(true);
  const [notes, setNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const parsedUnits = parseFloat(unitsHeld);
  const parsedAvgPrice = parseFloat(averageBuyPrice);
  const parsedCurrPrice = parseFloat(currentPrice);

  const isValidNumbers =
    !isNaN(parsedUnits) &&
    parsedUnits >= 0 &&
    !isNaN(parsedAvgPrice) &&
    parsedAvgPrice >= 0 &&
    !isNaN(parsedCurrPrice) &&
    parsedCurrPrice >= 0;

  const investedAmount = isValidNumbers ? calculateInvestedAmount(parsedUnits, parsedAvgPrice) : 0;
  const currentValue = isValidNumbers ? calculateInvestmentValue(parsedUnits, parsedCurrPrice) : 0;
  const pnl = isValidNumbers ? calculateInvestmentProfitLoss(investedAmount, currentValue) : 0;
  const pnlPct = isValidNumbers ? calculateInvestmentReturnPercentage(investedAmount, currentValue) : 0;

  const isStock = type === 'stock';
  const isETF = type === 'etf';
  const isMF = type === 'mutual_fund';
  const isGold = type === 'gold';
  const isSGB =
    type === 'gold' &&
    (name.toLowerCase().includes('sgb') || name.toLowerCase().includes('sovereign'));

  const applyPreset = (preset: (typeof INDIAN_PRESETS)[0]) => {
    setName(preset.name);
    setSymbol(preset.symbol);
    setType(preset.type);
    setBroker(preset.broker);
    setUnitsHeld(preset.qty.toString());
    setAverageBuyPrice(preset.avg.toString());
    setCurrentPrice(preset.price.toString());
    setUnit(preset.type === 'gold' && !preset.symbol.startsWith('SGB') ? 'GRAM' : 'UNIT');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('Investment name is required');
      return;
    }

    if (!isValidNumbers) {
      setErrorMessage('Please enter valid numeric units and prices');
      return;
    }

    setIsSubmitting(true);
    try {
      const isUnlisted =
        !!resolveUnlistedSecurity(name) ||
        !!resolveUnlistedSecurity(symbol) ||
        name.toUpperCase().includes('SBI AMC') ||
        name.toUpperCase().includes('SBI FUNDS MANAGEMENT');

      const normAssetType = isUnlisted
        ? 'UNLISTED_EQUITY'
        : type === 'stock'
        ? 'STOCK'
        : type === 'etf'
        ? 'ETF'
        : type === 'mutual_fund'
        ? 'MUTUAL_FUND'
        : isSGB
        ? 'SGB'
        : type === 'gold'
        ? 'GOLD'
        : 'OTHER';

      await addInvestment({
        name: name.trim(),
        displayName: name.trim(),
        symbol: symbol.toUpperCase().trim() || undefined,
        assetType: normAssetType as any,
        type: isUnlisted ? ('unlisted_equity' as any) : type,
        category: isUnlisted ? 'unlisted_equity' : type,
        broker,
        platform: broker,
        quantity: parsedUnits,
        unitsHeld: parsedUnits,
        unit: normAssetType === 'GOLD' ? 'GRAM' : normAssetType === 'SGB' ? 'UNIT' : unit,
        averageBuyPrice: parsedAvgPrice,
        currentPrice: parsedCurrPrice,
        investedAmount,
        currentValue,
        unrealizedProfitLoss: pnl,
        unrealizedProfitLossPercentage: pnlPct,
        priceSource: 'MANUAL',
        priceStatus: isUnlisted ? 'unlisted' : undefined,
        priceFailureReason: isUnlisted
          ? 'Unlisted equity (Pre-IPO). Public market quote unavailable.'
          : undefined,
        priceUpdatedAt: new Date().toISOString(),
        includeInNetWorth,
        status: 'active',
        notes: notes.trim() || undefined,
      });

      onSuccess?.(`Added holding: ${name.trim()}`);
      setName('');
      setSymbol('');
      setNotes('');
      onClose();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save investment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Investment Holding"
      subtitle="Equities, ETFs, mutual funds, gold, SGBs and private assets"
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {errorMessage && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium">
            {errorMessage}
          </div>
        )}

        {/* Quick Presets */}
        <div>
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[var(--color-text-dim)] block mb-1.5">
            Quick Fill Templates
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {INDIAN_PRESETS.map((p) => (
              <button
                key={p.symbol}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-2.5 min-h-[32px] rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
              >
                + {p.name.split(' ')[0]} ({p.symbol})
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className={labelClass}>
            {isStock
              ? 'Company Name *'
              : isETF
              ? 'ETF Name / Scheme *'
              : isMF
              ? 'Fund Scheme Name *'
              : 'Asset / Bond Name *'}
          </label>
          <input
            type="text"
            required
            placeholder={
              isStock
                ? 'e.g. Tata Motors or Infosys'
                : isETF
                ? 'e.g. Nippon India ETF Nifty BeES'
                : isMF
                ? 'e.g. Parag Parikh Flexi Cap Fund Direct-G'
                : 'e.g. Sovereign Gold Bond 2028 or 24K Gold Coins'
            }
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <SelectField
              label="Asset Category"
              value={type}
              onChange={(val) => {
                const next = val as InvestmentType;
                setType(next);
                setUnit(next === 'gold' && !isSGB ? 'GRAM' : 'UNIT');
              }}
              options={[
                { value: 'stock', label: 'Direct Stock', sublabel: 'Equity share', badge: 'Equity', badgeColor: 'blue' },
                { value: 'etf', label: 'Exchange Traded Fund', sublabel: 'Index & sector ETF', badge: 'ETF', badgeColor: 'cyan' },
                { value: 'mutual_fund', label: 'Mutual Fund', sublabel: 'SIP & lump sum', badge: 'MF', badgeColor: 'emerald' },
                { value: 'gold', label: 'Gold & SGB', sublabel: 'Bullion & sovereign bond', badge: 'Gold', badgeColor: 'amber' },
                { value: 'other', label: 'Other Asset', sublabel: 'Jewellery / unlisted / alt', badge: 'Other', badgeColor: 'purple' },
              ]}
              triggerClassName="min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)] text-xs"
            />
          </div>

          <div>
            <SelectField
              label="Broker / Platform"
              value={broker}
              onChange={(val) => setBroker(val)}
              options={[
                { value: 'Groww', label: 'Groww', badge: 'Groww', badgeColor: 'emerald' },
                { value: 'Zerodha', label: 'Zerodha Kite', badge: 'Zerodha', badgeColor: 'blue' },
                { value: 'AngelOne', label: 'AngelOne', badge: 'AngelOne', badgeColor: 'amber' },
                { value: 'Upstox', label: 'Upstox', badge: 'Upstox', badgeColor: 'purple' },
                { value: 'Direct', label: 'Direct / AMC', badge: 'Direct', badgeColor: 'slate' },
                { value: 'Physical Vault', label: 'Physical Vault' },
                { value: 'Other', label: 'Other Broker' },
              ]}
              triggerClassName="min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-input)] border-[var(--color-border-default)] text-xs"
            />
          </div>

          <div>
            <label className={labelClass}>Ticker / Code</label>
            <input
              type="text"
              placeholder={isETF ? 'NIFTYBEES' : isMF ? '122639' : 'RELIANCE'}
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className={cn(inputClass, 'uppercase tabular-nums')}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>
              {isStock
                ? 'Shares *'
                : isGold && !isSGB
                ? 'Weight (g) *'
                : 'Units *'}
            </label>
            <input
              type="number"
              step="any"
              required
              min="0"
              value={unitsHeld}
              onChange={(e) => setUnitsHeld(e.target.value)}
              className={cn(inputClass, 'tabular-nums')}
            />
          </div>

          <div>
            <label className={labelClass}>
              {isMF ? 'Avg NAV (₹) *' : isGold && !isSGB ? 'Avg Cost/g (₹) *' : 'Avg Buy (₹) *'}
            </label>
            <input
              type="number"
              step="any"
              required
              min="0"
              value={averageBuyPrice}
              onChange={(e) => setAverageBuyPrice(e.target.value)}
              className={cn(inputClass, 'tabular-nums')}
            />
          </div>

          <div>
            <label className={labelClass}>
              {isMF ? 'Curr NAV (₹) *' : isGold && !isSGB ? 'Rate/g (₹) *' : 'Current (₹) *'}
            </label>
            <input
              type="number"
              step="any"
              required
              min="0"
              value={currentPrice}
              onChange={(e) => setCurrentPrice(e.target.value)}
              className={cn(inputClass, 'tabular-nums')}
            />
          </div>
        </div>

        {/* Live Valuation Preview */}
        {isValidNumbers && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2.5 tabular-nums">
            <div className="flex items-center justify-between text-[11px]">
              <span className="uppercase tracking-[0.1em] font-semibold text-[var(--color-text-dim)]">
                Valuation Preview
              </span>
              <span className="text-[var(--color-text-muted)]">
                {parsedUnits}{' '}
                {isStock ? 'shares' : isGold && !isSGB ? 'grams' : 'units'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Invested Capital
                </span>
                <span className="text-sm font-semibold text-[var(--color-text-secondary)]">
                  {formatRupee(investedAmount)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Current Value
                </span>
                <span className="font-display text-lg font-medium text-[var(--color-text-primary)]">
                  {formatRupee(currentValue)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--color-divider)] text-[11px]">
              <span className="text-[var(--color-text-dim)]">Unrealized P/L</span>
              <span
                className={cn(
                  'inline-flex items-center gap-0.5 font-semibold',
                  pnl >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {pnl >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {formatRupee(pnl, { showSign: true })} ({formatPercentage(pnlPct, true)})
              </span>
            </div>
          </div>
        )}

        {/* Include in Net Worth */}
        <label className="p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="text-[var(--color-text-primary)] font-semibold block">
              Include in Net Worth
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
              Contribution: {includeInNetWorth ? formatRupee(currentValue) : 'Excluded (₹0)'}
            </span>
          </div>
          <input
            type="checkbox"
            checked={includeInNetWorth}
            onChange={(e) => setIncludeInNetWorth(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-accent-primary)] rounded cursor-pointer"
          />
        </label>

        <div>
          <label className={labelClass}>Notes / Target Allocation</label>
          <input
            type="text"
            placeholder="e.g. Core long-term position"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] font-semibold text-xs sm:text-[13px] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
        >
          <span>{isSubmitting ? 'Saving Holding…' : 'Add Investment to Portfolio'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
    </Modal>
  );
};
