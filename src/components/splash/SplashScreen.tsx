import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { LaunchModeId, EffectIntensityId, LAUNCH_MODE_OPTIONS } from '../../services/themeEngine';
import { DEVELOPER_PROFILE } from '../../config/developerProfile';

interface SplashScreenProps {
  onFinish: () => void;
  /** True once vault initialization has completed (or failed into the error UI). */
  isReady?: boolean;
  /** User-configurable cold-start animation mode (default: cinematic ~4s). */
  launchMode?: LaunchModeId;
  /** Respects app appearance effect intensity. */
  effectIntensity?: EffectIntensityId;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onFinish,
  isReady = true,
  launchMode = 'cinematic',
  effectIntensity = 'balanced',
}) => {
  const [exiting, setExiting] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [slowInit, setSlowInit] = useState(false);
  const finishedRef = useRef(false);
  const mountTimeRef = useRef<number>(typeof performance !== 'undefined' ? performance.now() : Date.now());

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isDisabledMotion =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-animations') === 'disabled';

  const modeConfig =
    LAUNCH_MODE_OPTIONS.find((m) => m.id === launchMode) || LAUNCH_MODE_OPTIONS[0];

  // Respect reduced-motion: never trap users in a long animated reveal when reduced motion is enabled
  const effectiveMinMs = prefersReducedMotion || isDisabledMotion
    ? Math.min(modeConfig.minDurationMs, 600)
    : modeConfig.minDurationMs;

  const exitDurationMs = prefersReducedMotion || isDisabledMotion || launchMode === 'instant' ? 0 : 420;
  const isAnimated = !prefersReducedMotion && !isDisabledMotion && (launchMode === 'cinematic' || launchMode === 'signature');
  const showShimmer = isAnimated && launchMode === 'cinematic' && effectIntensity !== 'minimal';

  // Phase timings aligned to the selected launch mode — immediately visible crest, zero blank lead-in
  const isSignature = launchMode === 'signature';
  const diamondDelay = isSignature ? '60ms' : '120ms';
  const diamondDur = isSignature ? '650ms' : '820ms';
  const archDelay = isSignature ? '260ms' : '420ms';
  const archDur = isSignature ? '540ms' : '680ms';
  const barDelay = isSignature ? '500ms' : '780ms';
  const barDur = isSignature ? '340ms' : '420ms';
  const dotDelay = isSignature ? '620ms' : '920ms';
  const shimmerDelay = '640ms';
  const wordmarkDelay = isSignature ? '120ms' : '180ms';
  const taglineDelay = isSignature ? '190ms' : '280ms';
  const developerDelay = isSignature ? '260ms' : '380ms';

  // Instrument first splash frame timing for startup diagnostics
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const w = window as unknown as { __AFINITY_BOOT_MARKS__?: Record<string, number | string> };
    w.__AFINITY_BOOT_MARKS__ = w.__AFINITY_BOOT_MARKS__ || {};
    if (w.__AFINITY_BOOT_MARKS__.splashMounted === undefined) {
      w.__AFINITY_BOOT_MARKS__.splashMounted = Math.round(
        typeof performance !== 'undefined' ? performance.now() : Date.now()
      );
    }
  }, []);

  // Enforce selected minimum launch duration in parallel with real vault initialization
  useEffect(() => {
    if (effectiveMinMs <= 0) {
      setMinElapsed(true);
      return;
    }
    const timer = setTimeout(() => {
      setMinElapsed(true);
    }, effectiveMinMs);
    return () => clearTimeout(timer);
  }, [effectiveMinMs]);

  // Honest status hint if genuine initialization takes longer than 5s
  useEffect(() => {
    const slowTimer = setTimeout(() => {
      setSlowInit(true);
    }, 5000);
    return () => clearTimeout(slowTimer);
  }, []);

  // Dismiss ONLY when BOTH minimum sequence duration completed AND vault is genuinely ready
  useEffect(() => {
    if (!minElapsed || !isReady || finishedRef.current) return;

    const recordDismiss = () => {
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = now - mountTimeRef.current;
      if (typeof window !== 'undefined') {
        const w = window as unknown as {
          __AFINITY_LAST_SPLASH_MS__?: number;
          __AFINITY_BOOT_MARKS__?: Record<string, number | string>;
        };
        w.__AFINITY_LAST_SPLASH_MS__ = Math.round(elapsed);
        w.__AFINITY_BOOT_MARKS__ = w.__AFINITY_BOOT_MARKS__ || {};
        w.__AFINITY_BOOT_MARKS__.splashDismissed = Math.round(now);
      }
    };

    if (exitDurationMs === 0) {
      finishedRef.current = true;
      recordDismiss();
      onFinish();
      return;
    }

    setExiting(true);
    const finishTimer = setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        recordDismiss();
        onFinish();
      }
    }, exitDurationMs);

    return () => clearTimeout(finishTimer);
  }, [minElapsed, isReady, exitDurationMs, onFinish]);

  const progressPct =
    launchMode === 'instant'
      ? isReady
        ? 100
        : 65
      : minElapsed && isReady
      ? 100
      : minElapsed
      ? 88
      : isReady
      ? 82
      : 54;

  return (
    <div
      id="afinity-splash-screen"
      data-testid="splash-screen"
      data-launch-mode={launchMode}
      data-ready={isReady ? 'true' : 'false'}
      data-ui-v2=""
      role="status"
      aria-live="polite"
      aria-label="Opening Afinity financial command center"
      className={[
        'fixed inset-0 z-50 min-h-dvh flex flex-col items-center justify-between px-6 py-8 sm:py-12 overflow-hidden select-none',
        'bg-[var(--color-bg-base)] transition-opacity ease-out motion-reduce:transition-none',
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100',
      ].join(' ')}
      style={{
        transitionDuration: `${exitDurationMs}ms`,
        paddingTop: 'max(2rem, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Subtle Theme-Aware Ambient Radial Light */}
      <div
        aria-hidden="true"
        className={isAnimated ? 'af-splash-ambient pointer-events-none absolute inset-0' : 'pointer-events-none absolute inset-0'}
        style={{
          background:
            'radial-gradient(circle at 50% 38%, color-mix(in srgb, var(--color-accent-primary) 12%, transparent) 0%, transparent 56%)',
        }}
      />

      {/* Top safe spacer */}
      <div className="h-4 sm:h-8 shrink-0" />

      {/* Center Authoritative Afinity Diamond Crest & Editorial Wordmark */}
      <div className="relative z-10 flex flex-col items-center text-center">
        {/* Emblem Plate matching AfinityLogo.tsx exactly */}
        <div
          className={[
            'relative w-24 h-24 sm:w-28 sm:h-28 rounded-[22px] border flex items-center justify-center overflow-hidden',
            isAnimated ? 'af-splash-crest' : '',
          ].join(' ')}
          style={{
            backgroundColor: 'var(--color-bg-elevated)',
            borderColor: 'var(--color-border-strong)',
            color: 'var(--color-text-primary)',
            boxShadow: 'var(--card-shadow)',
          }}
        >
          {/* Metallic shimmer sweep (cinematic only, non-minimal) */}
          {showShimmer && (
            <div
              aria-hidden="true"
              className="af-splash-shimmer pointer-events-none absolute inset-y-0 w-10"
              style={{
                ['--af-shimmer-delay' as string]: shimmerDelay,
                background:
                  'linear-gradient(90deg, transparent 0%, color-mix(in srgb, var(--color-accent-primary-hover) 28%, #ffffff 22%) 50%, transparent 100%)',
              }}
            />
          )}

          {/* Authoritative Afinity Monogram SVG (exact geometry from AfinityLogo.tsx) */}
          <svg
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="w-16 h-16 sm:w-20 sm:h-20 relative z-10"
          >
            {/* Continuous base silhouette so the crest never vanishes during handoff */}
            {isAnimated && (
              <g opacity="0.34">
                <path d="M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z" stroke="var(--color-border-strong)" strokeWidth="1.25" />
                <path d="M11.75 24.5L18 10.25L24.25 24.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="square" strokeLinejoin="miter" />
                <path d="M13.9 20.4H22.1" stroke="var(--color-accent-primary-hover)" strokeWidth="1.9" strokeLinecap="square" />
              </g>
            )}
            {/* Outer architectural diamond crest (perimeter ≈ 86.3) */}
            <path
              d="M18 2.75L33.25 18L18 33.25L2.75 18L18 2.75Z"
              stroke="var(--color-border-strong)"
              strokeWidth="1.25"
              className={isAnimated ? 'af-splash-stroke' : undefined}
              style={
                isAnimated
                  ? ({
                      ['--af-stroke-len' as string]: 90,
                      ['--af-stroke-dur' as string]: diamondDur,
                      ['--af-stroke-delay' as string]: diamondDelay,
                    } as React.CSSProperties)
                  : undefined
              }
            />
            {/* Editorial A-arch glyph (length ≈ 31.1) */}
            <path
              d="M11.75 24.5L18 10.25L24.25 24.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="square"
              strokeLinejoin="miter"
              className={isAnimated ? 'af-splash-stroke' : undefined}
              style={
                isAnimated
                  ? ({
                      ['--af-stroke-len' as string]: 34,
                      ['--af-stroke-dur' as string]: archDur,
                      ['--af-stroke-delay' as string]: archDelay,
                    } as React.CSSProperties)
                  : undefined
              }
            />
            {/* Burnished bronze apex crossbar (length = 8.2) */}
            <path
              d="M13.9 20.4H22.1"
              stroke="var(--color-accent-primary-hover)"
              strokeWidth="1.9"
              strokeLinecap="square"
              className={isAnimated ? 'af-splash-stroke' : undefined}
              style={
                isAnimated
                  ? ({
                      ['--af-stroke-len' as string]: 10,
                      ['--af-stroke-dur' as string]: barDur,
                      ['--af-stroke-delay' as string]: barDelay,
                    } as React.CSSProperties)
                  : undefined
              }
            />
            {/* Apex dot */}
            <circle
              cx="18"
              cy="6.75"
              r="1.35"
              fill="var(--color-accent-primary-hover)"
              className={isAnimated ? 'af-splash-dot' : undefined}
              style={
                isAnimated
                  ? ({ ['--af-dot-delay' as string]: dotDelay } as React.CSSProperties)
                  : undefined
              }
            />
          </svg>
        </div>

        {/* Wordmark */}
        <div
          className={isAnimated ? 'af-splash-editorial mt-6 space-y-2' : 'mt-6 space-y-2'}
          style={
            isAnimated
              ? ({ ['--af-in-delay' as string]: wordmarkDelay } as React.CSSProperties)
              : undefined
          }
        >
          <h1
            className="text-4xl sm:text-5xl font-medium tracking-[-0.025em] font-heading leading-none"
            style={{ color: 'var(--color-text-primary)' }}
          >
            <span style={{ color: 'var(--color-accent-primary-hover)' }}>A</span>
            <span>finity</span>
          </h1>
        </div>

        {/* Supporting Brand Tagline */}
        <p
          className={[
            'mt-2.5 text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--color-text-muted)]',
            isAnimated ? 'af-splash-editorial' : '',
          ].join(' ')}
          style={
            isAnimated
              ? ({ ['--af-in-delay' as string]: taglineDelay } as React.CSSProperties)
              : undefined
          }
        >
          Track · Analyze · Grow
        </p>

        {/* Subtle Hairline Progress Track */}
        <div className="w-40 sm:w-44 h-[2px] bg-[var(--color-border-subtle)] rounded-full mt-8 overflow-hidden relative">
          <div
            className="h-full bg-[var(--color-accent-primary)] rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <p className="text-[11px] text-[var(--color-text-dim)] mt-3 font-medium min-h-[16px]">
          {slowInit && !isReady
            ? 'Finalizing local financial vault…'
            : isReady && minElapsed
            ? 'Ready'
            : 'Private Wealth Ledger'}
        </p>
      </div>

      {/* Lower Developer Attribution Block (Guaranteed unclipped on short screens) */}
      <footer
        className={[
          'relative z-10 flex flex-col items-center text-center gap-1.5 pt-2 shrink-0',
          isAnimated ? 'af-splash-editorial' : '',
        ].join(' ')}
        style={
          isAnimated
            ? ({ ['--af-in-delay' as string]: developerDelay } as React.CSSProperties)
            : undefined
        }
      >
        <div className="flex flex-col items-center gap-0.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--color-text-dim)]">
            {DEVELOPER_PROFILE.attributionLabel}
          </span>
          <span
            id="splash-developer-name"
            className="text-base sm:text-lg font-heading font-semibold tracking-[-0.01em] text-[var(--color-text-primary)]"
          >
            {DEVELOPER_PROFILE.name}
          </span>
        </div>

        <p className="text-[11px] text-[var(--color-text-muted)] tracking-[0.02em]">
          {DEVELOPER_PROFILE.splashTagline}
        </p>

        <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] text-[var(--color-text-dim)]">
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-positive)]" />
          <span>Local-first personal vault</span>
        </div>
      </footer>
    </div>
  );
};
