/**
 * Afinity PWA Installation Banner (UI Redesign 02)
 * Theme-aware floating install prompt offset cleanly above the floating bottom dock.
 * Preserves native beforeinstallprompt flow, dismissal cooldowns, and iOS instructions.
 */

import React, { useState } from 'react';
import {
  Download,
  X,
  Zap,
  ShieldCheck,
  Share,
  PlusSquare,
  Smartphone,
} from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';

interface PwaInstallBannerProps {
  forceShowForTesting?: boolean;
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({
  forceShowForTesting = false,
}) => {
  const {
    canInstall,
    isInstalled,
    isDismissed,
    isIOS,
    promptInstall,
    dismissPrompt,
    hasNativePrompt,
  } = usePwaInstall();

  const [showIosGuide, setShowIosGuide] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  if (isInstalled && !forceShowForTesting) return null;
  if (isDismissed && !forceShowForTesting) return null;

  const shouldDisplay = canInstall || (isIOS && !isInstalled) || forceShowForTesting;
  if (!shouldDisplay) return null;

  const handleInstallClick = async () => {
    if (isIOS && !hasNativePrompt) {
      setShowIosGuide(true);
      return;
    }

    setIsInstalling(true);
    try {
      const result = await promptInstall();
      if (result === 'unsupported' && isIOS) {
        setShowIosGuide(true);
      }
    } finally {
      setIsInstalling(false);
    }
  };

  const handleDismiss = () => {
    dismissPrompt(5);
  };

  return (
    <>
      <div
        id="afinity-pwa-install-banner"
        data-ui-v2=""
        role="region"
        aria-label="Install Afinity PWA"
        className="fixed z-40 left-3 right-3 bottom-[92px] md:bottom-6 md:left-auto md:right-6 md:max-w-md"
      >
        <div
          className="af-glass-strong relative overflow-hidden rounded-2xl border p-3.5 sm:p-4 shadow-[var(--card-shadow-elevated)]"
          style={{
            borderColor: 'var(--color-border-highlight)',
            color: 'var(--color-text-primary)',
          }}
        >
          <div className="flex items-start gap-3 relative z-10">
            <div
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border p-1.5 flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--color-bg-elevated)',
                borderColor: 'var(--color-border-highlight)',
              }}
            >
              <img
                src="/icon.svg"
                alt="Afinity Emblem"
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="font-extrabold tracking-wider text-xs sm:text-sm uppercase font-heading"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Install Afinity
                </span>
                <span
                  className="px-1.5 py-0.5 rounded text-[9px] font-extrabold border uppercase font-mono"
                  style={{
                    backgroundColor: 'var(--color-positive-soft)',
                    borderColor: 'var(--color-positive-border)',
                    color: 'var(--color-positive)',
                  }}
                >
                  PWA
                </span>
              </div>
              <p
                className="text-[11px] sm:text-xs leading-relaxed mt-0.5"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                Instant home-screen access and a faster offline-ready experience.
              </p>
            </div>

            <button
              type="button"
              id="pwa-banner-close-btn"
              onClick={handleDismiss}
              aria-label="Dismiss install prompt"
              className="af-shell-icon-btn !min-w-[34px] !min-h-[34px] !bg-transparent !border-transparent cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            className="mt-3 pt-2.5 border-t flex items-center justify-between gap-2 relative z-10"
            style={{ borderTopColor: 'var(--color-divider)' }}
          >
            <div className="flex items-center gap-2 text-[11px] font-semibold select-none">
              <span
                className="flex items-center gap-1"
                style={{ color: 'var(--color-warning)' }}
              >
                <Zap className="w-3 h-3" />
                <span>Faster</span>
              </span>
              <span style={{ color: 'var(--color-text-dim)' }}>•</span>
              <span
                className="flex items-center gap-1"
                style={{ color: 'var(--color-positive)' }}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>Offline</span>
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                id="pwa-banner-later-btn"
                onClick={handleDismiss}
                className="text-[11px] font-bold tracking-wider uppercase px-2.5 min-h-[36px] rounded-xl cursor-pointer transition-colors hover:bg-[var(--color-bg-hover)]"
                style={{ color: 'var(--color-text-muted)' }}
              >
                Later
              </button>

              <button
                type="button"
                id="pwa-banner-install-btn"
                onClick={handleInstallClick}
                disabled={isInstalling}
                className="af-btn-primary px-3.5 min-h-[38px] font-bold text-xs tracking-wider uppercase flex items-center gap-1.5 cursor-pointer font-heading disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>{isInstalling ? 'Installing...' : 'Install'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {showIosGuide && (
        <div
          id="ios-pwa-guide-overlay"
          data-ui-v2=""
          role="dialog"
          aria-modal="true"
          aria-label="Install Afinity on iOS instructions"
          className="af-modal-overlay fixed inset-0 z-50 flex items-end sm:items-center justify-center p-3 pb-safe"
          onClick={() => setShowIosGuide(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setShowIosGuide(false);
          }}
        >
          <div
            className="af-sheet-surface w-full max-w-sm rounded-2xl border p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="flex items-center justify-between pb-2.5 border-b"
              style={{ borderBottomColor: 'var(--color-divider)' }}
            >
              <div className="flex items-center gap-2">
                <Smartphone
                  className="w-4 h-4"
                  style={{ color: 'var(--color-accent-primary)' }}
                />
                <span
                  className="font-bold text-xs uppercase tracking-wider font-heading"
                  style={{ color: 'var(--color-text-primary)' }}
                >
                  Install Afinity on iOS
                </span>
              </div>
              <button
                type="button"
                aria-label="Close iOS install instructions"
                onClick={() => setShowIosGuide(false)}
                className="af-shell-icon-btn !min-w-[34px] !min-h-[34px] !bg-transparent !border-transparent cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs" style={{ color: 'var(--color-text-secondary)' }}>
              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
                  style={{
                    backgroundColor: 'var(--color-info-soft)',
                    color: 'var(--color-info)',
                  }}
                >
                  1
                </span>
                <div>
                  <span>Tap the </span>
                  <strong
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    <Share className="w-3.5 h-3.5" style={{ color: 'var(--color-info)' }} /> Share
                  </strong>
                  <span> button at the bottom of Safari.</span>
                </div>
              </div>

              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
                  style={{
                    backgroundColor: 'var(--color-positive-soft)',
                    color: 'var(--color-positive)',
                  }}
                >
                  2
                </span>
                <div>
                  <span>Scroll down and tap </span>
                  <strong
                    className="inline-flex items-center gap-1"
                    style={{ color: 'var(--color-text-primary)' }}
                  >
                    <PlusSquare
                      className="w-3.5 h-3.5"
                      style={{ color: 'var(--color-positive)' }}
                    />{' '}
                    Add to Home Screen
                  </strong>
                  <span>.</span>
                </div>
              </div>

              <div
                className="flex items-start gap-2.5 p-2.5 rounded-xl border"
                style={{
                  backgroundColor: 'var(--color-bg-subtle)',
                  borderColor: 'var(--color-border-subtle)',
                }}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center font-bold text-xs shrink-0"
                  style={{
                    backgroundColor: 'var(--color-warning-soft)',
                    color: 'var(--color-warning)',
                  }}
                >
                  3
                </span>
                <div>
                  <span>Tap </span>
                  <strong style={{ color: 'var(--color-text-primary)' }}>Add</strong>
                  <span> in the top right to launch Afinity as a full-screen app.</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowIosGuide(false);
                dismissPrompt(7);
              }}
              className="af-btn-primary w-full min-h-[44px] rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
