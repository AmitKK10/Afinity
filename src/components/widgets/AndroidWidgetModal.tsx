import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Smartphone, RefreshCw, Eye, EyeOff, ExternalLink, CheckCircle2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useWidgetSync } from '../../hooks/useWidgetSync';
import { useSystemThemeSync } from '../../hooks/useSystemThemeSync';
import { WidgetSize } from '../../types/widget';
import { SmallWidgetView } from './SmallWidgetView';
import { MediumWidgetView } from './MediumWidgetView';
import { LargeWidgetView } from './LargeWidgetView';
import { cn } from '../../utils/cn';

interface AndroidWidgetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AndroidWidgetModal: React.FC<AndroidWidgetModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { appearance } = useSystemThemeSync();
  const {
    snapshot,
    previewDataSource,
    setPreviewDataSource,
    isSyncing,
    lastSyncedTime,
    isNative,
    syncNow,
  } = useWidgetSync();

  const [selectedSize, setSelectedSize] = useState<WidgetSize>('medium');
  const [maskValues, setMaskValues] = useState<boolean>(Boolean(appearance.privacyMode));
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMaskValues(Boolean(appearance.privacyMode));
    }
  }, [isOpen, appearance.privacyMode]);

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 2800);
  };

  const handleWidgetNavigate = (route: string) => {
    showStatus(`Opening ${route}`);
    onClose();
    navigate(route);
  };

  const handleSync = async () => {
    const res = await syncNow();
    if (res.success) {
      showStatus(
        isNative ? 'Android widget snapshot synchronized' : 'Local web preview snapshot refreshed'
      );
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-xl"
      title={
        <div className="flex items-center gap-2.5" data-ui-v2="true">
          <div className="w-9 h-9 rounded-xl border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] flex items-center justify-center text-[var(--color-accent-primary-hover)] shrink-0">
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold font-heading text-[var(--color-text-primary)] leading-tight truncate">
              Widget Gallery Preview
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              {isNative
                ? 'Native Android Companion (Capacitor APK)'
                : 'PWA Web Preview Bridge (simulated home-screen view)'}
            </p>
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-1" data-ui-v2="true">
        {statusMessage && (
          <div
            role="status"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--color-positive-border)] bg-[var(--color-positive-soft)] text-[var(--color-positive)] text-xs font-medium flex items-center gap-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Widget size"
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)]"
          >
            {(
              [
                ['small', 'Small 2×2'],
                ['medium', 'Medium 4×2'],
                ['large', 'Large 4×3'],
              ] as Array<[WidgetSize, string]>
            ).map(([size, label]) => {
              const active = selectedSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedSize(size)}
                  className={cn(
                    'min-h-[38px] px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    active
                      ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewDataSource(previewDataSource === 'live' ? 'demo' : 'live')}
              className="min-h-[38px] px-2.5 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] text-[11px] font-semibold cursor-pointer"
            >
              {previewDataSource === 'live' ? 'Live Vault' : 'Sample Demo'}
            </button>

            <button
              type="button"
              onClick={() => setMaskValues((prev) => !prev)}
              aria-pressed={maskValues}
              aria-label={maskValues ? 'Reveal widget figures' : 'Mask widget figures'}
              className="min-h-[38px] min-w-[38px] px-2 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-subtle)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer"
            >
              {maskValues ? (
                <EyeOff className="w-4 h-4 text-[var(--color-warning)]" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleSync()}
              disabled={isSyncing}
              className="min-h-[38px] px-3 rounded-lg border border-[var(--color-border-highlight)] bg-[var(--color-accent-primary-soft)] text-[var(--color-text-primary)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="p-5 sm:p-6 rounded-2xl bg-[var(--color-bg-primary)] border border-[var(--color-border-subtle)] flex items-center justify-center min-h-[230px]">
          {selectedSize === 'small' && (
            <SmallWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={handleWidgetNavigate}
            />
          )}
          {selectedSize === 'medium' && (
            <MediumWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={handleWidgetNavigate}
            />
          )}
          {selectedSize === 'large' && (
            <LargeWidgetView
              snapshot={snapshot}
              maskValues={maskValues}
              onNavigate={handleWidgetNavigate}
            />
          )}
        </div>

        <p className="text-[11px] text-[var(--color-text-muted)] text-center leading-relaxed">
          Tap any metric inside the preview to test deep-linking.{' '}
          {previewDataSource === 'demo'
            ? 'Showing clearly labeled sample data.'
            : 'Showing aggregated local vault totals (no card or account numbers exposed).'}
        </p>

        {/* Footer */}
        <div className="pt-3 border-t border-[var(--color-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num">
            {isNative ? 'Native Android Bridge' : 'Web Preview Only'}
            {lastSyncedTime ? ` · Updated ${lastSyncedTime}` : ''}
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/widgets');
            }}
            className="min-h-[38px] text-[var(--color-accent-primary-hover)] font-semibold inline-flex items-center gap-1.5 hover:underline cursor-pointer"
          >
            <span>Open Widget Gallery</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </Modal>
  );
};
