import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  RotateCcw,
} from 'lucide-react';
import { useFinancialData } from '../../context/FinancialDataContext';
import {
  ALL_DASHBOARD_CARDS,
  DASHBOARD_PRESETS,
  DEFAULT_DASHBOARD_ORDER,
  getCardDefinition,
  getResolvedDashboardLayout,
} from '../../services/dashboardConfig';
import { DashboardCardId, DashboardPresetKey } from '../../types';
import { cn } from '../../utils/cn';

interface DashboardComposerPanelProps {
  onSuccessToast?: (msg: string) => void;
  onSaved?: () => void;
}

/**
 * V3 Editorial Dashboard Composer.
 * Preserves all 20 canonical Home cards, 4 layout presets, drag-and-drop reordering,
 * accessible Move Up / Move Down buttons, visibility toggles, and Dashboard-only Reset.
 */
export const DashboardComposerPanel: React.FC<DashboardComposerPanelProps> = ({
  onSuccessToast,
  onSaved,
}) => {
  const { settings, updateUserSettings } = useFinancialData();

  const [cardOrder, setCardOrder] = useState<DashboardCardId[]>([]);
  const [hiddenCards, setHiddenCards] = useState<Set<DashboardCardId>>(new Set());
  const [activePreset, setActivePreset] = useState<DashboardPresetKey>('balanced');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    const resolved = getResolvedDashboardLayout(settings);
    setCardOrder(resolved.cardOrder);
    setHiddenCards(resolved.hiddenCards);
    setActivePreset(resolved.preset);
  }, [settings]);

  const visibleCount = cardOrder.filter((id) => !hiddenCards.has(id)).length;

  const handleToggleCard = (id: DashboardCardId) => {
    setHiddenCards((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        const remaining = cardOrder.filter((c) => !next.has(c)).length;
        if (remaining <= 1) {
          onSuccessToast?.('At least 1 card must remain visible on Home');
          return prev;
        }
        next.add(id);
      }
      return next;
    });
    setActivePreset('custom');
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cardOrder.length) return;
    setCardOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setActivePreset('custom');
  };

  const handleApplyPreset = (presetKey: DashboardPresetKey) => {
    const preset = DASHBOARD_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    const mergedOrder: DashboardCardId[] = [...preset.cardOrder];
    for (const card of ALL_DASHBOARD_CARDS) {
      if (!mergedOrder.includes(card.id)) mergedOrder.push(card.id);
    }
    setCardOrder(mergedOrder);
    setHiddenCards(new Set(preset.hiddenCards));
    setActivePreset(preset.key);
  };

  const handleDrop = (targetIndex: number) => {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }
    setCardOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(draggedIndex, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    setActivePreset('custom');
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateUserSettings({
        dashboardCardOrder: [...cardOrder],
        hiddenDashboardCards: Array.from(hiddenCards),
        dashboardPreset: activePreset,
      });
      onSuccessToast?.('✓ Home layout saved');
      onSaved?.();
    } catch {
      onSuccessToast?.('Failed to save dashboard layout');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetDashboard = async () => {
    setIsSaving(true);
    try {
      setCardOrder([...DEFAULT_DASHBOARD_ORDER]);
      setHiddenCards(new Set());
      setActivePreset('balanced');
      await updateUserSettings({
        dashboardCardOrder: [...DEFAULT_DASHBOARD_ORDER],
        hiddenDashboardCards: [],
        dashboardPreset: 'balanced',
      });
      setConfirmReset(false);
      onSuccessToast?.('✓ Dashboard arrangement reset to Balanced defaults');
    } catch {
      onSuccessToast?.('Failed to reset dashboard layout');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div id="dashboard-composer-panel" data-ui-v2="" className="space-y-6">
      {/* Mini Live Order Strip */}
      <div className="p-4 rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold font-heading text-[var(--color-text-primary)]">
            Home Sequence Preview
          </span>
          <span className="text-[11px] text-[var(--color-text-muted)] tabular-nums">
            {visibleCount} of {ALL_DASHBOARD_CARDS.length} sections visible
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {cardOrder
            .filter((id) => !hiddenCards.has(id))
            .slice(0, 8)
            .map((id, idx) => {
              const def = getCardDefinition(id);
              return (
                <span
                  key={id}
                  className="text-[10px] px-2 py-1 rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] tabular-nums"
                >
                  {idx + 1}. {def?.title?.split(' ')[0] || id}
                </span>
              );
            })}
          {visibleCount > 8 && (
            <span className="text-[10px] px-2 py-1 text-[var(--color-text-muted)] tabular-nums">
              +{visibleCount - 8} more
            </span>
          )}
        </div>
      </div>

      {/* 4 Canonical Layout Presets */}
      <div className="space-y-2.5">
        <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
          Dashboard Presets
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {DASHBOARD_PRESETS.map((preset) => {
            const isSelected = activePreset === preset.key;
            return (
              <button
                key={preset.key}
                id={`dashboard-preset-${preset.key}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleApplyPreset(preset.key)}
                className={cn(
                  'text-left p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[52px]',
                  isSelected
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                    {preset.label}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 leading-snug">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Reorderable 20-Card Editorial List */}
      <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
              Arrange &amp; Toggle All {ALL_DASHBOARD_CARDS.length} Home Cards
            </h4>
            <p className="text-xs text-[var(--color-text-muted)]">
              Drag handles or use Move Up / Down buttons. Hidden cards remain intact and can be re-enabled anytime.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          {cardOrder.map((id, index) => {
            const def = getCardDefinition(id);
            const isHidden = hiddenCards.has(id);
            const isDragOver = dragOverIndex === index && draggedIndex !== index;
            if (!def) return null;

            return (
              <div
                key={id}
                draggable
                onDragStart={() => setDraggedIndex(index)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverIndex(index);
                }}
                onDragLeave={() => setDragOverIndex(null)}
                onDrop={() => handleDrop(index)}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                }}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2.5 min-h-[58px] transition-colors',
                  isHidden && 'opacity-55',
                  isDragOver && 'bg-[var(--color-accent-primary-soft)]'
                )}
              >
                <span
                  aria-hidden="true"
                  className="text-[var(--color-text-dim)] cursor-grab active:cursor-grabbing shrink-0"
                >
                  <GripVertical className="w-4 h-4" />
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[var(--color-text-primary)] truncate">
                      {def.title}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-dim)] hidden sm:inline shrink-0 capitalize">
                      {def.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--color-text-muted)] line-clamp-1">
                    {def.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    aria-label={`Move ${def.title} up`}
                    onClick={() => handleMove(index, -1)}
                    className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={index === cardOrder.length - 1}
                    aria-label={`Move ${def.title} down`}
                    onClick={() => handleMove(index, 1)}
                    className="w-9 h-9 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-30 cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={isHidden ? `Show ${def.title}` : `Hide ${def.title}`}
                    aria-pressed={!isHidden}
                    onClick={() => handleToggleCard(id)}
                    className={cn(
                      'w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors',
                      isHidden
                        ? 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-dim)]'
                        : 'border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)]'
                    )}
                  >
                    {isHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Save + Dashboard-Only Reset */}
      <div className="pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
        {!confirmReset ? (
          <button
            id="dashboard-reset-btn"
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Dashboard Only</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="dashboard-reset-confirm-btn"
              type="button"
              onClick={() => void handleResetDashboard()}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}

        <button
          id="dashboard-save-layout-btn"
          type="button"
          disabled={isSaving}
          onClick={() => void handleSave()}
          className="min-h-[44px] px-5 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
        >
          <Check className="w-4 h-4" />
          <span>{isSaving ? 'Saving…' : 'Save Home Layout'}</span>
        </button>
      </div>
    </div>
  );
};
