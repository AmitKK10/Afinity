/**
 * Accounts Display Mode Preferences
 * Stored strictly as a UI presentation preference in localStorage.
 * Never mutates IndexedDB records or authoritative financial balances.
 */

export type AccountsDisplayMode = 'groups' | 'cards' | 'ledger' | 'compact';

export const ACCOUNTS_DISPLAY_MODE_KEY = 'afinity_accounts_display_mode';

export const VALID_ACCOUNTS_DISPLAY_MODES: readonly AccountsDisplayMode[] = [
  'groups',
  'cards',
  'ledger',
  'compact',
] as const;

export function sanitizeAccountsDisplayMode(value: unknown): AccountsDisplayMode {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (
      normalized === 'groups' ||
      normalized === 'cards' ||
      normalized === 'ledger' ||
      normalized === 'compact'
    ) {
      return normalized;
    }
  }
  return 'groups';
}

export function loadAccountsDisplayMode(): AccountsDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'groups';
    }
    const stored = window.localStorage.getItem(ACCOUNTS_DISPLAY_MODE_KEY);
    return sanitizeAccountsDisplayMode(stored);
  } catch {
    return 'groups';
  }
}

export function saveAccountsDisplayMode(mode: AccountsDisplayMode): AccountsDisplayMode {
  const safeMode = sanitizeAccountsDisplayMode(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(ACCOUNTS_DISPLAY_MODE_KEY, safeMode);
    }
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
  return safeMode;
}
