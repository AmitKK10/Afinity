import React from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  LayoutDashboard,
  Plus,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import {
  AppearancePreferences,
  PrimaryNavDestKey,
  buildThemeCssVariables,
  getThemeDefinition,
  sanitizePrimaryNavDestinations,
} from '../../services/themeEngine';
import { formatRupee } from '../../utils/formatters';

interface AtelierLivePreviewProps {
  preferences: AppearancePreferences;
  systemPreference?: 'dark' | 'light';
  isStagedPreview?: boolean;
}

const DOCK_META: Record<PrimaryNavDestKey, { label: string; icon: React.FC<{ className?: string }> }> = {
  home: { label: 'Home', icon: LayoutDashboard },
  accounts: { label: 'Accounts', icon: WalletCards },
  investments: { label: 'Invest', icon: TrendingUp },
  credit: { label: 'Credit', icon: CreditCard },
  cashflow: { label: 'Cashflow', icon: ArrowLeftRight },
};

/**
 * Flagship V3 Live Appearance Preview rendered strictly from synthetic in-memory data.
 * Never reads from or writes to IndexedDB, snapshots, accounting engines, or backups.
 */
export const AtelierLivePreview: React.FC<AtelierLivePreviewProps> = ({
  preferences,
  systemPreference = 'dark',
  isStagedPreview = false,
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

  const bars = [36, 54, 48, 72, 62, 86];
  const cardRadiusStyle =
    preferences.cardRadius === 'sharp'
      ? '8px'
      : preferences.cardRadius === 'soft'
      ? '22px'
      : '15px';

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

  const dockItems = sanitizePrimaryNavDestinations(preferences.primaryNavDestinations);
  const showDockLabels = preferences.showNavLabels !== false && preferences.navigationStyle !== 'compact';
  const navStyle = preferences.navigationStyle || 'floating';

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
      {/* Header explicitly discloses illustrative data */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 border-b text-[10px] font-medium"
        style={{
          backgroundColor: 'var(--color-bg-surface)',
          borderColor: 'var(--color-border-subtle)',
          color: 'var(--color-text-muted)',
        }}
      >
        <span className="font-semibold" style={{ color: 'var(--color-text-primary)' }}>
          {isStagedPreview ? 'Staged Preview · ' : 'Live Preview · '}
          {themeDef.name}
        </span>
        <span>Preview data (illustrative only)</span>
      </div>

      <div className="space-y-2.5" style={{ padding: densityPad }}>
        {/* Sample Net Worth Hero with Primary & Secondary Buttons */}
        <div
          style={{
            background: 'var(--gradient-hero)',
            border: '1px solid var(--color-border-default)',
            borderRadius: cardRadiusStyle,
            padding: densityPad,
          }}
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p
                className="text-[10px] uppercase tracking-[0.14em] font-semibold"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Sample Net Worth
              </p>
              <p
                className="text-xl sm:text-2xl font-semibold tabular-nums leading-tight mt-0.5"
                style={{ fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}
              >
                {fmt(2485600)}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="px-2.5 py-1.5 text-[10px] font-semibold border"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-secondary)',
                  borderColor: 'var(--color-border-default)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Statement
              </span>
              <span
                aria-hidden="true"
                className="px-2.5 py-1.5 text-[10px] font-semibold"
                style={{
                  background: 'var(--gradient-cta)',
                  color: 'var(--color-accent-contrast, #ffffff)',
                  borderRadius: 'var(--radius-control)',
                }}
              >
                Quick Update
              </span>
            </div>
          </div>
        </div>

        {/* Sample Statement Row & Transaction Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadiusStyle,
              boxShadow: cardShadow,
              padding: densityPad,
            }}
            className="space-y-1.5"
          >
            <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--color-text-muted)' }}>
              <span>Monthly Surplus</span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--color-positive)' }}>
                {fmt(52600, { showSign: true })}
              </span>
            </div>
            <div
              className="flex items-center justify-between text-[10px] pt-1.5 border-t"
              style={{ borderColor: 'var(--color-divider)' }}
            >
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-text-secondary)' }}>
                <ArrowUpRight className="w-3 h-3" style={{ color: 'var(--color-positive)' }} />
                Salary credit
              </span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--color-positive)' }}>
                {fmt(85000, { showSign: true })}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--color-text-secondary)' }}>
                <ArrowDownRight className="w-3 h-3" style={{ color: 'var(--color-negative)' }} />
                Dining &amp; home
              </span>
              <span className="tabular-nums font-semibold" style={{ color: 'var(--color-negative)' }}>
                {fmt(-32400)}
              </span>
            </div>
          </div>

          {/* Mini Chart respecting Grid / Legend / Palette */}
          <div
            style={{
              background: cardBg,
              border: cardBorder,
              borderRadius: cardRadiusStyle,
              boxShadow: cardShadow,
              padding: densityPad,
            }}
            className="flex flex-col justify-between gap-2"
            aria-hidden="true"
          >
            <div
              className="flex items-end gap-1.5 h-11 px-1.5 pt-1"
              style={{
                backgroundImage: preferences.showChartGrid
                  ? 'linear-gradient(to top, var(--chart-grid) 1px, transparent 1px)'
                  : undefined,
                backgroundSize: '100% 14px',
              }}
            >
              {bars.map((pct, i) => (
                <span
                  key={i}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${pct}%`,
                    backgroundColor:
                      i === bars.length - 1
                        ? 'var(--chart-1)'
                        : i % 2 === 0
                        ? 'var(--chart-2)'
                        : 'var(--chart-5)',
                    opacity: preferences.privacyMode ? 0.35 : 0.92,
                  }}
                />
              ))}
            </div>
            {preferences.showChartLegend && (
              <div className="flex items-center justify-between text-[9px]" style={{ color: 'var(--color-text-muted)' }}>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-1)' }} />
                  Portfolio
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--chart-2)' }} />
                  Surplus
                </span>
                <span className="capitalize">{preferences.chartPaletteMode}</span>
              </div>
            )}
          </div>
        </div>

        {/* Miniature Asymmetric Navigation Dock Preview */}
        <div
          className="flex items-center gap-1.5 pt-0.5"
          aria-hidden="true"
        >
          <div
            className="flex-1 flex items-center justify-between gap-1 px-2 py-1.5 border"
            style={{
              backgroundColor: 'var(--color-bg-nav)',
              borderColor:
                navStyle === 'classic' ? 'var(--color-border-subtle)' : 'var(--color-border-default)',
              borderRadius:
                navStyle === 'classic' ? '6px' : navStyle === 'compact' ? '999px' : '14px',
              boxShadow: navStyle === 'elevated' ? 'var(--card-shadow-elevated)' : 'none',
            }}
          >
            {dockItems.map((key, idx) => {
              const meta = DOCK_META[key];
              const Icon = meta.icon;
              const isActive = idx === 0;
              return (
                <div
                  key={key}
                  className="flex-1 flex flex-col items-center justify-center py-0.5 px-1 rounded-lg min-w-0"
                  style={{
                    backgroundColor: isActive ? 'var(--color-accent-primary-soft)' : 'transparent',
                    color: isActive ? 'var(--color-accent-primary-hover)' : 'var(--color-text-muted)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {showDockLabels && (
                    <span className="text-[8px] mt-0.5 truncate max-w-full leading-none font-medium">
                      {meta.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div
            className="w-8 h-8 flex items-center justify-center shrink-0"
            style={{
              background: 'var(--gradient-cta)',
              color: 'var(--color-accent-contrast, #ffffff)',
              borderRadius: navStyle === 'compact' ? '999px' : '10px',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
};
