import React from 'react';
import { Wallet, ShieldCheck } from 'lucide-react';
import { InvestmentHolding, DigitalWallet } from '../../types';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { formatRupee } from '../../utils/formatters';

interface GrowwBalanceCardProps {
  growwWallet?: DigitalWallet;
  holdings: InvestmentHolding[];
  onAddFundsClick?: () => void;
}

export const GrowwBalanceCard: React.FC<GrowwBalanceCardProps> = ({
  growwWallet,
  holdings,
}) => {
  const growwCashBalance = growwWallet ? Number(growwWallet.balance || 0) : 0;

  const growwHoldings = holdings.filter(
    (h) =>
      (h.broker || h.platform || '').toLowerCase() === 'groww' &&
      (h.status === 'active' || !h.status)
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

  const sumValue = (items: InvestmentHolding[]) =>
    items.reduce((sum, h) => {
      const qty = Number(h.quantity !== undefined ? h.quantity : h.unitsHeld || 0);
      const currPrice = Number(h.currentPrice || 0);
      const val =
        h.currentValue !== undefined && h.currentValue > 0
          ? Number(h.currentValue)
          : qty * currPrice;
      return sum + val;
    }, 0);

  const stocksValue = sumValue(growwStocks);
  const etfsValue = sumValue(growwETFs);
  const mfValue = sumValue(growwMFs);
  const totalGrowwAssetValue = stocksValue + etfsValue + mfValue;

  return (
    <section
      id="groww-account-summary-card"
      className="af-card rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-divider)]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--color-positive-soft)] border border-[var(--color-positive-border)] flex items-center justify-center text-[var(--color-positive)] font-display font-semibold text-base">
            G
          </div>
          <div>
            <h3 className="text-[15px] font-display font-medium text-[var(--color-text-primary)] tracking-tight">
              Groww Trading Account
            </h3>
            <span className="text-[11px] text-[var(--color-text-dim)]">
              Nextbillion Technology · Broker Footprint
            </span>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-positive)]">
          <ShieldCheck className="w-3.5 h-3.5" />
          No double counting
        </span>
      </div>

      {/* Hairline Balance Columns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 sm:gap-0 sm:divide-x sm:divide-[var(--color-divider)]">
        <div className="sm:pr-5">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.1em] text-[var(--color-positive)] font-semibold mb-1.5">
            <Wallet className="w-3.5 h-3.5" />
            <span>Uninvested Cash</span>
          </div>
          <div className="font-display text-2xl font-medium text-[var(--color-text-primary)] tabular-nums">
            <MoneyDisplay amount={growwCashBalance} size="lg" />
          </div>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            Counted under Wallets &amp; Liquid Assets
          </span>
        </div>

        <div className="sm:px-5 pt-4 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)] font-semibold mb-1.5">
            <span>Direct Equities</span>
            <span className="tabular-nums font-medium">
              {growwStocks.length + growwETFs.length} items
            </span>
          </div>
          <div className="font-display text-2xl font-medium text-[var(--color-text-primary)] tabular-nums">
            <MoneyDisplay amount={stocksValue + etfsValue} size="md" />
          </div>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            Stocks {formatRupee(stocksValue)} · ETFs {formatRupee(etfsValue)}
          </span>
        </div>

        <div className="sm:pl-5 pt-4 sm:pt-0 border-t sm:border-t-0 border-[var(--color-divider)]">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[var(--color-text-dim)] font-semibold mb-1.5">
            <span>Mutual Funds</span>
            <span className="tabular-nums font-medium">{growwMFs.length} schemes</span>
          </div>
          <div className="font-display text-2xl font-medium text-[var(--color-text-primary)] tabular-nums">
            <MoneyDisplay amount={mfValue} size="md" />
          </div>
          <span className="text-[11px] text-[var(--color-text-dim)] block mt-1">
            Combined footprint {formatRupee(growwCashBalance + totalGrowwAssetValue)}
          </span>
        </div>
      </div>
    </section>
  );
};
