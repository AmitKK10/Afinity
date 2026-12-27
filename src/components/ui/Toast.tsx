import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { PRIVACY_MASK } from '../../utils/formatters';
import { useMotionConfig } from './Effects';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastPayload {
  message: string;
  tone?: ToastTone;
  durationMs?: number;
}

/** Infers semantic toast tone from plain legacy message strings. */
export function inferToastTone(message: string): ToastTone {
  const lower = message.toLowerCase();
  if (
    lower.includes('fail') ||
    lower.includes('error') ||
    lower.includes('unable') ||
    lower.includes('invalid') ||
    lower.includes('rejected')
  ) {
    return 'error';
  }
  if (
    lower.includes('wait') ||
    lower.includes('save or close') ||
    lower.includes('warning') ||
    lower.includes('caution') ||
    lower.includes('offline')
  ) {
    return 'warning';
  }
  if (
    message.trim().startsWith('✓') ||
    lower.includes('saved') ||
    lower.includes('updated') ||
    lower.includes('applied') ||
    lower.includes('synced') ||
    lower.includes('restored') ||
    lower.includes('exported') ||
    lower.includes('enabled') ||
    lower.includes('disabled')
  ) {
    return 'success';
  }
  return 'info';
}

/**
 * Masks currency figures in global toast notifications while Privacy Mode is active
 * so sensitive balances never flash on screen during updates.
 */
export function sanitizeToastMessage(message: string, privacyMode: boolean): string {
  if (!privacyMode) return message;
  return message.replace(/₹\s*-?[\d,]+(?:\.\d+)?(?:\s*[KLCrM])?/gi, `₹${PRIVACY_MASK}`);
}

const TONE_META: Record<
  ToastTone,
  {
    icon: React.ComponentType<{ className?: string }>;
    border: string;
    iconBg: string;
    iconColor: string;
    progress: string;
    role: 'status' | 'alert';
  }
> = {
  success: {
    icon: CheckCircle2,
    border: 'var(--color-positive-border)',
    iconBg: 'var(--color-positive-soft)',
    iconColor: 'var(--color-positive)',
    progress: 'var(--color-positive)',
    role: 'status',
  },
  error: {
    icon: AlertCircle,
    border: 'var(--color-negative-border)',
    iconBg: 'var(--color-negative-soft)',
    iconColor: 'var(--color-negative)',
    progress: 'var(--color-negative)',
    role: 'alert',
  },
  warning: {
    icon: AlertTriangle,
    border: 'var(--color-warning-border)',
    iconBg: 'var(--color-warning-soft)',
    iconColor: 'var(--color-warning)',
    progress: 'var(--color-warning)',
    role: 'status',
  },
  info: {
    icon: Info,
    border: 'var(--color-info-border)',
    iconBg: 'var(--color-info-soft)',
    iconColor: 'var(--color-info)',
    progress: 'var(--color-accent-primary)',
    role: 'status',
  },
};

export interface ToastNotificationProps {
  toast: ToastPayload | null;
  privacyMode?: boolean;
  onDismiss: () => void;
}

export const ToastNotification: React.FC<ToastNotificationProps> = ({
  toast,
  privacyMode = false,
  onDismiss,
}) => {
  const { canAnimate } = useMotionConfig();

  const resolvedTone = toast ? toast.tone || inferToastTone(toast.message) : 'info';
  const meta = TONE_META[resolvedTone];
  const Icon = meta.icon;
  const durationSec = (toast?.durationMs ?? 3500) / 1000;
  const safeText = toast ? sanitizeToastMessage(toast.message, privacyMode) : '';

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.message}
          data-ui-v2=""
          role={meta.role}
          aria-live={resolvedTone === 'error' ? 'assertive' : 'polite'}
          initial={canAnimate ? { opacity: 0, y: -16, scale: 0.96 } : { opacity: 0 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={canAnimate ? { opacity: 0, y: -12, scale: 0.96 } : { opacity: 0 }}
          transition={{ duration: canAnimate ? 0.22 : 0.05, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            'af-glass-strong fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[60] w-[calc(100vw-1.5rem)] max-w-md rounded-2xl border overflow-hidden shadow-[var(--card-shadow-elevated)]'
          )}
          style={{ borderColor: meta.border }}
        >
          <div className="flex items-center gap-3 px-3.5 py-2.5">
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: meta.iconBg,
                borderColor: meta.border,
                color: meta.iconColor,
              }}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </span>

            <span className="flex-1 text-xs sm:text-[13px] font-semibold text-[var(--color-text-primary)] leading-snug">
              {safeText}
            </span>

            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-hover)] transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {canAnimate && (
            <motion.div
              aria-hidden="true"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: durationSec, ease: 'linear' }}
              className="h-[2px] w-full origin-left opacity-80"
              style={{ backgroundColor: meta.progress }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
