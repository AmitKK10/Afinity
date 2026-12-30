import React, { useState } from 'react';
import { Wifi, Battery, Search, Smartphone, MessageSquare, Globe, Settings } from 'lucide-react';
import { AfinityWidgetSnapshot, WidgetSize } from '../../types/widget';
import { SmallWidgetView } from './SmallWidgetView';
import { MediumWidgetView } from './MediumWidgetView';
import { LargeWidgetView } from './LargeWidgetView';

interface AndroidWidgetSimulatorProps {
  snapshot: AfinityWidgetSnapshot;
  widgetSize: WidgetSize;
  maskValues?: boolean;
  onNavigate?: (route: string) => void;
}

export const AndroidWidgetSimulator: React.FC<AndroidWidgetSimulatorProps> = ({
  snapshot,
  widgetSize,
  maskValues = false,
  onNavigate,
}) => {
  const [currentTime] = useState(() => {
    const d = new Date();
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  });

  return (
    <div
      data-ui-v2="true"
      className="relative mx-auto w-full max-w-[330px] sm:max-w-[368px] rounded-[40px] p-3 border-[5px] border-[var(--color-border-strong)] bg-[var(--color-bg-elevated)] select-none"
      style={{ boxShadow: 'var(--shadow-xl, 0 24px 60px rgba(0,0,0,0.42))' }}
    >
      {/* Front Camera Punch-hole */}
      <div
        aria-hidden="true"
        className="absolute top-4 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-[var(--color-bg-primary)] border border-[var(--color-border-strong)] z-30"
      />

      {/* Simulated Phone Screen */}
      <div className="relative w-full rounded-[30px] overflow-hidden bg-[var(--color-bg-primary)] min-h-[540px] flex flex-col justify-between p-3.5 border border-[var(--color-border-subtle)]">
        {/* Subtle Editorial Wallpaper Grid */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(var(--color-border-default) 0.75px, transparent 0.75px)',
            backgroundSize: '18px 18px',
          }}
        />

        {/* Status Bar */}
        <div className="relative z-20 flex items-center justify-between text-[11px] font-semibold text-[var(--color-text-secondary)] px-2 pt-0.5 af-tabular-num">
          <span>{currentTime}</span>
          <div className="flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[10px] tracking-wide">5G</span>
            <Battery className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
        </div>

        {/* Simulated Launcher Search Bar */}
        <div className="relative z-20 mt-3 px-1">
          <div className="flex items-center justify-between bg-[var(--color-bg-card)]/90 border border-[var(--color-border-default)] rounded-full px-3.5 py-2">
            <div className="flex items-center gap-2 text-[var(--color-text-muted)] text-[11px]">
              <Search className="w-3.5 h-3.5 text-[var(--color-accent-primary-hover)]" aria-hidden="true" />
              <span>Android Home Preview</span>
            </div>
            <div
              className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--color-accent-primary)',
                color: 'var(--color-accent-contrast)',
              }}
            >
              A
            </div>
          </div>
        </div>

        {/* Active Afinity Widget */}
        <div className="relative z-20 my-auto py-5 flex items-center justify-center">
          {widgetSize === 'small' && (
            <SmallWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={onNavigate}
            />
          )}
          {widgetSize === 'medium' && (
            <MediumWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={onNavigate}
            />
          )}
          {widgetSize === 'large' && (
            <LargeWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={onNavigate}
            />
          )}
        </div>

        {/* Launcher Dock */}
        <div className="relative z-20 pt-2 pb-1">
          <div className="flex items-center justify-around px-2 py-2.5 rounded-2xl bg-[var(--color-bg-card)]/85 border border-[var(--color-border-subtle)]">
            <button
              type="button"
              onClick={() => onNavigate?.('/')}
              className="flex flex-col items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded-xl p-1 cursor-pointer"
              aria-label="Open Afinity home dashboard"
            >
              <div
                className="w-10 h-10 rounded-2xl flex items-center justify-center border border-[var(--color-border-highlight)]"
                style={{
                  backgroundColor: 'var(--color-accent-primary)',
                  color: 'var(--color-accent-contrast)',
                }}
              >
                <Smartphone className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-medium text-[var(--color-text-primary)]">
                Afinity
              </span>
            </button>

            <div className="flex flex-col items-center gap-1 opacity-65" aria-hidden="true">
              <div className="w-10 h-10 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-muted)]">
                <MessageSquare className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-[var(--color-text-muted)]">Messages</span>
            </div>

            <div className="flex flex-col items-center gap-1 opacity-65" aria-hidden="true">
              <div className="w-10 h-10 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-muted)]">
                <Globe className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-[var(--color-text-muted)]">Browser</span>
            </div>

            <div className="flex flex-col items-center gap-1 opacity-65" aria-hidden="true">
              <div className="w-10 h-10 rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] flex items-center justify-center text-[var(--color-text-muted)]">
                <Settings className="w-4 h-4" />
              </div>
              <span className="text-[10px] text-[var(--color-text-muted)]">Settings</span>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="w-24 h-1 rounded-full bg-[var(--color-border-strong)] mx-auto mt-3"
          />
        </div>
      </div>
    </div>
  );
};
