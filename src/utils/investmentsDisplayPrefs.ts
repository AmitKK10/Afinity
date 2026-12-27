export type InvestmentDisplayMode = 'portfolio' | 'ledger' | 'terminal' | 'groups';

export const INVESTMENTS_DISPLAY_MODE_KEY = 'afinity_investments_display_mode';

export const VALID_INVESTMENTS_DISPLAY_MODES: readonly InvestmentDisplayMode[] = [
  'portfolio',
  'ledger',
  'terminal',
  'groups',
] as const;

export function sanitizeInvestmentsDisplayMode(value: unknown): InvestmentDisplayMode {
  if (
    typeof value === 'string' &&
    (VALID_INVESTMENTS_DISPLAY_MODES as readonly string[]).includes(value)
  ) {
    return value as InvestmentDisplayMode;
  }
  return 'portfolio';
}

export function loadInvestmentsDisplayMode(): InvestmentDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'portfolio';
    return sanitizeInvestmentsDisplayMode(window.localStorage.getItem(INVESTMENTS_DISPLAY_MODE_KEY));
  } catch {
    return 'portfolio';
  }
}

export function saveInvestmentsDisplayMode(mode: InvestmentDisplayMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(INVESTMENTS_DISPLAY_MODE_KEY, sanitizeInvestmentsDisplayMode(mode));
  } catch {
    // Ignore storage quota or sandbox errors cleanly
  }
}
