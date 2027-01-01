import React, { useState, useEffect } from 'react';
import { Edit2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { SelectField } from '../ui/SelectionSheet';
import { InvestmentHolding, InvestmentType } from '../../types';
import {
  calculateInvestmentValue,
  calculateInvestedAmount,
  calculateInvestmentProfitLoss,
  calculateInvestmentReturnPercentage,
} from '../../services/calculations';
import { formatRupee, formatPercentage } from '../../utils/formatters';
import { resolveUnlistedSecurity } from '../../services/marketPrice/indianMarketDirectory';
import { getCorporateActionRemap } from '../../services/marketPrice/marketSession';
import { cn } from '../../utils/cn';

interface EditInvestmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  holding: InvestmentHolding | null;
  onSave: (id: string, updates: Partial<InvestmentHolding>) => Promise<any>;
  onSuccess?: (msg: string) => void;
}

const inputClass =
  'w-full px-3 min-h-[42px] rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-border-focus)] transition-colors';

const labelClass = 'text-[11px] font-semibold text-[var(--color-text-secondary)] block mb-1';

export const EditInvestmentModal: React.FC<EditInvestmentModalProps> = ({
  isOpen,
  onClose,
  holding,
  onSave,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [exchange, setExchange] = useState<'NSE' | 'BSE' | 'AMFI' | 'MANUAL'>('NSE');
  const [bseCode, setBseCode] = useState('');
  const [isin, setIsin] = useState('');
  const [manualPriceLocked, setManualPriceLocked] = useState(false);
  const [type, setType] = useState<InvestmentType>('stock');
  const [broker, setBroker] = useState<string>('Groww');
  const [quantity, setQuantity] = useState<string>('');
  const [unit, setUnit] = useState<string>('UNIT');
  const [averageBuyPrice, setAverageBuyPrice] = useState<string>('');
  const [currentPrice, setCurrentPrice] = useState<string>('');
  const [includeInNetWorth, setIncludeInNetWorth] = useState<boolean>(true);
  const [notes, setNotes] = useState<string>('');

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (holding) {
      setName(holding.displayName || holding.name || '');
      setSymbol(holding.symbol || '');
      const rawAssetType = (holding.assetType || holding.type || '').toUpperCase();
      const initialType: InvestmentType =
        rawAssetType === 'ETF' || holding.type === 'etf'
          ? 'etf'
          : rawAssetType === 'MUTUAL_FUND' || holding.type === 'mutual_fund'
          ? 'mutual_fund'
          : rawAssetType === 'GOLD' || rawAssetType === 'SGB' || holding.type === 'gold'
          ? 'gold'
          : rawAssetType === 'STOCK' || holding.type === 'stock'
          ? 'stock'
          : 'other';

      setType(initialType);
      const rawEx = String(holding.exchange || holding.priceSource || '').toUpperCase();
      setExchange(
        rawEx === 'BSE'
          ? 'BSE'
          : rawEx === 'NSE'
          ? 'NSE'
          : initialType === 'mutual_fund'
          ? 'AMFI'
          : initialType === 'stock' || initialType === 'etf'
          ? 'NSE'
          : 'MANUAL'
      );
      setBseCode(holding.bseCode || '');
      setIsin(holding.isin || '');
      setManualPriceLocked(Boolean(holding.manualPriceLocked));
      setBroker(holding.broker || holding.platform || 'Groww');
      setQuantity(
        (holding.quantity !== undefined ? holding.quantity : holding.unitsHeld || '').toString()
      );
      setUnit(holding.unit || (rawAssetType === 'GOLD' ? 'GRAM' : 'UNIT'));
      setAverageBuyPrice((holding.averageBuyPrice || '').toString());
      setCurrentPrice((holding.currentPrice || '').toString());
      setIncludeInNetWorth(holding.includeInNetWorth !== false);
      setNotes(holding.notes || '');
      setError(null);
    }
  }, [holding]);

  if (!holding) return null;

  const parsedQty = parseFloat(quantity);
  const parsedAvgBuy = parseFloat(averageBuyPrice);
  const parsedCurrPrice = parseFloat(currentPrice);

  const isValidNumbers =
    !isNaN(parsedQty) &&
    parsedQty >= 0 &&
    !isNaN(parsedAvgBuy) &&
    parsedAvgBuy >= 0 &&
    !isNaN(parsedCurrPrice) &&
    parsedCurrPrice >= 0;

  const investedAmount = isValidNumbers ? calculateInvestedAmount(parsedQty, parsedAvgBuy) : 0;
  const currentValue = isValidNumbers ? calculateInvestmentValue(parsedQty, parsedCurrPrice) : 0;
  const pnl = isValidNumbers ? calculateInvestmentProfitLoss(investedAmount, currentValue) : 0;
  const pnlPct = isValidNumbers
    ? calculateInvestmentReturnPercentage(investedAmount, currentValue)
    : 0;

  const isStock = type === 'stock';
  const isETF = type === 'etf';
  const isMF = type === 'mutual_fund';
  const isGold = type === 'gold';
  const wasSGB = (holding.assetType || '').toUpperCase() === 'SGB';
  const wasJewellery = (holding.assetType || '').toUpperCase() === 'JEWELLERY';
  const remapHint = getCorporateActionRemap(symbol) || getCorporateActionRemap(holding.symbol);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Holding name is required');
      return;
    }
    if (!isValidNumbers) {
      setError('Please enter valid numeric quantity and price values');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    try {
      const isUnlisted =
        !!resolveUnlistedSecurity(name) ||
        !!resolveUnlistedSecurity(symbol) ||
        name.toUpperCase().includes('SBI AMC') ||
        name.toUpperCase().includes('SBI FUNDS MANAGEMENT');

      const normAssetType = isUnlisted
        ? 'UNLISTED_EQUITY'
        : holding.assetType === 'IPO' && type === 'other'
        ? 'IPO'
        : wasJewellery && type === 'other'
        ? 'JEWELLERY'
        : type === 'stock'
        ? 'STOCK'
        : type === 'etf'
        ? 'ETF'
        : type === 'mutual_fund'
        ? 'MUTUAL_FUND'
        : type === 'gold'
        ? wasSGB || /\bsgb\b|sovereign/i.test(name)
          ? 'SGB'
          : 'GOLD'
        : 'OTHER';

      await onSave(holding.id, {
        name: name.trim(),
        displayName: name.trim(),
        symbol: symbol.toUpperCase().trim() || undefined,
        schemeCode: isMF && /^\d{5,7}$/.test(symbol.trim()) ? symbol.trim() : holding.schemeCode,
        exchange: isUnlisted
          ? 'MANUAL'
          : isMF
          ? 'AMFI'
          : isStock || isETF
          ? exchange
          : 'MANUAL',
        bseCode: bseCode.trim() || undefined,
        isin: isin.toUpperCase().trim() || undefined,
        manualPriceLocked,
        assetType: normAssetType as any,
        type: isUnlisted ? ('unlisted_equity' as any) : type,
        category: isUnlisted ? 'unlisted_equity' : type,
        priceStatus: isUnlisted ? 'unlisted' : manualPriceLocked ? 'manual' : holding.priceStatus,
        priceSource: isUnlisted ? 'MANUAL' : holding.priceSource,
        broker,
        platform: broker,
        quantity: parsedQty,
        unitsHeld: parsedQty,
        unit,
        averageBuyPrice: parsedAvgBuy,
        currentPrice: parsedCurrPrice,
        investedAmount,
        currentValue,
        unrealizedProfitLoss: pnl,
        unrealizedProfitLossPercentage: pnlPct,
        includeInNetWorth,
        notes: notes.trim() || undefined,
      });

      onSuccess?.(`Updated holding: ${name.trim()}`);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update holding');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Investment Holding"
      subtitle={holding.displayName || holding.name}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {error && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] font-medium">
            {error}
          </div>
        )}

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
              onChange={(val) => setType(val as InvestmentType)}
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
            <label className={labelClass}>
              {isMF ? 'AMFI Scheme Code' : 'Ticker / Code'}
            </label>
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder={isETF ? 'NIFTYBEES' : isMF ? '122639' : 'INFY'}
              className={cn(inputClass, 'uppercase tabular-nums')}
            />
          </div>
        </div>

        {remapHint && (
          <div className="p-3 rounded-xl bg-[var(--color-warning-soft)] border border-[var(--color-warning-border)] space-y-2 text-[11px]">
            <p className="font-semibold text-[var(--color-warning)]">
              Remap Legacy Ticker ({remapHint.legacySymbol})
            </p>
            <p className="text-[var(--color-text-secondary)] leading-relaxed">
              {remapHint.summary}
            </p>
            <div className="flex flex-wrap gap-2">
              {remapHint.candidates.map((c) => (
                <button
                  key={c.symbol}
                  type="button"
                  onClick={() => {
                    setName(c.name);
                    setSymbol(c.symbol);
                    setExchange(c.exchange);
                    setBseCode(c.bseCode);
                    setIsin(c.isin);
                    setType('stock');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--color-bg-card)] border border-[var(--color-border-strong)] text-[var(--color-text-primary)] font-semibold cursor-pointer hover:bg-[var(--color-bg-hover)]"
                >
                  Remap to {c.symbol} · BSE {c.bseCode}
                </button>
              ))}
            </div>
          </div>
        )}

        {(isStock || isETF) && (
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelClass}>Exchange</label>
              <div className="grid grid-cols-2 gap-1">
                {(['NSE', 'BSE'] as const).map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    aria-pressed={exchange === ex}
                    onClick={() => setExchange(ex)}
                    className={cn(
                      'min-h-[42px] rounded-xl border text-xs font-semibold cursor-pointer transition-colors',
                      exchange === ex
                        ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                        : 'bg-[var(--color-bg-input)] border-[var(--color-border-default)] text-[var(--color-text-muted)]'
                    )}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className={labelClass}>BSE Code</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="500112"
                value={bseCode}
                onChange={(e) => setBseCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className={cn(inputClass, 'tabular-nums')}
              />
            </div>
            <div>
              <label className={labelClass}>ISIN</label>
              <input
                type="text"
                maxLength={12}
                placeholder="INE062A01020"
                value={isin}
                onChange={(e) => setIsin(e.target.value.toUpperCase().slice(0, 12))}
                className={cn(inputClass, 'uppercase tabular-nums')}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>
              {isStock ? 'Shares *' : isGold && !wasSGB ? 'Weight (g) *' : 'Units *'}
            </label>
            <input
              type="number"
              step="any"
              required
              min="0"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className={cn(inputClass, 'tabular-nums')}
            />
          </div>

          <div>
            <label className={labelClass}>
              {isMF ? 'Avg NAV (₹) *' : 'Avg Buy (₹) *'}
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
              {isMF ? 'Curr NAV (₹) *' : 'Current (₹) *'}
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

        {/* Recalculated Preview */}
        {isValidNumbers && (
          <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-2 tabular-nums">
            <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[var(--color-text-dim)] block">
              Recalculated Valuation
            </span>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] text-[var(--color-text-dim)] block">
                  Total Invested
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
                  'font-semibold',
                  pnl >= 0
                    ? 'text-[var(--color-positive)]'
                    : 'text-[var(--color-negative)]'
                )}
              >
                {formatRupee(pnl, { showSign: true })} ({formatPercentage(pnlPct, true)})
              </span>
            </div>
          </div>
        )}

        {/* Net Worth Toggle */}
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

        {/* Manual Price Lock */}
        <label className="p-3.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <span className="text-[var(--color-text-primary)] font-semibold block">
              Lock Manual Valuation
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              Prevents automatic daily quote refreshes from overwriting your price
            </span>
          </div>
          <input
            type="checkbox"
            checked={manualPriceLocked}
            onChange={(e) => setManualPriceLocked(e.target.checked)}
            className="w-4 h-4 accent-[var(--color-accent-primary)] rounded cursor-pointer"
          />
        </label>

        <div>
          <label className={labelClass}>Notes / Target Exit</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Long-term core holding"
            className={inputClass}
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--color-accent-primary)] hover:bg-[var(--color-accent-primary-hover)] text-[var(--color-accent-contrast)] font-semibold text-xs sm:text-[13px] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
        >
          <Edit2 className="w-4 h-4" />
          <span>{isSubmitting ? 'Saving Changes…' : 'Save Holding Changes'}</span>
        </button>
      </form>
    </Modal>
  );
};
