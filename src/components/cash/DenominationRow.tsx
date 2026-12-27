import React, { useState } from 'react';
import {
  Plus,
  Minus,
  ChevronDown,
  ChevronUp,
  Coins,
  Banknote,
} from 'lucide-react';
import { CashDenomination } from '../../types';
import { formatRupee, getGlobalDisplayPreferences } from '../../utils/formatters';

export interface DenominationConfig {
  key: string; // Unique key e.g. '20_note', '20_coin'
  denomination: number;
  name: string;
  type: 'note' | 'coin' | 'both';
  hasOldNewVariants: boolean;
  oldLabel?: string;
  newLabel?: string;
  description?: string;
  /** Subtle abstract currency-note hue accent (works cleanly on light & dark themes). */
  swatchHex: string;
  colorClass: {
    bg: string;
    border: string;
    text: string;
    accent: string;
    badge: string;
    gradient: string;
  };
}

export const DENOMINATION_CONFIGS_MAP: Record<string, DenominationConfig> = {
  '2000_note': {
    key: '2000_note',
    denomination: 2000,
    name: '₹2000 Currency Note',
    type: 'note',
    hasOldNewVariants: false,
    description: 'Magenta series · Discontinued',
    swatchHex: '#b44c9e',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#b44c9e]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '500_note': {
    key: '500_note',
    denomination: 500,
    name: '₹500 Currency Note',
    type: 'note',
    hasOldNewVariants: false,
    newLabel: 'Stone Grey Note',
    description: 'Stone Grey · Red Fort motif',
    swatchHex: '#6f736e',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#6f736e]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '200_note': {
    key: '200_note',
    denomination: 200,
    name: '₹200 Currency Note',
    type: 'note',
    hasOldNewVariants: false,
    newLabel: 'Bright Yellow Note',
    description: 'Ochre Yellow · Sanchi Stupa',
    swatchHex: '#c98a1e',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#c98a1e]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '100_note': {
    key: '100_note',
    denomination: 100,
    name: '₹100 Currency Note',
    type: 'note',
    hasOldNewVariants: true,
    oldLabel: 'Old ₹100 Blue-Green Note',
    newLabel: 'New ₹100 Lavender Note',
    description: 'Old Blue-Green & New Lavender',
    swatchHex: '#6d62a8',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#6d62a8]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '50_note': {
    key: '50_note',
    denomination: 50,
    name: '₹50 Currency Note',
    type: 'note',
    hasOldNewVariants: true,
    oldLabel: 'Old ₹50 Violet Note',
    newLabel: 'New ₹50 Fluorescent Blue Note',
    description: 'Old Violet & Fluorescent Blue',
    swatchHex: '#2f8da8',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#2f8da8]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '20_note': {
    key: '20_note',
    denomination: 20,
    name: '₹20 Currency Note',
    type: 'note',
    hasOldNewVariants: true,
    oldLabel: 'Old ₹20 Reddish-Orange Note',
    newLabel: 'New ₹20 Greenish-Yellow Note',
    description: 'Old Orange & New Olive-Yellow',
    swatchHex: '#8d9b34',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#8d9b34]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '20_coin': {
    key: '20_coin',
    denomination: 20,
    name: '₹20 Coin',
    type: 'coin',
    hasOldNewVariants: false,
    newLabel: '12-Edged Bimetallic ₹20 Coin',
    description: '12-edged bimetallic brass/nickel',
    swatchHex: '#b98932',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#b98932]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '10_note': {
    key: '10_note',
    denomination: 10,
    name: '₹10 Currency Note',
    type: 'note',
    hasOldNewVariants: true,
    oldLabel: 'Old ₹10 Orange-Brown Note',
    newLabel: 'New ₹10 Chocolate Brown Note',
    description: 'Old Ochre & Chocolate Brown',
    swatchHex: '#9a623c',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#9a623c]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '10_coin': {
    key: '10_coin',
    denomination: 10,
    name: '₹10 Coin',
    type: 'coin',
    hasOldNewVariants: true,
    oldLabel: 'Old 10/15 Rays ₹10 Coin',
    newLabel: 'New Rupee Symbol / Grain ₹10 Coin',
    description: 'Bimetallic rays & grain series',
    swatchHex: '#aa8a36',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#aa8a36]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '5_currency': {
    key: '5_currency',
    denomination: 5,
    name: '₹5 Note & Coin',
    type: 'both',
    hasOldNewVariants: true,
    oldLabel: 'Old ₹5 Green Note',
    newLabel: '₹5 Golden Nickel-Brass Coin',
    description: 'Old Green note & Brass coin',
    swatchHex: '#3f8a64',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#3f8a64]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '2_currency': {
    key: '2_currency',
    denomination: 2,
    name: '₹2 Coin & Note',
    type: 'both',
    hasOldNewVariants: true,
    oldLabel: 'Old Large Cupro-Nickel Coin / Note',
    newLabel: 'New ₹2 Stainless Steel Coin',
    description: 'Cupro-nickel & Steel series',
    swatchHex: '#6c7c89',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#6c7c89]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
  '1_currency': {
    key: '1_currency',
    denomination: 1,
    name: '₹1 Coin & Note',
    type: 'both',
    hasOldNewVariants: true,
    oldLabel: 'Old Large Stainless Steel Coin / Note',
    newLabel: 'New Small Grain ₹1 Coin',
    description: 'Large steel & Small grain coin',
    swatchHex: '#7d858c',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#7d858c]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  },
};

export const STANDARD_DENOMINATIONS_LIST: DenominationConfig[] = [
  DENOMINATION_CONFIGS_MAP['2000_note'],
  DENOMINATION_CONFIGS_MAP['500_note'],
  DENOMINATION_CONFIGS_MAP['200_note'],
  DENOMINATION_CONFIGS_MAP['100_note'],
  DENOMINATION_CONFIGS_MAP['50_note'],
  DENOMINATION_CONFIGS_MAP['20_note'],
  DENOMINATION_CONFIGS_MAP['20_coin'],
  DENOMINATION_CONFIGS_MAP['10_note'],
  DENOMINATION_CONFIGS_MAP['10_coin'],
  DENOMINATION_CONFIGS_MAP['5_currency'],
  DENOMINATION_CONFIGS_MAP['2_currency'],
  DENOMINATION_CONFIGS_MAP['1_currency'],
];

// Backwards compatibility map by denomination number
export const DENOMINATION_CONFIGS: Record<number, DenominationConfig> = {
  2000: DENOMINATION_CONFIGS_MAP['2000_note'],
  500: DENOMINATION_CONFIGS_MAP['500_note'],
  200: DENOMINATION_CONFIGS_MAP['200_note'],
  100: DENOMINATION_CONFIGS_MAP['100_note'],
  50: DENOMINATION_CONFIGS_MAP['50_note'],
  20: DENOMINATION_CONFIGS_MAP['20_note'],
  10: DENOMINATION_CONFIGS_MAP['10_note'],
  5: DENOMINATION_CONFIGS_MAP['5_currency'],
  2: DENOMINATION_CONFIGS_MAP['2_currency'],
  1: DENOMINATION_CONFIGS_MAP['1_currency'],
};

export const getDenominationKey = (d: {
  denomination: number;
  type?: string;
  variantKey?: string;
}): string => {
  if (d.variantKey && DENOMINATION_CONFIGS_MAP[d.variantKey]) {
    return d.variantKey;
  }
  if (d.denomination === 20 && d.type === 'coin') return '20_coin';
  if (d.denomination === 20) return '20_note';
  if (d.denomination === 10 && d.type === 'coin') return '10_coin';
  if (d.denomination === 10) return '10_note';
  if (d.denomination === 5) return '5_currency';
  if (d.denomination === 2) return '2_currency';
  if (d.denomination === 1) return '1_currency';
  return `${d.denomination}_note`;
};

export const getDenominationConfig = (
  denom: number,
  type?: string,
  variantKey?: string
): DenominationConfig => {
  const key =
    variantKey ||
    (type === 'coin' && (denom === 20 || denom === 10)
      ? `${denom}_coin`
      : `${denom}_note`);
  const found =
    DENOMINATION_CONFIGS_MAP[key] ||
    DENOMINATION_CONFIGS_MAP[`${denom}_currency`] ||
    DENOMINATION_CONFIGS[denom];
  if (found) return found;

  return {
    key: key || String(denom),
    denomination: denom,
    name: `₹${denom}`,
    type: (type as 'note' | 'coin' | 'both') || 'note',
    hasOldNewVariants: false,
    swatchHex: '#7d858c',
    colorClass: {
      bg: 'bg-[var(--color-bg-card)]',
      border: 'border-[var(--color-border-default)]',
      text: 'text-[var(--color-text-primary)]',
      accent: 'bg-[#7d858c]',
      badge: 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]',
      gradient: 'from-[var(--color-bg-card)] to-[var(--color-bg-card-secondary)]',
    },
  };
};

interface DenominationRowProps {
  denomination: CashDenomination;
  totalVaultCash: number;
  isEditable?: boolean;
  compact?: boolean;
  onChange?: (updated: CashDenomination) => void;
  configOverride?: DenominationConfig;
}

export const DenominationRow: React.FC<DenominationRowProps> = ({
  denomination,
  totalVaultCash,
  isEditable = false,
  compact = false,
  onChange,
  configOverride,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isPrivate = getGlobalDisplayPreferences().privacyMode;

  const config =
    configOverride ||
    getDenominationConfig(
      denomination.denomination,
      denomination.type,
      denomination.variantKey
    );

  const explicitVariantsSum =
    Number(denomination.oldCount || 0) + Number(denomination.newCount || 0);
  const totalCount =
    explicitVariantsSum > 0
      ? explicitVariantsSum
      : Number(denomination.count || 0);

  const oldCount = Number(denomination.oldCount || 0);
  const newCount =
    Number(denomination.newCount || 0) > 0
      ? Number(denomination.newCount)
      : Math.max(0, totalCount - oldCount);

  const subtotal = denomination.denomination * totalCount;
  const sharePct =
    totalVaultCash > 0 ? Math.min(100, (subtotal / totalVaultCash) * 100) : 0;

  const emitUpdate = (nextOld: number, nextNew: number) => {
    if (!onChange) return;
    const cleanOld = Math.max(0, Math.floor(nextOld));
    const cleanNew = Math.max(0, Math.floor(nextNew));
    onChange({
      ...denomination,
      oldCount: config.hasOldNewVariants ? cleanOld : 0,
      newCount: config.hasOldNewVariants ? cleanNew : cleanOld + cleanNew,
      count: cleanOld + cleanNew,
      type: config.type,
      variantKey: config.key,
    });
  };

  const handleDelta = (delta: number) => {
    if (!onChange) return;
    if (config.hasOldNewVariants) {
      const nextNew = Math.max(0, newCount + delta);
      emitUpdate(oldCount, nextNew);
    } else {
      const nextTotal = Math.max(0, totalCount + delta);
      emitUpdate(0, nextTotal);
    }
  };

  const handleDirectInput = (raw: string) => {
    const parsed = raw === '' ? 0 : Math.max(0, parseInt(raw, 10) || 0);
    if (config.hasOldNewVariants) {
      const diff = parsed - totalCount;
      if (diff >= 0) {
        emitUpdate(oldCount, newCount + diff);
      } else {
        const nextNew = Math.max(0, parsed - oldCount);
        const nextOld = parsed - oldCount >= 0 ? oldCount : parsed;
        emitUpdate(nextOld, nextNew);
      }
    } else {
      emitUpdate(0, parsed);
    }
  };

  const maskNum = (n: number) => (isPrivate ? '••' : n.toLocaleString('en-IN'));

  // Compact Fast-Count Row (for hairline ledger / one-handed speed)
  if (compact) {
    return (
      <div
        data-ui-v2=""
        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 transition-colors ${
          totalCount > 0
            ? 'bg-[var(--color-bg-card)]'
            : 'bg-transparent opacity-80 hover:opacity-100'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Abstract note/coin swatch emblem */}
          <div
            className="w-10 h-7 rounded-md flex items-center justify-center shrink-0 border font-display text-xs tabular-nums"
            style={{
              backgroundColor: `${config.swatchHex}1c`,
              borderColor: `${config.swatchHex}52`,
              color: 'var(--color-text-primary)',
            }}
          >
            {config.type === 'coin' ? '●' : ''}₹{config.denomination}
          </div>

          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
              {config.type === 'coin'
                ? `₹${config.denomination} Coin`
                : config.type === 'both'
                ? `₹${config.denomination} Note/Coin`
                : `₹${config.denomination} Note`}
            </div>
            <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums truncate">
              {formatRupee(subtotal)}
              {totalCount > 0 && sharePct > 0 ? ` · ${sharePct.toFixed(0)}%` : ''}
            </div>
          </div>
        </div>

        {isEditable ? (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              aria-label={`Decrease ${config.name}`}
              onClick={() => handleDelta(-1)}
              disabled={totalCount <= 0}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 transition-all cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={0}
              inputMode="numeric"
              aria-label={`${config.name} count`}
              value={isPrivate ? '' : totalCount}
              placeholder={isPrivate ? '••' : '0'}
              disabled={isPrivate}
              onChange={(e) => handleDirectInput(e.target.value)}
              className="w-12 min-h-[40px] text-center rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
            />
            <button
              type="button"
              aria-label={`Increase ${config.name}`}
              onClick={() => handleDelta(1)}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-accent-primary-soft)] hover:opacity-90 border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="text-right shrink-0 tabular-nums">
            <span className="text-xs font-semibold text-[var(--color-text-primary)]">
              × {maskNum(totalCount)}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Standard Editorial Note/Coin Card Row
  return (
    <div
      data-ui-v2=""
      className={`rounded-2xl border overflow-hidden transition-all ${
        totalCount > 0
          ? 'bg-[var(--color-bg-card)] border-[var(--color-border-default)] shadow-[var(--card-shadow)]'
          : 'bg-[var(--color-bg-card-secondary)]/60 border-[var(--color-border-subtle)] opacity-85 hover:opacity-100'
      }`}
    >
      <div className="flex">
        {/* Abstract currency-note-inspired tinted edge strip (no realistic artwork) */}
        <div
          aria-hidden="true"
          className="w-1.5 shrink-0"
          style={{
            backgroundColor: totalCount > 0 ? config.swatchHex : 'var(--color-border-default)',
            opacity: totalCount > 0 ? 0.9 : 0.45,
          }}
        />

        <div className="flex-1 p-3.5 sm:p-4 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between gap-3">
            {/* Left: Abstract Denomination Emblem & Name */}
            <div className="flex items-center gap-3 min-w-0">
              {config.type === 'coin' ? (
                <div
                  className="w-12 h-12 rounded-full border-2 flex flex-col items-center justify-center shrink-0 tabular-nums"
                  style={{
                    backgroundColor: `${config.swatchHex}1a`,
                    borderColor: `${config.swatchHex}66`,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <span className="font-display text-sm leading-none">₹{config.denomination}</span>
                  <span className="text-[9px] uppercase tracking-wider text-[var(--color-text-muted)] mt-0.5">
                    coin
                  </span>
                </div>
              ) : (
                <div
                  className="w-14 h-10 rounded-lg border flex flex-col items-center justify-center shrink-0 relative overflow-hidden tabular-nums"
                  style={{
                    backgroundColor: `${config.swatchHex}18`,
                    borderColor: `${config.swatchHex}55`,
                    color: 'var(--color-text-primary)',
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-1 rounded-[4px] border border-dashed opacity-35"
                    style={{ borderColor: config.swatchHex }}
                  />
                  <span className="relative font-display text-sm leading-none">
                    ₹{config.denomination}
                  </span>
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                    {config.name}
                  </span>
                  {config.type === 'coin' ? (
                    <Coins className="w-3.5 h-3.5 text-[var(--color-warning)] shrink-0" />
                  ) : (
                    <Banknote className="w-3.5 h-3.5 text-[var(--color-text-dim)] shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] truncate mt-0.5">
                  {config.description || (config.type === 'coin' ? 'Coin series' : 'Currency note')}
                </p>
              </div>
            </div>

            {/* Right: Subtotal & Share */}
            <div className="text-right shrink-0">
              <div className="font-display text-base sm:text-lg text-[var(--color-text-primary)] tabular-nums leading-tight">
                {formatRupee(subtotal)}
              </div>
              <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums mt-0.5">
                {maskNum(totalCount)} {config.type === 'coin' ? (totalCount === 1 ? 'coin' : 'coins') : (totalCount === 1 ? 'piece' : 'pieces')}
                {totalCount > 0 ? ` · ${sharePct.toFixed(0)}%` : ''}
              </div>
            </div>
          </div>

          {/* Share Meter Hairline */}
          {totalCount > 0 && (
            <div className="w-full h-1 rounded-full bg-[var(--color-bg-subtle)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(2, sharePct)}%`,
                  backgroundColor: config.swatchHex,
                }}
              />
            </div>
          )}

          {/* Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {isEditable ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Decrease ${config.name}`}
                  onClick={() => handleDelta(-1)}
                  disabled={totalCount <= 0}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 transition-all cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  aria-label={`${config.name} count`}
                  value={isPrivate ? '' : totalCount}
                  placeholder={isPrivate ? '••' : '0'}
                  disabled={isPrivate}
                  onChange={(e) => handleDirectInput(e.target.value)}
                  className="w-16 min-h-[40px] text-center rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
                />
                <button
                  type="button"
                  aria-label={`Increase ${config.name}`}
                  onClick={() => handleDelta(1)}
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-accent-primary-soft)] hover:opacity-90 border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelta(5)}
                  className="min-h-[40px] px-2.5 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-xs font-semibold tabular-nums active:scale-95 transition-all cursor-pointer"
                >
                  +5
                </button>
              </div>
            ) : (
              <div className="text-[11px] text-[var(--color-text-dim)] tabular-nums">
                {config.hasOldNewVariants
                  ? `Old: ${maskNum(oldCount)} · New: ${maskNum(newCount)}`
                  : `Unit: ₹${config.denomination}`}
              </div>
            )}

            {config.hasOldNewVariants && (
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold text-[var(--color-accent-primary-hover)] hover:bg-[var(--color-accent-primary-soft)] inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>{isExpanded ? 'Hide Split' : 'Old / New Split'}</span>
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {/* Expandable Old / New Variant Split */}
          {config.hasOldNewVariants && isExpanded && (
            <div className="pt-2.5 mt-1 border-t border-[var(--color-divider)] grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Old variant */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--color-text-secondary)] truncate">
                    {config.oldLabel || 'Old Series'}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                    {formatRupee(oldCount * denomination.denomination)}
                  </div>
                </div>
                {isEditable ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease old ${config.name}`}
                      onClick={() => emitUpdate(oldCount - 1, newCount)}
                      disabled={oldCount <= 0}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`Old ${config.name} count`}
                      value={isPrivate ? '' : oldCount}
                      placeholder={isPrivate ? '••' : '0'}
                      disabled={isPrivate}
                      onChange={(e) =>
                        emitUpdate(parseInt(e.target.value, 10) || 0, newCount)
                      }
                      className="w-12 min-h-[36px] text-center rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
                    />
                    <button
                      type="button"
                      aria-label={`Increase old ${config.name}`}
                      onClick={() => emitUpdate(oldCount + 1, newCount)}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold tabular-nums text-[var(--color-text-primary)]">
                    × {maskNum(oldCount)}
                  </span>
                )}
              </div>

              {/* New variant */}
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[var(--color-text-secondary)] truncate">
                    {config.newLabel || 'New Series'}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                    {formatRupee(newCount * denomination.denomination)}
                  </div>
                </div>
                {isEditable ? (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease new ${config.name}`}
                      onClick={() => emitUpdate(oldCount, newCount - 1)}
                      disabled={newCount <= 0}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`New ${config.name} count`}
                      value={isPrivate ? '' : newCount}
                      placeholder={isPrivate ? '••' : '0'}
                      disabled={isPrivate}
                      onChange={(e) =>
                        emitUpdate(oldCount, parseInt(e.target.value, 10) || 0)
                      }
                      className="w-12 min-h-[36px] text-center rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
                    />
                    <button
                      type="button"
                      aria-label={`Increase new ${config.name}`}
                      onClick={() => emitUpdate(oldCount, newCount + 1)}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs font-semibold tabular-nums text-[var(--color-text-primary)]">
                    × {maskNum(newCount)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
