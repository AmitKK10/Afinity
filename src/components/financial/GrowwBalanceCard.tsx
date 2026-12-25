import React from 'react';
import { Wallet, ArrowRight, ShieldCheck, TrendingUp, Sparkles } from 'lucide-react';
import { InvestmentHolding, DigitalWallet } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { Badge } from '../ui/Badge';
import { formatRupee } from '../../utils/formatters';

interface GrowwBalanceCardProps {
  growwWallet?: DigitalWallet;
  holdings: InvestmentHolding[];
  onAddFundsClick?: () => void;
}

export const GrowwBalanceCard: React.FC<GrowwBalanceCardProps> = ({
  growwWallet,
  holdings,
  onAddFundsClick,
}) => {
  const growwCashBalance = growwWallet ? Number(growwWallet.balance || 0) : 0;

  const growwHoldings = holdings.filter(
    (h) => (h.broker || h.platform || '').toLowerCase() === 'groww' && (h.status === 'active' || !h.status)
  );

  const growwStocks = growwHoldings.filter((h) => {
    const t = (h.assetType || h.type || '').toUpperCase();
    return t === 'STOCK' || t === 'STOCKS';
  });

  const growwETFs = growwHoldings.filter((h) => {
    const t = (h.assetType || h.type || '').toUpperCase();
    return t === 'ETF' || t === 'ETFS';
  });

  const growwMFs = growwHoldings.filter((h) => {
    const t = (h.assetType || h.type || '').toUpperCase();
    return t === 'MUTUAL_FUND' || t === 'MUTUAL_FUNDS';
  });

  const stocksValue = growwStocks.reduce((sum, h) => {
    const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
    const currPrice = Number(h.currentPrice || 0);
    const val = h.currentValue !== undefined && h.currentValue > 0 ? Number(h.currentValue) : qty * currPrice;
    return sum + val;
  }, 0);

  const etfsValue = growwETFs.reduce((sum, h) => {
    const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
    const currPrice = Number(h.currentPrice || 0);
    const val = h.currentValue !== undefined && h.currentValue > 0 ? Number(h.currentValue) : qty * currPrice;
    return sum + val;
  }, 0);

  const mfValue = growwMFs.reduce((sum, h) => {
    const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
    const currPrice = Number(h.currentPrice || 0);
    const val = h.currentValue !== undefined && h.currentValue > 0 ? Number(h.currentValue) : qty * currPrice;
    return sum + val;
  }, 0);

  const totalGrowwAssetValue = stocksValue + etfsValue + mfValue;

  return (
    <div
      id="groww-account-summary-card"
      className="af-hero rounded-2xl p-5 sm:p-6 relative overflow-hidden"
    >
      <div className="relative z-10 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)] font-heading font-bold text-sm">
              G
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[var(--color-text-primary)] font-heading">
                  Groww Trading Account
                </h3>
                <Badge variant="emerald" size="sm">
                  Broker
                </Badge>
              </div>
              <span className="text-xs text-[var(--color-text-muted)]">
                Nextbillion Technology · Primary Investment Platform
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] text-[var(--color-positive)] text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Separated from double counting</span>
          </div>
        </div>

        {/* Balance Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="af-card-subtle p-4 rounded-xl">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-[var(--color-positive)]">
                Groww Uninvested Cash
              </span>
              <Wallet className="w-3.5 h-3.5 text-[var(--color-positive)]" />
            </div>
            <MoneyDisplay amount={growwCashBalance} size="lg" />
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
              Available for immediate buy orders
            </span>
          </div>

          <div className="af-card-subtle p-4 rounded-xl">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Direct Stocks on Groww
              </span>
              <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">
                {growwStocks.length} holdings
              </span>
            </div>
            <MoneyDisplay amount={stocksValue} size="md" />
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
              Portfolio valuation in equities
            </span>
          </div>

          <div className="af-card-subtle p-4 rounded-xl">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium text-[var(--color-text-secondary)]">
                Mutual Funds on Groww
              </span>
              <span className="text-[11px] tabular-nums text-[var(--color-text-muted)]">
                {growwMFs.length} schemes
              </span>
            </div>
            <MoneyDisplay amount={mfValue} size="md" />
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
              SIP &amp; lump sum MF units
            </span>
          </div>
        </div>

        {/* Accounting Isolation Note */}
        <div className="p-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-start gap-2.5 text-xs text-[var(--color-text-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0 mt-0.5" />
          <div>
            <strong className="text-[var(--color-text-secondary)]">Independent Accounting:</strong> Groww Cash (
            {formatRupee(growwCashBalance)}) is categorized under Wallets &amp; Liquid Assets, while stocks (
            {formatRupee(stocksValue)}) and mutual funds ({formatRupee(mfValue)}) are calculated from market holdings.
            Combined Groww footprint: <strong className="text-[var(--color-text-primary)] tabular-nums">{formatRupee(growwCashBalance + totalGrowwAssetValue)}</strong>.
          </div>
        </div>
      </div>
    </div>
  );
};
