import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  Lock,
  Plus,
  RotateCcw,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import {
  AppearancePreferences,
  DEFAULT_PRIMARY_NAV_DESTINATIONS,
  DEFAULT_QUICK_ACTION_ORDER,
  NAVIGATION_STYLE_OPTIONS,
  NavigationStyleId,
  PrimaryNavDestKey,
  QuickActionTabKey,
  resetNavigationPreferences,
  sanitizePrimaryNavDestinations,
  sanitizeQuickActionOrder,
} from '../../services/themeEngine';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { useFinancialData } from '../../context/FinancialDataContext';
import { cn } from '../../utils/cn';

interface NavigationStudioPanelProps {
  onSuccessToast: (msg: string) => void;
}

const DEST_INFO: ReadonlyArray<{
  key: PrimaryNavDestKey;
  label: string;
  desc: string;
  locked?: boolean;
  icon: React.FC<{ className?: string }>;
}> = [
  { key: 'home', label: 'Home', desc: 'Executive command center (required)', locked: true, icon: LayoutDashboard },
  { key: 'accounts', label: 'Accounts', desc: 'Banks, FDs, cash vault, wallets & dues', icon: WalletCards },
  { key: 'investments', label: 'Investments', desc: 'Mutual funds, equities, SIPs & IPOs', icon: TrendingUp },
  { key: 'credit', label: 'Credit', desc: 'Cards, billing cycles & shared limits', icon: CreditCard },
  { key: 'cashflow', label: 'Cashflow', desc: 'Ledger, budgets, goals & horizon (required)', locked: true, icon: ArrowLeftRight },
];

const QUICK_ACTION_INFO: Record<
  QuickActionTabKey,
  { label: string; desc: string; icon: React.FC<{ className?: string }> }
> = {
  cash: { label: 'Cash Count', desc: 'Physical notes & denomination locker', icon: Banknote },
  bank: { label: 'Bank Balance', desc: 'Update savings or FD balance', icon: Building2 },
  card: { label: 'Credit Card', desc: 'Record current statement due', icon: CreditCard },
  investment: { label: 'Investments', desc: 'Holding valuation & price sync', icon: TrendingUp },
  khatabook: { label: 'Dues Ledger', desc: 'Settle peer receivables or payables', icon: HandCoins },
};

export const NavigationStudioPanel: React.FC<NavigationStudioPanelProps> = ({
  onSuccessToast,
}) => {
  const { appearance, updateAppearance } = useSystemThemeSync();
  const { updateUserSettings } = useFinancialData();
  const [confirmNavReset, setConfirmNavReset] = useState(false);

  const navStyle = appearance.navigationStyle || 'floating';
  const showLabels = appearance.showNavLabels !== false;
  const activeDests = useMemo(
    () => sanitizePrimaryNavDestinations(appearance.primaryNavDestinations),
    [appearance.primaryNavDestinations]
  );
  const quickOrder = useMemo(
    () => sanitizeQuickActionOrder(appearance.quickActionOrder),
    [appearance.quickActionOrder]
  );

  const persistPatch = async (patch: Partial<AppearancePreferences>, toastMsg?: string) => {
    const next = updateAppearance(patch);
    try {
      await updateUserSettings({
        appearance: {
          version: next.version,
          themeId: next.themeId,
          accentPreset: next.accentPreset,
          customAccentHex: next.customAccentHex,
          fontFamily: next.fontFamily,
          fontScale: next.fontScale,
          density: next.density,
          cardStyle: next.cardStyle,
          cardRadius: next.cardRadius,
          numberDisplayMode: next.numberDisplayMode,
          numberingSystem: next.numberingSystem,
          numberDecimals: next.numberDecimals,
          showChartGrid: next.showChartGrid,
          showChartLegend: next.showChartLegend,
          chartPaletteMode: next.chartPaletteMode,
          animations: next.animations,
          effectIntensity: next.effectIntensity,
          navigationStyle: next.navigationStyle,
          showNavLabels: next.showNavLabels,
          primaryNavDestinations: next.primaryNavDestinations,
          quickActionOrder: next.quickActionOrder,
          defaultReportingPeriod: next.defaultReportingPeriod,
        },
      });
    } catch {
      // Keep local runtime state responsive
    }
    if (toastMsg) onSuccessToast(toastMsg);
  };

  const handleToggleDest = (key: PrimaryNavDestKey) => {
    if (key === 'home' || key === 'cashflow') return;
    const isIncluded = activeDests.includes(key);
    let next: PrimaryNavDestKey[];
    if (isIncluded) {
      next = activeDests.filter((d) => d !== key);
    } else {
      const canonical = DEFAULT_PRIMARY_NAV_DESTINATIONS.filter(
        (d) => activeDests.includes(d) || d === key
      );
      next = [...canonical];
    }
    const safe = sanitizePrimaryNavDestinations(next);
    void persistPatch(
      { primaryNavDestinations: safe },
      isIncluded
        ? `${key.charAt(0).toUpperCase() + key.slice(1)} moved to More Menu (still accessible)`
        : `${key.charAt(0).toUpperCase() + key.slice(1)} pinned to mobile dock`
    );
  };

  const handleMoveQuickAction = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= quickOrder.length) return;
    const next = [...quickOrder];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    void persistPatch(
      { quickActionOrder: sanitizeQuickActionOrder(next) },
      `✓ Quick Update order updated (${QUICK_ACTION_INFO[next[0]].label} opens first)`
    );
  };

  const handleResetNavigation = () => {
    const next = resetNavigationPreferences(appearance);
    void persistPatch(
      {
        navigationStyle: next.navigationStyle,
        showNavLabels: next.showNavLabels,
        primaryNavDestinations: [...DEFAULT_PRIMARY_NAV_DESTINATIONS],
        quickActionOrder: [...DEFAULT_QUICK_ACTION_ORDER],
      },
      '✓ Navigation preferences reset to default dock'
    );
    setConfirmNavReset(false);
  };

  return (
    <div id="navigation-studio-panel" data-ui-v2="" className="space-y-6">
      {/* Live Asymmetric Mobile Dock Preview */}
      <div className="p-4 rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold font-heading text-[var(--color-text-primary)]">
            Mobile Dock Preview
          </span>
          <span className="text-[11px] text-[var(--color-text-muted)] capitalize">
            {navStyle} · {showLabels && navStyle !== 'compact' ? 'Labels shown' : 'Icons only'}
          </span>
        </div>

        <div className="p-3 rounded-xl bg-[var(--color-bg-base)] border border-[var(--color-border-subtle)] flex items-center gap-2">
          <div
            className="flex-1 flex items-center justify-between gap-1 px-2 py-1.5 border"
            style={{
              backgroundColor: 'var(--color-bg-nav)',
              borderColor:
                navStyle === 'classic' ? 'var(--color-border-subtle)' : 'var(--color-border-default)',
              borderRadius:
                navStyle === 'classic' ? '8px' : navStyle === 'compact' ? '999px' : '16px',
              boxShadow: navStyle === 'elevated' ? 'var(--card-shadow-elevated)' : 'none',
            }}
          >
            {activeDests.map((key, idx) => {
              const info = DEST_INFO.find((d) => d.key === key)!;
              const Icon = info.icon;
              const isActive = idx === 0;
              return (
                <div
                  key={key}
                  className="flex-1 flex flex-col items-center justify-center py-1 px-1 rounded-xl min-w-0"
                  style={{
                    backgroundColor: isActive ? 'var(--color-accent-primary-soft)' : 'transparent',
                    color: isActive ? 'var(--color-accent-primary-hover)' : 'var(--color-text-muted)',
                  }}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {showLabels && navStyle !== 'compact' && (
                    <span className="text-[9px] mt-0.5 truncate max-w-full font-medium">
                      {info.label}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="w-11 h-11 flex items-center justify-center shrink-0"
            style={{
              background: 'var(--gradient-cta)',
              color: 'var(--color-accent-contrast)',
              borderRadius: navStyle === 'compact' ? '999px' : '14px',
            }}
          >
            <Plus className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Navigation Dock Style */}
      <div className="space-y-2.5">
        <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
          Dock Style
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {NAVIGATION_STYLE_OPTIONS.map((opt) => {
            const isSelected = navStyle === opt.id;
            return (
              <button
                key={opt.id}
                id={`nav-style-${opt.id}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() =>
                  void persistPatch(
                    { navigationStyle: opt.id as NavigationStyleId },
                    `✓ Navigation dock style set to ${opt.label}`
                  )
                }
                className={cn(
                  'text-left p-3.5 rounded-xl border cursor-pointer transition-colors min-h-[52px]',
                  isSelected
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)]'
                    : 'bg-[var(--color-bg-card)] border-[var(--color-border-subtle)] hover:border-[var(--color-border-strong)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold font-heading text-[var(--color-text-primary)]">
                    {opt.label}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" />}
                </div>
                <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{opt.description}</p>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)]">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-primary)]">Show Navigation Labels</p>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Display text captions beneath icons (automatically condensed in Compact mode).
            </p>
          </div>
          <button
            id="nav-labels-toggle"
            type="button"
            role="switch"
            aria-checked={showLabels}
            aria-label="Toggle navigation labels"
            onClick={() =>
              void persistPatch(
                { showNavLabels: !showLabels },
                !showLabels ? '✓ Navigation labels shown' : '✓ Navigation labels hidden'
              )
            }
            className={cn(
              'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
              showLabels
                ? 'bg-[var(--color-accent-primary)] border-[var(--color-border-highlight)]'
                : 'bg-[var(--color-bg-subtle)] border-[var(--color-border-strong)]'
            )}
          >
            <span
              className={cn(
                'inline-block h-5 w-5 rounded-full bg-white shadow transition-transform',
                showLabels ? 'translate-x-6' : 'translate-x-1'
              )}
            />
          </button>
        </div>
      </div>

      {/* Primary Dock Destinations */}
      <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            Primary Mobile Destinations
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Home and Cashflow remain pinned for safety. Any unpinned destination stays accessible from the More Menu and desktop sidebar.
          </p>
        </div>

        <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          {DEST_INFO.map((dest) => {
            const Icon = dest.icon;
            const checked = activeDests.includes(dest.key);
            return (
              <div
                key={dest.key}
                className="flex items-center justify-between gap-3 px-4 py-3 min-h-[56px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 text-[var(--color-text-secondary)] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-text-primary)] flex items-center gap-1.5">
                      <span>{dest.label}</span>
                      {dest.locked && <Lock className="w-3 h-3 text-[var(--color-text-dim)]" />}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate">{dest.desc}</p>
                  </div>
                </div>
                <button
                  id={`nav-dest-toggle-${dest.key}`}
                  type="button"
                  disabled={dest.locked}
                  aria-pressed={checked}
                  onClick={() => handleToggleDest(dest.key)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg border text-xs font-semibold shrink-0 transition-colors',
                    dest.locked
                      ? 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] text-[var(--color-text-dim)] cursor-not-allowed'
                      : checked
                      ? 'border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-accent-primary-hover)] cursor-pointer'
                      : 'border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] cursor-pointer'
                  )}
                >
                  {dest.locked ? 'Pinned' : checked ? 'In Dock' : 'More Menu'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Action Center Order */}
      <div className="space-y-2.5 pt-4 border-t border-[var(--color-border-subtle)]">
        <div>
          <h4 className="text-sm font-semibold font-heading text-[var(--color-text-primary)]">
            Quick Update Action Order
          </h4>
          <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
            Controls the tab sequence inside Quick Action Center. The first item opens by default.
          </p>
        </div>

        <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] overflow-hidden">
          {quickOrder.map((key, idx) => {
            const info = QUICK_ACTION_INFO[key];
            const Icon = info.icon;
            return (
              <div
                key={key}
                className="flex items-center justify-between gap-3 px-4 py-2.5 min-h-[54px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-[11px] font-mono text-[var(--color-text-dim)] w-4 shrink-0 tabular-nums">
                    {idx + 1}.
                  </span>
                  <Icon className="w-4 h-4 text-[var(--color-text-secondary)] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--color-text-primary)]">
                      {info.label}
                      {idx === 0 && (
                        <span className="ml-2 text-[10px] font-medium text-[var(--color-accent-primary-hover)]">
                          Default tab
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-[var(--color-text-muted)] truncate">{info.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move ${info.label} up`}
                    onClick={() => handleMoveQuickAction(idx, -1)}
                    className="w-10 h-10 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === quickOrder.length - 1}
                    aria-label={`Move ${info.label} down`}
                    onClick={() => handleMoveQuickAction(idx, 1)}
                    className="w-10 h-10 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)] flex items-center justify-center text-[var(--color-text-secondary)] disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Navigation-Only Reset */}
      <div className="pt-4 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[var(--color-text-primary)]">Reset Navigation Only</p>
          <p className="text-[11px] text-[var(--color-text-muted)]">
            Restores the floating dock with all 5 destinations and default Quick Update order.
          </p>
        </div>
        {!confirmNavReset ? (
          <button
            id="navigation-reset-btn"
            type="button"
            onClick={() => setConfirmNavReset(true)}
            className="min-h-[44px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Navigation</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmNavReset(false)}
              className="min-h-[44px] px-3 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="navigation-reset-confirm-btn"
              type="button"
              onClick={handleResetNavigation}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--color-warning)] text-[var(--color-text-inverse)] text-xs font-semibold cursor-pointer"
            >
              Confirm Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
