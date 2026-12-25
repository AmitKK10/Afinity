import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxHeight?: string;
  id?: string;
  disableClose?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export const BottomSheet: React.FC<BottomSheetProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxHeight = 'max-h-[88dvh]',
  id,
  disableClose = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
}) => {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const attemptClose = () => {
    if (!disableClose) {
      onClose();
    }
  };

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const raf = window.requestAnimationFrame(() => {
      if (sheetRef.current && !sheetRef.current.contains(document.activeElement)) {
        sheetRef.current.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (closeOnEscape && !disableClose) {
          onClose();
        }
        return;
      }

      if (e.key === 'Tab' && sheetRef.current) {
        const focusables = Array.from(
          sheetRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          e.preventDefault();
          sheetRef.current.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || active === sheetRef.current || !sheetRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !sheetRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(raf);
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus({ preventScroll: true });
      }
    };
  }, [isOpen, onClose, closeOnEscape, disableClose]);

  if (!isOpen) return null;

  return (
    <div
      id={id || 'afinity-bottom-sheet-portal'}
      data-ui-v2=""
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? 'Bottom Sheet' : undefined}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 transition-all animate-in fade-in duration-200"
    >
      {/* Backdrop */}
      <div
        className="af-modal-overlay fixed inset-0 transition-opacity"
        onClick={() => {
          if (closeOnBackdrop) attemptClose();
        }}
        aria-hidden="true"
      />

      {/* Sheet Container */}
      <div
        ref={sheetRef}
        tabIndex={-1}
        className={cn(
          'af-sheet-surface relative z-10 w-full max-w-lg rounded-t-[24px] sm:rounded-[var(--card-radius)] flex flex-col overflow-hidden pb-safe animate-in slide-in-from-bottom-8 duration-300 outline-none',
          maxHeight
        )}
      >
        {/* Mobile Drag Bar Indicator */}
        <div className="w-full flex justify-center pt-3 pb-1 sm:hidden" aria-hidden="true">
          <div className="w-10 h-1 rounded-full bg-[var(--color-border-strong)]" />
        </div>

        {/* Header */}
        {(title || subtitle) && (
          <div
            className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-2.5 pb-3 border-b"
            style={{ borderBottomColor: 'var(--divider)' }}
          >
            <div className="min-w-0">
              {title && (
                <h3
                  id={titleId}
                  className="text-base sm:text-lg font-bold text-[var(--color-text-primary)] font-heading tracking-tight"
                >
                  {title}
                </h3>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={attemptClose}
              disabled={disableClose}
              aria-label={disableClose ? 'Please wait until operation finishes' : 'Close dialog'}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-4">
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div
            className="flex-shrink-0 px-4 sm:px-5 py-3 border-t bg-[var(--color-bg-subtle)] pb-safe"
            style={{ borderTopColor: 'var(--divider)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
