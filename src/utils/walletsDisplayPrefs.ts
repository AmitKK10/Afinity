/**
 * Digital Wallets Display Mode Preferences
 * Stored strictly as a UI presentation preference in localStorage.
 * Never mutates IndexedDB records or authoritative financial balances.
 */

export type WalletDisplayMode = 'passes' | 'ledger' | 'compact';

export const WALLETS_DISPLAY_MODE_KEY = 'afinity_wallets_display_mode';

export const VALID_WALLETS_DISPLAY_MODES: readonly WalletDisplayMode[] = [
  'passes',
  'ledger',
  'compact',
] as const;

export function sanitizeWalletsDisplayMode(value: unknown): WalletDisplayMode {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (
      normalized === 'passes' ||
      normalized === 'ledger' ||
      normalized === 'compact'
    ) {
      return normalized;
    }
  }
  return 'passes';
}

export function loadWalletsDisplayMode(): WalletDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'passes';
    }
    const stored = window.localStorage.getItem(WALLETS_DISPLAY_MODE_KEY);
    return sanitizeWalletsDisplayMode(stored);
  } catch {
    return 'passes';
  }
}

export function saveWalletsDisplayMode(mode: WalletDisplayMode): WalletDisplayMode {
  const safeMode = sanitizeWalletsDisplayMode(mode);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WALLETS_DISPLAY_MODE_KEY, safeMode);
    }
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
  return safeMode;
}
