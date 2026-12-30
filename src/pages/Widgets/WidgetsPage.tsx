import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Smartphone,
  RefreshCw,
  Eye,
  EyeOff,
  CheckCircle2,
  Code,
  Copy,
  ExternalLink,
  ShieldCheck,
  Layers,
  Database,
  ArrowRight,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useWidgetSync } from '../../hooks/useWidgetSync';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { WidgetSize } from '../../types/widget';
import { AndroidWidgetSimulator } from '../../components/widgets/AndroidWidgetSimulator';
import { SmallWidgetView } from '../../components/widgets/SmallWidgetView';
import { MediumWidgetView } from '../../components/widgets/MediumWidgetView';
import { LargeWidgetView } from '../../components/widgets/LargeWidgetView';
import { cn } from '../../utils/cn';

const MASKED_TEXT = '••••••';

export const WidgetsPage: React.FC = () => {
  const navigate = useNavigate();
  const { appearance } = useSystemThemeSync();
  const {
    snapshot,
    previewDataSource,
    setPreviewDataSource,
    isSyncing,
    lastSyncedTime,
    isNative,
    settings,
    syncNow,
  } = useWidgetSync();

  const [selectedSize, setSelectedSize] = useState<WidgetSize>('large');
  const [viewMode, setViewMode] = useState<'simulator' | 'gallery' | 'developer'>('simulator');
  const [maskValues, setMaskValues] = useState<boolean>(Boolean(appearance.privacyMode));
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    setMaskValues(Boolean(appearance.privacyMode));
  }, [appearance.privacyMode]);

  const effectiveMask = maskValues || Boolean(snapshot.isPrivacyMasked);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleWidgetNavigate = (route: string) => {
    showStatus(`Deep-linking to ${route}`);
    navigate(route);
  };

  const handleManualSync = async () => {
    const res = await syncNow();
    if (res.success) {
      showStatus(
        isNative
          ? 'Snapshot synchronized with native Android widgets'
          : 'Local PWA widget preview snapshot refreshed'
      );
    }
  };

  const handleCopySnapshot = async () => {
    try {
      const payload = effectiveMask
        ? {
            ...snapshot,
            isPrivacyMasked: true,
            formattedNetWorth: MASKED_TEXT,
            formattedBankBalance: MASKED_TEXT,
            formattedInvestmentValue: MASKED_TEXT,
            formattedCreditOutstanding: MASKED_TEXT,
            formattedLiquidCash: MASKED_TEXT,
            formattedTotalAssets: MASKED_TEXT,
            formattedTotalLiabilities: MASKED_TEXT,
          }
        : snapshot;
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
      showStatus(
        effectiveMask
          ? 'Masked widget snapshot JSON copied'
          : 'Widget snapshot JSON copied'
      );
    } catch {
      showStatus('Clipboard permission denied in this browser');
    }
  };

  return (
    <div id="widget-gallery-page" data-ui-v2="true" className="min-h-screen pb-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* Editorial Header */}
        <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pb-5 border-b border-[var(--color-border-subtle)]">
          <div className="space-y-2 max-w-2xl">
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Personalization Atelier</span>
            </button>

            <div className="space-y-1">
              <p className="af-editorial-eyebrow text-[var(--color-accent-primary-hover)]">
                Companion Surfaces
              </p>
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--color-text-primary)]">
                Widget Gallery
              </h1>
            </div>

            <p className="text-sm text-[var(--color-text-secondary)] leading-relaxed">
              Preview compact, medium, and executive Android home-screen widgets powered by Afinity&apos;s authoritative local totals — with zero card numbers or account identifiers exposed.
            </p>
          </div>

          {/* Primary Toolbar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Preview data source"
              className="flex items-center p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
            >
              <button
                id="widget-source-live-btn"
                type="button"
                aria-pressed={previewDataSource === 'live'}
                onClick={() => setPreviewDataSource('live')}
                className={cn(
                  'min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                  previewDataSource === 'live'
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                Live Vault
              </button>
              <button
                id="widget-source-demo-btn"
                type="button"
                aria-pressed={previewDataSource === 'demo'}
                onClick={() => setPreviewDataSource('demo')}
                className={cn(
                  'min-h-[38px] px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors',
                  previewDataSource === 'demo'
                    ? 'bg-[var(--color-warning)] text-[var(--color-text-inverse)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                )}
              >
                Sample Demo
              </button>
            </div>

            <button
              id="widget-privacy-mask-btn"
              type="button"
              aria-pressed={effectiveMask}
              onClick={() => setMaskValues((prev) => !prev)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {effectiveMask ? (
                <EyeOff className="w-4 h-4 text-[var(--color-warning)]" />
              ) : (
                <Eye className="w-4 h-4 text-[var(--color-text-muted)]" />
              )}
              <span>{effectiveMask ? 'Masked' : 'Mask Values'}</span>
            </button>

            <button
              id="widget-sync-now-btn"
              type="button"
              onClick={() => void handleManualSync()}
              disabled={isSyncing}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
              <span>{isSyncing ? 'Syncing…' : 'Sync Preview'}</span>
            </button>
          </div>
        </header>

        {/* Honest Platform Status Bar */}
        <section className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg-card)] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <Info
              className={cn(
                'w-4 h-4 shrink-0 mt-0.5 sm:mt-0',
                isNative ? 'text-[var(--color-positive)]' : 'text-[var(--color-info)]'
              )}
            />
            <p className="text-[var(--color-text-secondary)]">
              <strong className="text-[var(--color-text-primary)] font-semibold">
                {isNative ? 'Native Android Companion (Capacitor APK)' : 'PWA Web Preview Bridge'}
              </strong>{' '}
              —{' '}
              {isNative
                ? 'Synced directly to Android AppWidgetManager via local SharedPreferences.'
                : 'Browser preview only. Installing native home-screen widgets requires the compiled Android Capacitor APK.'}
            </p>
          </div>
          <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num shrink-0">
            {lastSyncedTime ? `Updated ${lastSyncedTime}` : 'Not synced yet'} · {settings.syncIntervalMinutes}m interval
          </span>
        </section>

        {previewDataSource === 'demo' && (
          <div
            role="note"
            className="rounded-xl border border-[var(--color-warning-border)] bg-[var(--color-warning-soft)] px-4 py-2.5 text-xs text-[var(--color-warning)] font-medium"
          >
            Sample Demo active — illustrative figures are shown for layout testing only and are never saved to your vault.
          </div>
        )}

        {statusMessage && (
          <div
            role="status"
            className="rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] px-4 py-2.5 text-xs text-[var(--color-positive)] font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Section Navigation */}
        <nav
          aria-label="Widget gallery sections"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-[var(--color-border-subtle)] pb-2"
        >
          {(
            [
              ['simulator', 'Interactive Simulator', Smartphone],
              ['gallery', 'All Sizes Gallery', Layers],
              ['developer', 'Payload & Native Bridge', Code],
            ] as const
          ).map(([id, label, Icon]) => {
            const active = viewMode === id;
            return (
              <button
                key={id}
                id={`widget-tab-${id}`}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => setViewMode(id)}
                className={cn(
                  'min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer border transition-colors shrink-0',
                  active
                    ? 'bg-[var(--color-accent-primary-soft)] border-[var(--color-border-highlight)] text-[var(--color-text-primary)]'
                    : 'bg-transparent border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                <Icon
                  className={cn(
                    'w-4 h-4',
                    active ? 'text-[var(--color-accent-primary-hover)]' : 'text-[var(--color-text-dim)]'
                  )}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: INTERACTIVE SIMULATOR */}
        {viewMode === 'simulator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 flex flex-col items-center gap-4">
              <div
                role="tablist"
                aria-label="Active simulator widget size"
                className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
              >
                {(
                  [
                    ['small', 'Small (2×2)'],
                    ['medium', 'Medium (4×2)'],
                    ['large', 'Large (4×3)'],
                  ] as Array<[WidgetSize, string]>
                ).map(([size, label]) => (
                  <button
                    key={size}
                    type="button"
                    role="tab"
                    aria-selected={selectedSize === size}
                    onClick={() => setSelectedSize(size)}
                    className={cn(
                      'min-h-[40px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap',
                      selectedSize === size
                        ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <AndroidWidgetSimulator
                snapshot={snapshot}
                widgetSize={selectedSize}
                maskValues={effectiveMask}
                onNavigate={handleWidgetNavigate}
              />

              <p className="text-xs text-[var(--color-text-muted)] text-center max-w-sm">
                Tap any section inside the preview widget to verify its deep-link route in Afinity.
              </p>
            </div>

            <div className="lg:col-span-6 space-y-5">
              {/* Synced Metrics Ledger */}
              <section className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-heading text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
                    <Database className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
                    <span>Exposed Widget Snapshot</span>
                  </h2>
                  <span className="text-[11px] font-medium text-[var(--color-text-muted)]">
                    {previewDataSource === 'demo' ? 'Sample' : 'Live Vault'}
                  </span>
                </div>

                <div className="divide-y divide-[var(--color-border-subtle)] text-sm">
                  {[
                    { label: 'Net Worth', value: snapshot.formattedNetWorth },
                    { label: 'Bank Balance', value: snapshot.formattedBankBalance },
                    { label: 'Investments', value: snapshot.formattedInvestmentValue },
                    { label: 'Credit Dues', value: snapshot.formattedCreditOutstanding },
                    {
                      label: 'Next Commitment',
                      value: snapshot.nextCommitment
                        ? effectiveMask
                          ? `Scheduled · ${MASKED_TEXT}`
                          : `${snapshot.nextCommitment.title} · ${snapshot.nextCommitment.formattedAmount}`
                        : 'None scheduled',
                    },
                    {
                      label: 'Payment Safety',
                      value: snapshot.paymentSafety.label,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <span className="text-[var(--color-text-muted)] text-xs">{row.label}</span>
                      <span className="font-semibold text-[var(--color-text-primary)] af-tabular-num text-right">
                        {effectiveMask && row.label !== 'Payment Safety' && row.label !== 'Next Commitment'
                          ? MASKED_TEXT
                          : row.value}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Deep-Link Targets */}
              <section className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 space-y-3">
                <h2 className="font-heading text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
                  <ExternalLink className="w-4 h-4 text-[var(--color-info)]" />
                  <span>Deep-Link Routes</span>
                </h2>
                <p className="text-xs text-[var(--color-text-muted)]">
                  Each zone on the Android widget opens the matching Afinity screen directly.
                </p>
                <div className="divide-y divide-[var(--color-border-subtle)] rounded-xl border border-[var(--color-border-subtle)] overflow-hidden">
                  {[
                    { label: 'Dashboard Overview', route: '/' },
                    { label: 'Investments & SIPs', route: '/investments' },
                    { label: 'Accounts & Banking', route: '/accounts' },
                    { label: 'Credit Cards & Dues', route: '/credit' },
                    { label: 'Financial Horizon', route: '/commitments' },
                  ].map((link) => (
                    <button
                      key={link.route}
                      type="button"
                      onClick={() => handleWidgetNavigate(link.route)}
                      className="w-full min-h-[44px] px-4 bg-[var(--color-bg-subtle)]/50 hover:bg-[var(--color-bg-elevated)] flex items-center justify-between text-xs font-medium text-[var(--color-text-primary)] cursor-pointer transition-colors"
                    >
                      <span>{link.label}</span>
                      <span className="inline-flex items-center gap-1.5 text-[var(--color-text-muted)] font-mono text-[11px]">
                        <span>{link.route}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: ALL SIZES GALLERY */}
        {viewMode === 'gallery' && (
          <div className="space-y-6">
            {[
              {
                title: 'Small Widget (2×2)',
                dim: '140dp × 140dp',
                desc: 'Compact net worth figure and liquid bank balance for tight home-screen rows.',
                node: (
                  <SmallWidgetView
                    snapshot={snapshot}
                    maskValues={effectiveMask}
                    onNavigate={handleWidgetNavigate}
                  />
                ),
              },
              {
                title: 'Medium Widget (4×2)',
                dim: '280dp × 140dp',
                desc: 'Balanced wealth overview pairing net worth, investments, bank liquidity, credit dues, and payment safety.',
                node: (
                  <MediumWidgetView
                    snapshot={snapshot}
                    maskValues={effectiveMask}
                    onNavigate={handleWidgetNavigate}
                  />
                ),
              },
              {
                title: 'Large Widget (4×3)',
                dim: '280dp × 240dp',
                desc: 'Executive overview covering assets, liabilities, portfolio breakdown, and the next upcoming commitment.',
                node: (
                  <LargeWidgetView
                    snapshot={snapshot}
                    maskValues={effectiveMask}
                    onNavigate={handleWidgetNavigate}
                  />
                ),
              },
            ].map((item) => (
              <section
                key={item.title}
                className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[var(--color-border-subtle)]">
                  <div>
                    <h2 className="font-heading text-lg font-semibold text-[var(--color-text-primary)]">
                      {item.title}
                    </h2>
                    <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{item.desc}</p>
                  </div>
                  <span className="font-mono text-xs text-[var(--color-text-dim)]">{item.dim}</span>
                </div>
                <div className="flex justify-center sm:justify-start py-1 overflow-x-auto">
                  {item.node}
                </div>
              </section>
            ))}
          </div>
        )}

        {/* TAB 3: PAYLOAD & NATIVE BRIDGE */}
        {viewMode === 'developer' && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-4">
              <h2 className="font-heading text-lg font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--color-positive)]" />
                <span>Native Android Companion &amp; Privacy Boundaries</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5">
                  <strong className="text-[var(--color-text-primary)] font-semibold block">
                    Aggregated Metrics Only
                  </strong>
                  <p className="text-[var(--color-text-muted)] leading-relaxed">
                    Widget snapshots strip account numbers, card digits, CVVs, PIN hashes, and WebAuthn credentials before writing to the bridge.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5">
                  <strong className="text-[var(--color-text-primary)] font-semibold block">
                    Capacitor Native Plugin
                  </strong>
                  <p className="text-[var(--color-text-muted)] leading-relaxed">
                    Inside the Android APK build, <code className="font-mono">AfinityWidgetBridgePlugin</code> persists snapshots in app-private SharedPreferences and triggers <code className="font-mono">AppWidgetManager</code>.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] space-y-1.5">
                  <strong className="text-[var(--color-text-primary)] font-semibold block">
                    Background Refresh Cadence
                  </strong>
                  <p className="text-[var(--color-text-muted)] leading-relaxed">
                    Android WorkManager refreshes widgets periodically respecting battery optimization. In web/PWA mode, updates happen strictly on foreground visits.
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--color-border-default)] bg-[var(--color-bg-card)] p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-heading text-base font-semibold text-[var(--color-text-primary)] flex items-center gap-2">
                  <Code className="w-4 h-4 text-[var(--color-accent-primary-hover)]" />
                  <span>Widget Snapshot Payload (JSON)</span>
                </h2>
                <button
                  type="button"
                  onClick={() => void handleCopySnapshot()}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-xs font-semibold text-[var(--color-text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedCode ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[var(--color-positive)]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedCode ? 'Copied' : effectiveMask ? 'Copy Masked JSON' : 'Copy JSON'}</span>
                </button>
              </div>

              <pre className="p-4 rounded-xl bg-[var(--color-bg-primary)] border border-[var(--color-border-subtle)] font-mono text-[11px] text-[var(--color-text-secondary)] overflow-x-auto max-h-[340px]">
                {JSON.stringify(
                  effectiveMask
                    ? {
                        ...snapshot,
                        isPrivacyMasked: true,
                        formattedNetWorth: MASKED_TEXT,
                        formattedBankBalance: MASKED_TEXT,
                        formattedInvestmentValue: MASKED_TEXT,
                        formattedCreditOutstanding: MASKED_TEXT,
                        formattedLiquidCash: MASKED_TEXT,
                        formattedTotalAssets: MASKED_TEXT,
                        formattedTotalLiabilities: MASKED_TEXT,
                      }
                    : snapshot,
                  null,
                  2
                )}
              </pre>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};

export default WidgetsPage;
