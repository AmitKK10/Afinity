import React, { useState, useEffect, useMemo } from 'react';
import {
  Banknote,
  Coins,
  Check,
  RotateCcw,
  Layers,
  Plus,
  Minus,
  Trash2,
  AlertCircle,
  List,
  LayoutGrid,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CashDenomination } from '../../types';
import { formatRupee, formatExactRupee, getGlobalDisplayPreferences } from '../../utils/formatters';
import {
  STANDARD_DENOMINATIONS_LIST,
  DENOMINATION_CONFIGS_MAP,
  getDenominationKey,
} from './DenominationRow';
import { useFinancialData } from '../../context/FinancialDataContext';

interface CashDenominationEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  vaultId?: string;
  onSuccess?: (message: string) => void;
}

type DenomMapState = Record<string, { count: number; oldCount: number; newCount: number }>;

export const CashDenominationEditorModal: React.FC<CashDenominationEditorModalProps> = ({
  isOpen,
  onClose,
  vaultId,
  onSuccess,
}) => {
  const { cashHoldings, updateCashDenominations } = useFinancialData();
  const isPrivate = getGlobalDisplayPreferences().privacyMode;

  const [selectedVaultId, setSelectedVaultId] = useState<string>(vaultId || '');
  const [isDetailedVariantMode, setIsDetailedVariantMode] = useState<boolean>(true);
  const [isCompactMode, setIsCompactMode] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'notes' | 'coins'>('all');

  const activeVaults = useMemo(
    () => cashHoldings.filter((c) => c.status === 'active'),
    [cashHoldings]
  );
  const targetVault = useMemo(
    () => activeVaults.find((v) => v.id === selectedVaultId) || activeVaults[0] || null,
    [activeVaults, selectedVaultId]
  );

  const [denomState, setDenomState] = useState<DenomMapState>({});
  const [initialSnapshot, setInitialSnapshot] = useState<string>('');

  useEffect(() => {
    if (!isOpen) return;
    setSaveError(null);
    if (vaultId) {
      setSelectedVaultId(vaultId);
    } else if (
      activeVaults.length > 0 &&
      (!selectedVaultId || !activeVaults.some((v) => v.id === selectedVaultId))
    ) {
      setSelectedVaultId(activeVaults[0].id);
    }
  }, [isOpen, vaultId, activeVaults.length, selectedVaultId]);

  useEffect(() => {
    if (!isOpen) return;
    const initial: DenomMapState = {};

    STANDARD_DENOMINATIONS_LIST.forEach((config) => {
      const found = targetVault?.denominations?.find(
        (x) => getDenominationKey(x) === config.key
      );

      if (found) {
        const o = Number(found.oldCount || 0);
        const explicitSum = o + Number(found.newCount || 0);
        const total = Number(found.count !== undefined ? found.count : explicitSum);
        const n = Number(
          found.newCount !== undefined && found.newCount > 0
            ? found.newCount
            : Math.max(0, total - o)
        );
        initial[config.key] = {
          count: total,
          oldCount: o,
          newCount: n,
        };
      } else {
        initial[config.key] = { count: 0, oldCount: 0, newCount: 0 };
      }
    });

    setDenomState(initial);
    setInitialSnapshot(JSON.stringify(initial));
  }, [isOpen, targetVault?.id, targetVault?.updatedAt, targetVault?.lastUpdated]);

  // Derived real-time calculations
  const { totalCash, totalNotes, totalCoins } = useMemo(() => {
    let cashSum = 0;
    let notesSum = 0;
    let coinsSum = 0;

    STANDARD_DENOMINATIONS_LIST.forEach((config) => {
      const item = denomState[config.key];
      if (!item) return;
      const count = item.count;
      cashSum += config.denomination * count;

      if (config.type === 'coin') {
        coinsSum += count;
      } else if (config.type === 'both') {
        notesSum += item.oldCount;
        coinsSum += item.newCount;
      } else {
        notesSum += count;
      }
    });

    return { totalCash: cashSum, totalNotes: notesSum, totalCoins: coinsSum };
  }, [denomState]);

  const previousBalance = Number(targetVault?.balance || 0);
  const balanceDelta = totalCash - previousBalance;
  const hasUnsavedChanges =
    initialSnapshot !== '' && JSON.stringify(denomState) !== initialSnapshot;

  const handleUpdateCount = (key: string, delta: number) => {
    const config = DENOMINATION_CONFIGS_MAP[key];
    if (!config) return;

    setDenomState((prev) => {
      const current = prev[key] || { count: 0, oldCount: 0, newCount: 0 };
      const nextTotal = Math.max(0, current.count + delta);

      if (config.hasOldNewVariants) {
        const nextNew = Math.max(0, current.newCount + delta);
        return {
          ...prev,
          [key]: {
            oldCount: current.oldCount,
            newCount: nextNew,
            count: current.oldCount + nextNew,
          },
        };
      }

      return {
        ...prev,
        [key]: {
          oldCount: 0,
          newCount: nextTotal,
          count: nextTotal,
        },
      };
    });
  };

  const handleSetExact = (key: string, val: number) => {
    const clean = Math.max(0, Math.floor(val));
    const config = DENOMINATION_CONFIGS_MAP[key];
    if (!config) return;

    setDenomState((prev) => {
      const current = prev[key] || { count: 0, oldCount: 0, newCount: 0 };
      if (config.hasOldNewVariants) {
        const remainingNew = clean - current.oldCount >= 0 ? clean - current.oldCount : clean;
        const finalOld = clean - current.oldCount >= 0 ? current.oldCount : 0;
        return {
          ...prev,
          [key]: {
            oldCount: finalOld,
            newCount: remainingNew,
            count: clean,
          },
        };
      }

      return {
        ...prev,
        [key]: {
          oldCount: 0,
          newCount: clean,
          count: clean,
        },
      };
    });
  };

  const handleUpdateVariant = (key: string, variant: 'old' | 'new', val: number) => {
    const clean = Math.max(0, Math.floor(val));
    setDenomState((prev) => {
      const current = prev[key] || { count: 0, oldCount: 0, newCount: 0 };
      const nextOld = variant === 'old' ? clean : current.oldCount;
      const nextNew = variant === 'new' ? clean : current.newCount;
      return {
        ...prev,
        [key]: {
          oldCount: nextOld,
          newCount: nextNew,
          count: nextOld + nextNew,
        },
      };
    });
  };

  const handleClearAll = () => {
    const cleared: DenomMapState = {};
    STANDARD_DENOMINATIONS_LIST.forEach((config) => {
      cleared[config.key] = { count: 0, oldCount: 0, newCount: 0 };
    });
    setDenomState(cleared);
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      const payload: CashDenomination[] = STANDARD_DENOMINATIONS_LIST.map((config) => {
        const item = denomState[config.key] || { count: 0, oldCount: 0, newCount: 0 };
        const count = Math.max(0, Number(item.count || 0));
        const oldCount = Math.max(0, Number(item.oldCount || 0));
        const newCount = Math.max(0, Number(item.newCount || 0));
        return {
          denomination: config.denomination,
          count,
          oldCount,
          newCount,
          type: config.type,
          variantKey: config.key,
        };
      });

      const vaultIdToUpdate = targetVault?.id || selectedVaultId || (activeVaults[0]?.id ?? '');
      await updateCashDenominations(vaultIdToUpdate, payload);

      const targetVaultName = targetVault?.name || 'Physical Cash Vault';
      onSuccess?.(
        `✓ Cash denominations saved for ${targetVaultName} (Total: ${formatRupee(totalCash)})`
      );
      onClose();
    } catch (err: any) {
      console.error('Failed to save cash denominations:', err);
      setSaveError(
        err?.message || 'Failed to save cash denominations to vault. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const visibleDenominations = useMemo(() => {
    if (activeTab === 'notes') {
      return STANDARD_DENOMINATIONS_LIST.filter((c) => c.type === 'note' || c.type === 'both');
    }
    if (activeTab === 'coins') {
      return STANDARD_DENOMINATIONS_LIST.filter((c) => c.type === 'coin' || c.type === 'both');
    }
    return STANDARD_DENOMINATIONS_LIST;
  }, [activeTab]);

  // Display exact counted figures in the active counting studio unless global privacy is enforced
  const formatStudioAmount = (val: number, opts?: { showSign?: boolean }) =>
    isPrivate ? formatRupee(val, opts) : formatExactRupee(val, opts);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Cash Denomination Studio"
      subtitle="Count physical notes and coins — nothing is saved until you confirm"
      size="xl"
    >
      <div id="cash-denomination-studio" data-ui-v2="" className="space-y-4">
        {/* Sticky Live Total & Reconciliation Header */}
        <div className="sticky top-0 z-20 -mx-1 px-3.5 py-3 rounded-2xl bg-[var(--color-bg-elevated)] border border-[var(--color-border-strong)] shadow-[var(--card-shadow-elevated)] space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-dim)]">
                  Total Counted
                </span>
                {hasUnsavedChanges && (
                  <span
                    id="studio-unsaved-indicator"
                    className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-warning)]"
                  >
                    · Unsaved changes
                  </span>
                )}
              </div>
              <div
                id="studio-live-total"
                className="font-display text-2xl sm:text-3xl text-[var(--color-text-primary)] tabular-nums leading-tight"
              >
                {formatStudioAmount(totalCash)}
              </div>
            </div>

            {/* Notes / Coins Unit Totals */}
            <div className="flex items-center gap-3 text-[11px] text-[var(--color-text-muted)] tabular-nums pt-0.5">
              <span className="inline-flex items-center gap-1">
                <Banknote className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                {isPrivate ? '••' : totalNotes.toLocaleString('en-IN')} notes
              </span>
              <span className="inline-flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-[var(--color-warning)]" />
                {isPrivate ? '••' : totalCoins.toLocaleString('en-IN')} coins
              </span>
            </div>
          </div>

          {/* Previous vs Difference Strip */}
          <div className="pt-2 border-t border-[var(--color-divider)] flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
            <span className="text-[var(--color-text-muted)]">
              Previous:{' '}
              <strong className="text-[var(--color-text-secondary)]">
                {formatStudioAmount(previousBalance)}
              </strong>
            </span>
            <span
              className={`font-semibold ${
                balanceDelta > 0
                  ? 'text-[var(--color-positive)]'
                  : balanceDelta < 0
                  ? 'text-[var(--color-negative)]'
                  : 'text-[var(--color-text-dim)]'
              }`}
            >
              Diff: {balanceDelta === 0 ? formatStudioAmount(0) : formatStudioAmount(balanceDelta, { showSign: true })}
            </span>
          </div>
        </div>

        {/* Error Banner */}
        {saveError && (
          <div className="p-3 rounded-xl bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* Vault Picker (when multiple vaults exist) */}
        {activeVaults.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {activeVaults.map((v) => {
              const selected = (targetVault?.id || selectedVaultId) === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVaultId(v.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition-all cursor-pointer ${
                    selected
                      ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                      : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-muted)] border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {v.displayName || v.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Controls Bar: Filter Tabs + Compact Mode + Old/New Toggle + Clear */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
            {([
              { id: 'all', label: 'All (12)' },
              { id: 'notes', label: 'Notes' },
              { id: 'coins', label: 'Coins' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)] shadow-sm'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              id="btn-studio-compact-toggle"
              onClick={() => setIsCompactMode((p) => !p)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 transition-all cursor-pointer ${
                isCompactMode
                  ? 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] border-[var(--color-border-highlight)]'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
              }`}
            >
              {isCompactMode ? <LayoutGrid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
              <span>{isCompactMode ? 'Detailed' : 'Compact Fast-Count'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDetailedVariantMode((p) => !p)}
              className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 transition-all cursor-pointer ${
                isDetailedVariantMode
                  ? 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-border)]'
                  : 'bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] border-[var(--color-border-subtle)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Old / New</span>
            </button>

            <button
              type="button"
              id="btn-studio-clear-all"
              onClick={handleClearAll}
              className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold bg-[var(--color-negative-soft)] border border-[var(--color-negative-border)] text-[var(--color-negative)] inline-flex items-center gap-1 hover:opacity-90 transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </button>
          </div>
        </div>

        {/* Denomination Counting Rows */}
        {isCompactMode ? (
          <div className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] divide-y divide-[var(--color-divider)] overflow-hidden">
            {visibleDenominations.map((config) => {
              const state = denomState[config.key] || { count: 0, oldCount: 0, newCount: 0 };
              const sub = config.denomination * state.count;
              return (
                <div
                  key={config.key}
                  className="flex items-center justify-between gap-2 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-11 h-7 rounded-md border flex items-center justify-center font-display text-xs shrink-0 tabular-nums"
                      style={{
                        backgroundColor: `${config.swatchHex}1c`,
                        borderColor: `${config.swatchHex}55`,
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      ₹{config.denomination}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                        {config.type === 'coin' ? 'Coin' : config.type === 'both' ? 'Note/Coin' : 'Note'}
                      </div>
                      <div className="text-[11px] text-[var(--color-text-muted)] tabular-nums truncate">
                        {formatStudioAmount(sub)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label={`Decrease ${config.name}`}
                      onClick={() => handleUpdateCount(config.key, -1)}
                      disabled={state.count <= 0}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      aria-label={`${config.name} count`}
                      value={state.count}
                      onChange={(e) => handleSetExact(config.key, parseInt(e.target.value, 10) || 0)}
                      className="w-14 min-h-[40px] text-center rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
                    />
                    <button
                      type="button"
                      aria-label={`Increase ${config.name}`}
                      onClick={() => handleUpdateCount(config.key, 1)}
                      className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-accent-primary-soft)] border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] flex items-center justify-center active:scale-95 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleUpdateCount(config.key, 10)}
                      className="hidden sm:inline-flex min-h-[40px] px-2.5 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-[11px] font-semibold items-center active:scale-95 cursor-pointer"
                    >
                      +10
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5">
            {visibleDenominations.map((config) => {
              const state = denomState[config.key] || { count: 0, oldCount: 0, newCount: 0 };
              const sub = config.denomination * state.count;
              return (
                <div
                  key={config.key}
                  className="rounded-2xl bg-[var(--color-bg-card)] border border-[var(--color-border-default)] overflow-hidden flex"
                >
                  <div
                    aria-hidden="true"
                    className="w-1.5 shrink-0"
                    style={{
                      backgroundColor: state.count > 0 ? config.swatchHex : 'var(--color-border-subtle)',
                    }}
                  />
                  <div className="flex-1 p-3.5 space-y-2.5 min-w-0">
                    {/* Top Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`flex items-center justify-center shrink-0 border font-display text-sm tabular-nums ${
                            config.type === 'coin'
                              ? 'w-11 h-11 rounded-full border-2'
                              : 'w-13 h-9 rounded-lg'
                          }`}
                          style={{
                            backgroundColor: `${config.swatchHex}1a`,
                            borderColor: `${config.swatchHex}5c`,
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          ₹{config.denomination}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
                            {config.name}
                          </div>
                          <div className="text-[11px] text-[var(--color-text-muted)] truncate">
                            {config.description}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-display text-base text-[var(--color-text-primary)] tabular-nums leading-tight">
                          {formatStudioAmount(sub)}
                        </div>
                        <div className="text-[10px] text-[var(--color-text-dim)] tabular-nums">
                          {isPrivate ? '••' : state.count} × ₹{config.denomination}
                        </div>
                      </div>
                    </div>

                    {/* Stepper + Bundle Quick-Adds */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${config.name}`}
                          onClick={() => handleUpdateCount(config.key, -1)}
                          disabled={state.count <= 0}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 active:scale-95 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          aria-label={`${config.name} count`}
                          value={state.count}
                          onChange={(e) =>
                            handleSetExact(config.key, parseInt(e.target.value, 10) || 0)
                          }
                          className="w-16 min-h-[40px] text-center rounded-xl bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-sm font-semibold tabular-nums focus:outline-none focus:border-[var(--color-border-focus)]"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${config.name}`}
                          onClick={() => handleUpdateCount(config.key, 1)}
                          className="min-w-[40px] min-h-[40px] rounded-xl bg-[var(--color-accent-primary-soft)] hover:opacity-90 border border-[var(--color-border-highlight)] text-[var(--color-accent-primary-hover)] flex items-center justify-center active:scale-95 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {[5, 10, 20, 50, 100].map((bundle) => (
                          <button
                            key={bundle}
                            type="button"
                            onClick={() => handleUpdateCount(config.key, bundle)}
                            className="min-h-[34px] px-2 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[var(--color-text-secondary)] text-[11px] font-semibold tabular-nums active:scale-95 cursor-pointer"
                          >
                            +{bundle}
                          </button>
                        ))}
                        {state.count > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetExact(config.key, 0)}
                            className="min-h-[34px] px-2 rounded-lg text-[11px] font-semibold text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Zero</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Old / New Variant Breakdown */}
                    {isDetailedVariantMode && config.hasOldNewVariants && (
                      <div className="pt-2 border-t border-[var(--color-divider)] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--color-text-muted)] truncate">
                            {config.oldLabel || 'Old Series'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateVariant(config.key, 'old', state.oldCount - 1)
                              }
                              disabled={state.oldCount <= 0}
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              inputMode="numeric"
                              value={state.oldCount}
                              onChange={(e) =>
                                handleUpdateVariant(
                                  config.key,
                                  'old',
                                  parseInt(e.target.value, 10) || 0
                                )
                              }
                              className="w-11 min-h-[34px] text-center rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateVariant(config.key, 'old', state.oldCount + 1)
                              }
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--color-text-muted)] truncate">
                            {config.newLabel || 'New Series'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateVariant(config.key, 'new', state.newCount - 1)
                              }
                              disabled={state.newCount <= 0}
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              inputMode="numeric"
                              value={state.newCount}
                              onChange={(e) =>
                                handleUpdateVariant(
                                  config.key,
                                  'new',
                                  parseInt(e.target.value, 10) || 0
                                )
                              }
                              className="w-11 min-h-[34px] text-center rounded-lg bg-[var(--color-bg-input)] border border-[var(--color-border-default)] text-[var(--color-text-primary)] text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateVariant(config.key, 'new', state.newCount + 1)
                              }
                              className="min-w-[34px] min-h-[34px] rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer Actions */}
        <div className="sticky bottom-0 z-20 -mx-1 px-2 pt-3 pb-1 bg-[var(--color-bg-modal)] border-t border-[var(--color-divider)] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-default)] text-[var(--color-text-secondary)] text-xs font-semibold cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            id="btn-save-denominations"
            onClick={handleSave}
            disabled={isSaving || !targetVault}
            className="min-h-[44px] px-5 rounded-xl bg-[var(--color-accent-primary)] hover:opacity-95 disabled:opacity-45 text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-2 shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>
              {isSaving ? 'Saving Vault...' : `Save Count (${formatStudioAmount(totalCash)})`}
            </span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
