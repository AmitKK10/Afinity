import React from 'react';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { buildThemeCssVariables, getThemeDefinition } from '../../services/themeEngine';

/**
 * Returns theme-synchronized chart colors & flags for Recharts v3 without
 * hardcoding dark or light hex literals inside chart components.
 */
export function useChartTheme() {
  const { appearance, systemPreference } = useSystemThemeSync();
  const theme = getThemeDefinition(appearance.themeId, systemPreference);
  const vars = buildThemeCssVariables(appearance, systemPreference);

  return {
    themeId: theme.id,
    mode: theme.mode,
    palette: [
      vars['--chart-1'],
      vars['--chart-2'],
      vars['--chart-3'],
      vars['--chart-4'],
      vars['--chart-5'],
      vars['--chart-6'],
    ],
    series: [
      vars['--chart-1'],
      vars['--chart-2'],
      vars['--chart-3'],
      vars['--chart-4'],
      vars['--chart-5'],
      vars['--chart-6'],
    ],
    primary: vars['--chart-1'],
    secondary: vars['--chart-2'],
    tertiary: vars['--chart-3'],
    positive: vars['--color-positive'] || vars['--chart-2'],
    negative: vars['--color-negative'] || vars['--chart-4'],
    warning: vars['--color-warning'] || vars['--chart-3'],
    grid: vars['--chart-grid'],
    axis: vars['--chart-axis'],
    tooltipBg: vars['--chart-tooltip-bg'],
    tooltipBorder: vars['--chart-tooltip-border'],
    tooltipText: vars['--chart-tooltip-text'],
    cursorFill:
      theme.mode === 'light'
        ? 'rgba(26, 23, 20, 0.055)'
        : 'rgba(245, 240, 232, 0.065)',
    cursorStroke:
      theme.mode === 'light'
        ? 'rgba(26, 23, 20, 0.24)'
        : 'rgba(245, 240, 232, 0.26)',
    showGrid: appearance.showChartGrid,
    showLegend: appearance.showChartLegend,
  };
}

/** Shared Recharts Tooltip card styled via active theme tokens. */
export const ChartTooltipCard: React.FC<{
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<{ name?: string; value?: number | string; color?: string }>;
  formatValue?: (val: number | string) => string;
}> = ({ active, label, payload, formatValue }) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      data-ui-v2=""
      className="rounded-xl border px-3 py-2 text-xs shadow-[var(--card-shadow-elevated)]"
      style={{
        backgroundColor: 'var(--chart-tooltip-bg)',
        borderColor: 'var(--chart-tooltip-border)',
        color: 'var(--chart-tooltip-text)',
      }}
    >
      {label !== undefined && (
        <p className="font-semibold font-heading mb-1 opacity-85">{String(label)}</p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 tabular-nums">
            <span className="flex items-center gap-1.5 opacity-85">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || 'var(--chart-1)' }}
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-semibold">
              {formatValue && entry.value !== undefined
                ? formatValue(entry.value)
                : String(entry.value ?? '')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
