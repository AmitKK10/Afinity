import React, { useEffect, useRef, useState } from 'react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { ShieldCheck } from 'lucide-react';

interface SplashScreenProps {
  onFinish: () => void;
  /** True once vault initialization has completed (or failed into the error UI). */
  isReady?: boolean;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish, isReady = true }) => {
  const [fadeState, setFadeState] = useState<'enter' | 'ready' | 'exit'>('enter');
  const finishedRef = useRef(false);

  useEffect(() => {
    const readyTimer = setTimeout(() => {
      setFadeState((prev) => (prev === 'enter' ? 'ready' : prev));
    }, 80);
    return () => clearTimeout(readyTimer);
  }, []);

  useEffect(() => {
    if (!isReady || finishedRef.current) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const settleDelay = prefersReducedMotion ? 0 : 120;
    const exitDuration = prefersReducedMotion ? 0 : 220;

    let finishTimer: ReturnType<typeof setTimeout> | null = null;
    const exitTimer = setTimeout(() => {
      setFadeState('exit');
      finishTimer = setTimeout(() => {
        if (!finishedRef.current) {
          finishedRef.current = true;
          onFinish();
        }
      }, exitDuration);
    }, settleDelay);

    return () => {
      clearTimeout(exitTimer);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [isReady, onFinish]);

  return (
    <div
      id="afinity-splash-screen"
      data-testid="splash-screen"
      role="status"
      aria-live="polite"
      aria-label="Initializing personal financial vault"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between p-8 bg-[var(--color-bg-base)] transition-opacity duration-200 motion-reduce:transition-none ${
        fadeState === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Top spacer */}
      <div className="h-10" />

      {/* Center Branded Logo & Tagline */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div>
          <AfinityLogo size="xl" showWordmark={true} showTagline={true} />
        </div>

        {/* Loading Progress Bar */}
        <div className="w-44 h-1 bg-[var(--color-bg-pill)] rounded-full mt-10 overflow-hidden relative">
          <div
            className="h-full bg-[var(--color-accent-primary)] rounded-full transition-all duration-200"
            style={{ width: isReady ? '100%' : '72%', opacity: 0.85 }}
          />
        </div>

        <p className="text-xs text-[var(--color-text-muted)] mt-3 font-medium">
          {isReady ? 'Vault ready' : 'Initializing personal financial vault...'}
        </p>
      </div>

      {/* Footer Info */}
      <div className="relative z-10 flex items-center gap-2 text-xs text-[var(--color-text-muted)] pb-safe">
        <ShieldCheck className="w-4 h-4 text-[var(--color-positive)]" />
        <span>Single-user local vault</span>
      </div>
    </div>
  );
};
