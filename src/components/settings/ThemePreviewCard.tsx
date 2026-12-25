import React from 'react';
import { ArrowDownRight, ArrowUpRight, Home, Wallet } from 'lucide-react';
import {
  AppearancePreferences,
  THEME_REGISTRY,
  buildThemeCssVariables,
  getThemeDefinition,
} from '../../services/themeEngine';
import { formatRupee } from '../../utils/formatters';

interface ThemePreviewCardProps {
  preferences: AppearancePreferences;
  systemPreference?: 'dark' | 'light';
}

/**
 * Lightweight live preview rendered strictly from illustrative in-memory data.
 * Never reads from or writes to IndexedDB, accounting services, snapshots, or backups.
 */
export const ThemePreviewCard: React.FC<ThemePreviewCardProps> = ({
  preferences,
  systemPreference = 'dark',
}) => {
  const themeDef = getThemeDefinition(preferences.themeId, systemPreference);
  const vars = buildThemeCssVariables(preferences, systemPreference);

  const sampleVars: React.CSSProperties = {};
  for (const [k, v] of Object.entries(vars)) {
    (sampleVars as Record<string, string>)[k] = v;
  }

  const fmt = (amount: number, opts?: { showSign?: boolean }) =>
    formatRupee(amount, {
      numberingSystem: preferences.numberingSystem,
      compact: preferences.numberDisplayMode === 'compact',
      decimals: preferences.numberDecimals,
      showSign: opts?.showSign,
      maskIfPrivate: preferences.privacyMode,
    });

  // Synthetic preview series (never persisted or aggregated)
  const bars = [38, 52, 46, 68, 60, 82];

  const cardRadiusStyle =
    preferences.cardRadius === 'sharp'
      ? '8px'
      : preferences.cardRadius === 'soft'
      ? '22px'
      : '16px';

  const cardBorder =
    preferences.cardStyle === 'flat'
      ? '1px solid transparent'
      : preferences.cardStyle === 'outlined'
      ? '1px solid var(--color-border-strong)'
      : '1px solid var(--color-border-card)';

  const cardBg =
    preferences.cardStyle === 'gradient'
      ? 'var(--gradient-surface)'
      : 'var(--color-bg-card)';

  const cardShadow =
    preferences.cardStyle === 'elevated' ? 'var(--card-shadow)' : 'none';

  const densityPad =
    preferences.density === 'compact'
      ? '10px'
      : preferences.density === 'spacious'
      ? '18px'
      : '14px';

  return (
    <div
      id="appearance-live-preview"
      data-preview-theme={themeDef.id}
      data-effect-intensity={preferences.effectIntensity}
      style={{
        ...sampleVars,
        backgroundColor: 'var(--color-bg-base)',
        backgroundImage:
          preferences.effectIntensity === 'minimal' ? undefined : 'var(--mesh-gradient)',
        color: 'var(--color-text-primary)',
        borderColor: 'var(--color-border-default)',
        fontFamily: 'var(--font-sans)',
      }}
      className="rounded-2xl border overflow-hidden transition-colors"
    >
      {/* Explicit non-real data banner */}
      <div
        className="flex items-center justify-between gap-2 px-3 py-1.5 border-b text-[10px] font-medium"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span>Live Preview · {themeDef.name}</span>
        <span>Preview data (illustrative only)</span>
      </div>

      <div className="space-y-2.5" style={{ padding: densityPad }}>
        {/* Hero strip */}
        <div
          style={{
            background: 'var(--gradient-hero)',
            border: '1px solid var(--color-border-default)',
            borderRadius: cardRadiusStyle,
            padding: densityPad,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-medium" style={{ color: 'var(--color-text-muted)' }}>
                Sample Net Worth
              </p>
              <p
                className="text-lg font-bold tabular-nums leading-tight mt-0.5"
                style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
              >
                {fmt(1245000)}
              </p>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="px-2.5 py-1.5 text-[11px] font-semibold"
              style={{
                background: 'var(--gradient-cta)',
                color: 'var(--color-accent-contrast, #ffffff)',
                borderRadius: 'var(--radius-control)',
              }}
            >
              Quick Update
            </button>
          </div>
        </div>

        {/* Account + Income / Expense tiles */}
        <div className="grid grid-cols-2 gap-2">
          <div
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadiusStyle,
              boxShadow: cardShadow,
              padding: densityPad,
            }}
          >
            <div className="flex items-center gap-1.5 text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
              <Wallet className="w-3 h-3" style={{ color: 'var(--color-accent-primary)' }} />
              <span>Primary Bank</span>
            </div>
            <p className="text-xs font-bold tabular-nums mt-1" style={{ color: 'var(--color-text-primary)' }}>
              {fmt(248500)}
            </p>
          </div>

          <div
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadiusStyle,
              boxShadow: cardShadow,
              padding: densityPad,
            }}
            className="space-y-1"
          >
            <div className="flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--color-positive)' }}>
                <ArrowUpRight className="w-3 h-3" />
                In
              </span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--color-positive)' }}>
                {fmt(85000, { showSign: true })}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--color-negative)' }}>
                <ArrowDownRight className="w-3 h-3" />
                Out
              </span>
              <span className="font-semibold tabular-nums" style={{ color: 'var(--color-negative)' }}>
                {fmt(-32400)}
              </span>
            </div>
          </div>
        </div>

        {/* Mini Chart + Navigation Item */}
        <div className="flex items-end justify-between gap-3">
          <div
            className="flex-1 flex items-end gap-1.5 h-11 px-2.5 pt-2 pb-1.5"
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadiusStyle,
              backgroundImage: preferences.showChartGrid
                ? 'linear-gradient(to top, var(--chart-grid) 1px, transparent 1px)'
                : undefined,
              backgroundSize: '100% 14px',
            }}
            aria-hidden="true"
          >
            {bars.map((pct, i) => (
              <span
                key={i}
                className="flex-1 rounded-t-sm"
                style={{
                  height: `${pct}%`,
                  backgroundColor:
                    i === bars.length - 1 ? 'var(--chart-1)' : i % 2 === 0 ? 'var(--chart-2)' : 'var(--chart-5)',
                  opacity: preferences.privacyMode ? 0.35 : 0.9,
                }}
              />
            ))}
          </div>

          <div
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold shrink-0"
            style={{
              backgroundColor: 'var(--color-accent-primary-soft)',
              color: 'var(--color-accent-primary-hover)',
              border: '1px solid var(--color-info-border)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const THEME_SWATCH_MAP = THEME_REGISTRY;
