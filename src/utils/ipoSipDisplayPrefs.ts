export type IPODisplayMode = 'dossiers' | 'timeline' | 'ledger';
export type SIPDisplayMode = 'planner' | 'schedule' | 'bank_safety';

export const IPO_DISPLAY_MODE_KEY = 'afinity_ipo_display_mode';
export const SIP_DISPLAY_MODE_KEY = 'afinity_sip_display_mode';

export const VALID_IPO_DISPLAY_MODES: readonly IPODisplayMode[] = [
  'dossiers',
  'timeline',
  'ledger',
] as const;

export const VALID_SIP_DISPLAY_MODES: readonly SIPDisplayMode[] = [
  'planner',
  'schedule',
  'bank_safety',
] as const;

export function sanitizeIPODisplayMode(value: unknown): IPODisplayMode {
  if (
    typeof value === 'string' &&
    (VALID_IPO_DISPLAY_MODES as readonly string[]).includes(value)
  ) {
    return value as IPODisplayMode;
  }
  return 'dossiers';
}

export function sanitizeSIPDisplayMode(value: unknown): SIPDisplayMode {
  if (
    typeof value === 'string' &&
    (VALID_SIP_DISPLAY_MODES as readonly string[]).includes(value)
  ) {
    return value as SIPDisplayMode;
  }
  return 'planner';
}

export function loadIPODisplayMode(): IPODisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'dossiers';
    return sanitizeIPODisplayMode(window.localStorage.getItem(IPO_DISPLAY_MODE_KEY));
  } catch {
    return 'dossiers';
  }
}

export function saveIPODisplayMode(mode: IPODisplayMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(IPO_DISPLAY_MODE_KEY, sanitizeIPODisplayMode(mode));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function loadSIPDisplayMode(): SIPDisplayMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'planner';
    return sanitizeSIPDisplayMode(window.localStorage.getItem(SIP_DISPLAY_MODE_KEY));
  } catch {
    return 'planner';
  }
}

export function saveSIPDisplayMode(mode: SIPDisplayMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SIP_DISPLAY_MODE_KEY, sanitizeSIPDisplayMode(mode));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}
