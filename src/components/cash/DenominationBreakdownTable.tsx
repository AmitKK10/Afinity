import React, { useState } from 'react';
import { SlidersHorizontal, LayoutGrid, List } from 'lucide-react';
import { CashDenomination } from '../../types';
import {
  DenominationRow,
  STANDARD_DENOMINATIONS_LIST,
  getDenominationKey,
} from './DenominationRow';
import { getGlobalDisplayPreferences } from '../../utils/formatters';

interface DenominationBreakdownTableProps {
  denominations: CashDenomination[];
  totalCash: number;
  isEditable?: boolean;
  onUpdateDenomination?: (updated: CashDenomination) => void;
  onOpenEditAll?: () => void;
}

export const DenominationBreakdownTable: React.FC<DenominationBreakdownTableProps> = ({
  denominations,
  totalCash,
  isEditable = false,
  onUpdateDenomination,
  onOpenEditAll,
}) => {
  const [compactView, setCompactView] = useState(false);
  const isPrivate = getGlobalDisplayPreferences().privacyMode;

  // Build ordered list matching all 12 standard INR denominations (notes + coins)
  const items = STANDARD_DENOMINATIONS_LIST.map((config) => {
    const existing = denominations.find(
      (x) => getDenominationKey(x) === config.key
    );

    const data: CashDenomination = existing || {
      denomination: config.denomination,
      count: 0,
      oldCount: 0,
      newCount: 0,
      type: config.type,
      variantKey: config.key,
    };

    return { config, data };
  });

  const activeUnitCount = items.reduce((sum, item) => {
    const d = item.data;
    const explicit = Number(d.oldCount || 0) + Number(d.newCount || 0);
    return sum + Math.max(0, explicit > 0 ? explicit : Number(d.count || 0));
  }, 0);

  return (
    <div id="afinity-denomination-breakdown" data-ui-v2="" className="space-y-3">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-0.5">
        <div className="min-w-0">
          <h3 className="font-display text-lg text-[var(--color-text-primary)] leading-tight">
            Denomination Inventory
          </h3>
          <p className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
            {isPrivate
              ? '•• units across 12 INR series'
              : `${activeUnitCount.toLocaleString('en-IN')} ${activeUnitCount === 1 ? 'unit' : 'units'} across 12 INR series`}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Standard / Compact Toggle */}
          <div
            role="group"
            aria-label="Denomination view mode"
            className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
          >
            <button
              type="button"
              id="btn-denom-view-standard"
              onClick={() => setCompactView(false)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                !compactView
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Detailed</span>
            </button>
            <button
              type="button"
              id="btn-denom-view-compact"
              onClick={() => setCompactView(true)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-all cursor-pointer ${
                compactView
                  ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-sm'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compact</span>
            </button>
          </div>

          {onOpenEditAll && (
            <button
              type="button"
              id="btn-full-recount"
              onClick={onOpenEditAll}
              className="min-h-[36px] px-3 rounded-xl bg-[var(--color-accent-primary-soft)] hover:opacity-90 border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Full Recount</span>
            </button>
          )}
        </div>
      </div>

      {/* Inventory Rows */}
      {compactView ? (
        <div className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] divide-y divide-[var(--color-divider)] overflow-hidden shadow-[var(--card-shadow)]">
          {items.map(({ config, data }) => (
            <DenominationRow
              key={config.key}
              denomination={data}
              totalVaultCash={totalCash}
              isEditable={isEditable}
              compact={true}
              onChange={onUpdateDenomination}
              configOverride={config}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {items.map(({ config, data }) => (
            <DenominationRow
              key={config.key}
              denomination={data}
              totalVaultCash={totalCash}
              isEditable={isEditable}
              compact={false}
              onChange={onUpdateDenomination}
              configOverride={config}
            />
          ))}
        </div>
      )}
    </div>
  );
};
