import React, { useEffect, useState } from 'react';
import { AfinityLogo } from '../brand/AfinityLogo';
import { ShieldCheck } from 'lucide-react';

interface SplashScreenProps {
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onFinish }) => {
  const [fadeState, setFadeState] = useState<'enter' | 'ready' | 'exit'>('enter');

  useEffect(() => {
    const readyTimer = setTimeout(() => {
      setFadeState('ready');
    }, 800);

    const finishTimer = setTimeout(() => {
      setFadeState('exit');
      setTimeout(onFinish, 400); // Allow fade out
    }, 1800);

    return () => {
      clearTimeout(readyTimer);
      clearTimeout(finishTimer);
    };
  }, [onFinish]);

  return (
    <div
      id="afinity-splash-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-between p-8 bg-[var(--color-bg-base)] transition-opacity duration-400 ${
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
          <div className="h-full bg-[var(--color-accent-primary)] rounded-full w-full opacity-80" />
        </div>

        <p className="text-xs text-[var(--color-text-muted)] mt-3 font-medium">
          Initializing personal financial vault...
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
