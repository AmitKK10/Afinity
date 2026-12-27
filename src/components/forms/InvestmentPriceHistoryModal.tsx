import React from 'react';
import { History, Clock, ShieldCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { InvestmentHolding } from '../../types';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  formatRupee,
  formatPercentage,
  formatFinancialDate,
  formatPriceUpdatedTime,
  getGlobalDisplayPreferences,
} from '../../utils/formatters';
import { cn } from '../../utils/cn';

interface InvestmentPriceHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  holding: InvestmentHolding | null;
}

export const InvestmentPriceHistoryModal: React.FC<InvestmentPriceHistoryModalProps> = ({
  isOpen,
  onClose,
  holding,
}) => {
  const { auditEvents, balanceHistory } = useFinancialData();

  if (!holding) return null;

  const holdingEvents = auditEvents
    .filter((e) => {
      const meta = e.metadata;
      return (
        e.entityId === holding.id ||
        meta?.holdingId === holding.id ||
        meta?.investmentId === holding.id
      );
    })
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const holdingHistories = balanceHistory
    .filter((h) => h.entityId === holding.id)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const currentPrice = Number(holding.currentPrice || 0);
  const avgBuy = Number(holding.averageBuyPrice || 0);
  const qty = Number(
    holding.quantity !== undefined ? holding.quantity : holding.unitsHeld || 0
  );
  const unit = holding.unit || 'units';
  const privacyMode = getGlobalDisplayPreferences().privacyMode;
  const qtyText = privacyMode ? `•• ${unit}` : `${qty} ${unit}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Price & Valuation History"
      subtitle={holding.displayName || holding.name}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        {/* Current Summary */}
        <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] tabular-nums">
          <div>
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Average Buy Price
            </span>
            <span className="font-display text-lg font-medium text-[var(--color-text-primary)] block mt-0.5">
              {formatRupee(avgBuy, { decimals: 2 })}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
              Held: {qtyText}
            </span>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-[var(--color-text-dim)] block">
              Current Price / NAV
            </span>
            <span className="font-display text-lg font-medium text-[var(--color-text-primary)] block mt-0.5">
              {formatRupee(currentPrice, { decimals: 2 })}
            </span>
            <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
              Source: {holding.priceSource || 'MANUAL'}
            </span>
          </div>
        </div>

        {/* History Timeline */}
        <div className="space-y-2">
          <h4 className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[var(--color-text-dim)] flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />
            <span>Valuation Change Log</span>
          </h4>

          {holdingEvents.length === 0 && holdingHistories.length === 0 ? (
            <div className="p-6 rounded-xl bg-[var(--color-bg-subtle)] border border-dashed border-[var(--color-border-default)] text-center text-[var(--color-text-muted)] space-y-1.5">
              <Clock className="w-5 h-5 text-[var(--color-text-dim)] mx-auto" />
              <p className="font-semibold text-[var(--color-text-primary)]">
                No price updates recorded yet
              </p>
              <p className="text-[11px]">
                Initial holding recorded at {formatRupee(avgBuy, { decimals: 2 })}. Subsequent updates will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-divider)] border-y border-[var(--color-divider)] max-h-64 overflow-y-auto pr-1">
              {holdingEvents.length > 0
                ? holdingEvents.map((evt) => {
                    const meta = evt.metadata || {};
                    const hasPricePair =
                      typeof meta.newPrice === 'number' ||
                      typeof meta.previousPrice === 'number';
                    const prevRaw = hasPricePair
                      ? meta.previousPrice
                      : meta.from ?? meta.previousValue;
                    const nextRaw = hasPricePair
                      ? meta.newPrice
                      : meta.to ?? meta.newValue ?? meta.currentValue;
                    const prev = typeof prevRaw === 'number' ? prevRaw : undefined;
                    const next = typeof nextRaw === 'number' ? nextRaw : undefined;
                    const change =
                      next !== undefined && prev !== undefined ? next - prev : null;
                    const changePct =
                      prev && prev > 0 && change !== null
                        ? (change / prev) * 100
                        : null;
                    const sourceLabel =
                      typeof meta.priceSource === 'string'
                        ? meta.priceSource
                        : typeof meta.source === 'string'
                        ? meta.source
                        : 'MANUAL';

                    const eventTitle =
                      evt.type === 'ACCOUNT_UPDATED' && hasPricePair
                        ? 'Price Revaluation'
                        : evt.type === 'ACCOUNT_CREATED'
                        ? 'Holding Created'
                        : evt.type === 'BALANCE_UPDATED'
                        ? 'Valuation Updated'
                        : evt.type === 'INVESTMENT_CONTRIBUTION'
                        ? 'Contribution Recorded'
                        : evt.type.replace(/_/g, ' ');

                    return (
                      <div
                        key={evt.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--color-text-primary)] truncate">
                              {eventTitle}
                            </span>
                            <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)] shrink-0">
                              {sourceLabel}
                            </span>
                          </div>
                          <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
                            {formatPriceUpdatedTime(evt.timestamp)} ·{' '}
                            {formatFinancialDate(evt.timestamp)}
                          </span>
                        </div>

                        <div className="text-right tabular-nums shrink-0">
                          {next !== undefined && (
                            <span className="text-sm font-semibold text-[var(--color-text-primary)] block">
                              {formatRupee(next, { decimals: 2 })}
                            </span>
                          )}
                          {change !== null && (
                            <span
                              className={cn(
                                'text-[11px] font-medium block',
                                change >= 0
                                  ? 'text-[var(--color-positive)]'
                                  : 'text-[var(--color-negative)]'
                              )}
                            >
                              {formatRupee(change, { showSign: true, decimals: 2 })} (
                              {formatPercentage(changePct, true)})
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                : holdingHistories.map((hist) => {
                    const change = hist.changeAmount;
                    const changePct =
                      hist.previousBalance > 0
                        ? (change / hist.previousBalance) * 100
                        : null;
                    return (
                      <div
                        key={hist.id}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--color-text-primary)] block truncate">
                            {hist.notes || 'Valuation Updated'}
                          </span>
                          <span className="text-[11px] text-[var(--color-text-dim)] block mt-0.5">
                            {formatPriceUpdatedTime(hist.timestamp)} ·{' '}
                            {formatFinancialDate(hist.timestamp)}
                          </span>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)] block">
                            {formatRupee(hist.newBalance, { decimals: 2 })}
                          </span>
                          <span
                            className={cn(
                              'text-[11px] font-medium block',
                              change >= 0
                                ? 'text-[var(--color-positive)]'
                                : 'text-[var(--color-negative)]'
                            )}
                          >
                            {formatRupee(change, { showSign: true, decimals: 2 })} (
                            {formatPercentage(changePct, true)})
                          </span>
                        </div>
                      </div>
                    );
                  })}
            </div>
          )}
        </div>

        <div className="pt-2 flex items-center gap-2 text-[11px] text-[var(--color-text-dim)]">
          <ShieldCheck className="w-4 h-4 text-[var(--color-positive)] shrink-0" />
          <span>
            Price modifications keep a local audit trail on your device.
          </span>
        </div>
      </div>
    </Modal>
  );
};
