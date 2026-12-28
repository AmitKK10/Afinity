/**
 * creditCardsDisplayPrefs.ts — Persisted Display Mode & Semantic Utilization Tone Helpers
 * Uses sanitized localStorage only (no AfinityDB migration).
 */

export type CreditCardDisplayMode = 'signature' | 'ledger' | 'terminal' | 'groups';

export const CREDIT_DISPLAY_MODE_KEY = 'afinity_credit_display_mode';

export const VALID_CREDIT_DISPLAY_MODES: readonly CreditCardDisplayMode[] = [
  'signature',
  'ledger',
  'terminal',
  'groups',
] as const;

export function sanitizeCreditDisplayMode(value: unknown): CreditCardDisplayMode {
  if (
    typeof value === 'string' &&
    (VALID_CREDIT_DISPLAY_MODES as readonly string[]).includes(value)
  ) {
    return value as CreditCardDisplayMode;
  }
  return 'signature';
}

export function loadCreditDisplayMode(): CreditCardDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'signature';
    return sanitizeCreditDisplayMode(window.localStorage.getItem(CREDIT_DISPLAY_MODE_KEY));
  } catch {
    return 'signature';
  }
}

export function saveCreditDisplayMode(mode: CreditCardDisplayMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(CREDIT_DISPLAY_MODE_KEY, sanitizeCreditDisplayMode(mode));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export interface UtilizationSemanticTone {
  level: 'healthy' | 'moderate' | 'high' | 'critical' | 'overlimit' | 'unavailable';
  label: string;
  shortLabel: string;
  text: string;
  bg: string;
  border: string;
  stroke: string;
}

/**
 * Theme-adaptive utilization tone mapped strictly to Premium V3 CSS variables.
 * Guarantees crisp contrast in both dark and light themes (Alabaster Ivory, Archival White, etc.).
 */
export function getUtilizationSemanticTone(
  utilization: number | null | undefined,
  options?: { creditLimit?: number; outstanding?: number }
): UtilizationSemanticTone {
  const limit = options?.creditLimit;
  const outstanding = options?.outstanding;

  if (limit !== undefined && (!Number.isFinite(limit) || limit <= 0)) {
    if (outstanding !== undefined && outstanding > 0) {
      return {
        level: 'overlimit',
        label: 'No Limit Set',
        shortLabel: 'No limit',
        text: 'var(--color-negative)',
        bg: 'var(--color-negative-soft)',
        border: 'var(--color-negative-border)',
        stroke: 'var(--color-negative)',
      };
    }
    return {
      level: 'unavailable',
      label: 'Limit Not Set',
      shortLabel: 'N/A',
      text: 'var(--color-text-muted)',
      bg: 'var(--color-bg-subtle)',
      border: 'var(--color-border-subtle)',
      stroke: 'var(--color-text-dim)',
    };
  }

  const raw = typeof utilization === 'number' && Number.isFinite(utilization) ? utilization : 0;
  const util = Math.max(0, raw);

  if (util > 100 || (limit !== undefined && limit > 0 && outstanding !== undefined && outstanding > limit)) {
    return {
      level: 'overlimit',
      label: 'Over Limit',
      shortLabel: 'Over limit',
      text: 'var(--color-negative)',
      bg: 'var(--color-negative-soft)',
      border: 'var(--color-negative-border)',
      stroke: 'var(--color-negative)',
    };
  }
  if (util >= 75) {
    return {
      level: 'critical',
      label: 'Critical (75%+)',
      shortLabel: 'Critical',
      text: 'var(--color-negative)',
      bg: 'var(--color-negative-soft)',
      border: 'var(--color-negative-border)',
      stroke: 'var(--color-negative)',
    };
  }
  if (util >= 50) {
    return {
      level: 'high',
      label: 'High (50–74%)',
      shortLabel: 'High',
      text: 'var(--color-warning)',
      bg: 'var(--color-warning-soft)',
      border: 'var(--color-warning-border)',
      stroke: 'var(--color-warning)',
    };
  }
  if (util >= 30) {
    return {
      level: 'moderate',
      label: 'Moderate (30–49%)',
      shortLabel: 'Moderate',
      text: 'var(--color-warning)',
      bg: 'var(--color-warning-soft)',
      border: 'var(--color-warning-border)',
      stroke: 'var(--color-warning)',
    };
  }
  return {
    level: 'healthy',
    label: 'Healthy (<30%)',
    shortLabel: 'Healthy',
    text: 'var(--color-positive)',
    bg: 'var(--color-positive-soft)',
    border: 'var(--color-positive-border)',
    stroke: 'var(--color-positive)',
  };
}
