import React from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import {
  ALL_ANALYTICS_SECTIONS,
  DASHBOARD_PRESETS,
  DEFAULT_CF02_PREFS,
  type AnalyticsSectionId,
  type Cf02AnalyticsPreferences,
} from '../../../services/cashflowIntelligenceService';
import { cn } from '../../../utils/cn';

interface Cf02CustomizationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  prefs: Cf02AnalyticsPreferences;
  onChange: (next: Cf02AnalyticsPreferences) => void;
}

export const Cf02CustomizationDrawer: React.FC<Cf02CustomizationDrawerProps> = ({
  isOpen,
  onClose,
  prefs,
  onChange,
}) => {
  const toggleHidden = (id: AnalyticsSectionId) => {
    const isHidden = prefs.hiddenSections.includes(id);
    const hiddenSections = isHidden
      ? prefs.hiddenSections.filter((s) => s !== id)
      : [...prefs.hiddenSections, id];
    onChange({ ...prefs, hiddenSections, activePreset: 'custom' });
  };

  const toggleCollapsed = (id: AnalyticsSectionId) => {
    const isCollapsed = prefs.collapsedSections.includes(id);
    const collapsedSections = isCollapsed
      ? prefs.collapsedSections.filter((s) => s !== id)
      : [...prefs.collapsedSections, id];
    onChange({ ...prefs, collapsedSections, activePreset: 'custom' });
  };

  const moveSection = (id: AnalyticsSectionId, dir: -1 | 1) => {
    const idx = prefs.sectionOrder.indexOf(id);
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= prefs.sectionOrder.length) return;
    const nextOrder = [...prefs.sectionOrder];
    const [item] = nextOrder.splice(idx, 1);
    nextOrder.splice(target, 0, item);
    onChange({ ...prefs, sectionOrder: nextOrder, activePreset: 'custom' });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Customize Cashflow Dashboard"
      subtitle="Reorder, show/hide, collapse sections or pick a curated layout preset"
      maxWidth="max-w-lg"
      id="cf02-customize-modal"
    >
      <div className="space-y-4 pt-1">
        {/* Presets */}
        <div className="space-y-2">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Layout Presets
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DASHBOARD_PRESETS.map((preset) => {
              const active = prefs.activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  id={`cf02-preset-${preset.id}`}
                  onClick={() => onChange({ ...prefs, ...preset.patch })}
                  className={cn(
                    'p-2.5 rounded-[var(--radius-control)] border text-left transition-colors cursor-pointer space-y-0.5',
                    active
                      ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-strong)]'
                      : 'bg-[var(--color-bg-surface)] border-[var(--color-border-subtle)] hover:bg-[var(--color-bg-hover)]'
                  )}
                >
                  <div className="text-xs font-semibold text-[var(--color-text-primary)]">{preset.label}</div>
                  <div className="text-[10.5px] text-[var(--color-text-muted)] leading-snug">{preset.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Density & Chart Type */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Density
            </div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              {(['compact', 'detailed'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChange({ ...prefs, density: d, activePreset: 'custom' })}
                  className={cn(
                    'py-1.5 rounded-[calc(var(--radius-control)-2px)] text-[11px] font-semibold capitalize cursor-pointer',
                    prefs.density === d
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              Net Trend Chart
            </div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--radius-control)] bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]">
              {(['area', 'line'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onChange({ ...prefs, trendChartType: t, activePreset: 'custom' })}
                  className={cn(
                    'py-1.5 rounded-[calc(var(--radius-control)-2px)] text-[11px] font-semibold capitalize cursor-pointer',
                    prefs.trendChartType === t
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Section Order & Visibility */}
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Sections ({prefs.sectionOrder.length - prefs.hiddenSections.length} visible)
          </div>
          <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
            {prefs.sectionOrder.map((id, idx) => {
              const meta = ALL_ANALYTICS_SECTIONS.find((s) => s.id === id);
              if (!meta) return null;
              const hidden = prefs.hiddenSections.includes(id);
              const collapsed = prefs.collapsedSections.includes(id);
              return (
                <div
                  key={id}
                  className="px-2.5 py-2 rounded-[var(--radius-control)] bg-[var(--color-bg-surface)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className={cn('font-semibold truncate', hidden ? 'text-[var(--color-text-dim)] line-through' : 'text-[var(--color-text-primary)]')}>
                      {meta.label}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => moveSection(id, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${meta.label} up`}
                      className="w-7 h-7 rounded bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(id, 1)}
                      disabled={idx === prefs.sectionOrder.length - 1}
                      aria-label={`Move ${meta.label} down`}
                      className="w-7 h-7 rounded bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleCollapsed(id)}
                      className="px-2 h-7 rounded bg-[var(--color-bg-subtle)] text-[10px] font-semibold text-[var(--color-text-secondary)] cursor-pointer"
                    >
                      {collapsed ? 'Expand' : 'Fold'}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleHidden(id)}
                      aria-label={hidden ? `Show ${meta.label}` : `Hide ${meta.label}`}
                      className={cn(
                        'w-7 h-7 rounded flex items-center justify-center cursor-pointer',
                        hidden
                          ? 'bg-[var(--color-bg-subtle)] text-[var(--color-text-dim)]'
                          : 'bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary)]'
                      )}
                    >
                      {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--color-divider)]">
          <button
            type="button"
            onClick={() =>
              onChange({
                ...DEFAULT_CF02_PREFS,
                sectionOrder: [...DEFAULT_CF02_PREFS.sectionOrder],
                hiddenSections: [],
                collapsedSections: [],
              })
            }
            className="text-xs font-semibold text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Defaults</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="af-btn-primary px-4 min-h-[38px] rounded-[var(--radius-control)] text-xs font-semibold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
};
