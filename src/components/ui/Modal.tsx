import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  size?: string;
  id?: string;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
  disableClose?: boolean;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  children,
  footer,
  maxWidth = 'max-w-md',
  size,
  id,
  closeOnBackdrop = true,
  closeOnEscape = true,
  disableClose = false,
}) => {
  const displaySubtitle = subtitle || description;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const sizeMap: Record<string, string> = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
  };
  const effectiveMaxWidth = size && sizeMap[size] ? sizeMap[size] : maxWidth;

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
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) {
        dialogRef.current.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (closeOnEscape && !disableClose) {
          onClose();
        }
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          e.preventDefault();
          dialogRef.current.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || active === dialogRef.current || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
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
      id={id || 'afinity-modal'}
      data-ui-v2=""
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={!title ? 'Modal Dialog' : undefined}
      className="af-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200 pb-safe pt-safe"
    >
      <div
        className="fixed inset-0"
        onClick={() => {
          if (closeOnBackdrop) attemptClose();
        }}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className={cn(
          'af-sheet-surface relative z-10 w-full max-h-[90dvh] flex flex-col rounded-[var(--card-radius)] overflow-hidden animate-in zoom-in-95 duration-200 outline-none',
          effectiveMaxWidth
        )}
      >
        <div
          className="flex-shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 pt-4 pb-3 border-b"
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
            {displaySubtitle && (
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{displaySubtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={attemptClose}
            disabled={disableClose}
            aria-label={disableClose ? 'Please wait until operation finishes' : 'Close dialog'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] border border-[var(--color-border-subtle)] transition-colors cursor-pointer flex-shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-4 scrollbar-thin w-full max-w-full">
          {children}
        </div>

        {footer && (
          <div
            className="flex-shrink-0 px-4 sm:px-6 py-3.5 border-t bg-[var(--color-bg-subtle)] pb-safe"
            style={{ borderTopColor: 'var(--divider)' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
