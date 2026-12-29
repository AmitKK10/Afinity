/**
 * Centralized Indian Financial Number Formatting Utility
 * Standard: Indian Numbering System (Lakhs & Crores)
 * e.g., ₹1,28,023 / ₹4,82,875 / -₹5,000 / ₹4.82 L
 */

export const PRIVACY_MASK = '•••••';

export interface DisplayFormattingPreferences {
  numberingSystem: 'indian' | 'international';
  numberDisplayMode: 'exact' | 'compact';
  decimals: 0 | 2;
  privacyMode: boolean;
}

const globalDisplayPrefs: DisplayFormattingPreferences = {
  numberingSystem: 'indian',
  numberDisplayMode: 'exact',
  decimals: 0,
  privacyMode: false,
};

export function setGlobalDisplayPreferences(patch: Partial<DisplayFormattingPreferences>): void {
  if (patch.numberingSystem === 'indian' || patch.numberingSystem === 'international') {
    globalDisplayPrefs.numberingSystem = patch.numberingSystem;
  }
  if (patch.numberDisplayMode === 'exact' || patch.numberDisplayMode === 'compact') {
    globalDisplayPrefs.numberDisplayMode = patch.numberDisplayMode;
  }
  if (patch.decimals === 0 || patch.decimals === 2) {
    globalDisplayPrefs.decimals = patch.decimals;
  }
  if (typeof patch.privacyMode === 'boolean') {
    globalDisplayPrefs.privacyMode = patch.privacyMode;
  }
}

export function getGlobalDisplayPreferences(): Readonly<DisplayFormattingPreferences> {
  return { ...globalDisplayPrefs };
}

/**
 * Format a number using the Indian (or configured international) currency system.
 * Preserves exact internal precision and guards against NaN / Infinity / undefined.
 */
export function formatRupee(
  amount: number | null | undefined,
  options?: {
    showSign?: boolean;
    includeSymbol?: boolean;
    decimals?: number;
    compact?: boolean;
    numberingSystem?: 'indian' | 'international';
    /** When true, bypasses privacy mode masking (use for inputs, confirmations, exports). */
    exact?: boolean;
    /** Explicit privacy override. */
    maskIfPrivate?: boolean;
  }
): string {
  const includeSymbol = options?.includeSymbol !== false;
  const symbol = includeSymbol ? '₹' : '';

  const shouldMask =
    !options?.exact &&
    options?.maskIfPrivate !== false &&
    globalDisplayPrefs.privacyMode;

  if (shouldMask) {
    return `${symbol}${PRIVACY_MASK}`;
  }

  if (amount === null || amount === undefined || typeof amount !== 'number' || !Number.isFinite(amount)) {
    return includeSymbol ? '₹0' : '0';
  }

  const defaultExactDecimals =
    typeof amount === 'number' && Math.abs(amount % 1) > 0.004 ? 2 : 0;

  const {
    showSign = false,
    decimals = options?.exact ? defaultExactDecimals : globalDisplayPrefs.decimals,
    compact = options?.exact ? false : globalDisplayPrefs.numberDisplayMode === 'compact',
    numberingSystem = globalDisplayPrefs.numberingSystem,
  } = options || {};

  const isNegative = amount < 0;
  const absVal = Math.abs(amount);

  // Compact notation respecting numbering system
  if (compact) {
    const signStr = isNegative ? '-' : showSign && amount > 0 ? '+' : '';
    if (numberingSystem === 'international') {
      if (absVal >= 1_000_000_000) {
        return `${signStr}${symbol}${(absVal / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '')} B`;
      }
      if (absVal >= 1_000_000) {
        return `${signStr}${symbol}${(absVal / 1_000_000).toFixed(2).replace(/\.?0+$/, '')} M`;
      }
      if (absVal >= 1_000) {
        return `${signStr}${symbol}${(absVal / 1_000).toFixed(1).replace(/\.?0+$/, '')} K`;
      }
    } else {
      if (absVal >= 10000000) {
        const cr = (absVal / 10000000).toFixed(2).replace(/\.?0+$/, '');
        return `${signStr}${symbol}${cr} Cr`;
      }
      if (absVal >= 100000) {
        const lakh = (absVal / 100000).toFixed(2).replace(/\.?0+$/, '');
        return `${signStr}${symbol}${lakh} L`;
      }
      if (absVal >= 1000) {
        const k = (absVal / 1000).toFixed(1).replace(/\.?0+$/, '');
        return `${signStr}${symbol}${k} K`;
      }
    }
  }

  const safeDecimals = Number.isFinite(decimals) && decimals >= 0 ? Math.min(4, Math.floor(decimals)) : 0;
  const fixed = absVal.toFixed(safeDecimals);
  const parts = fixed.split('.');
  let intPart = parts[0];
  const decPart = parts.length > 1 && safeDecimals > 0 ? `.${parts[1]}` : '';

  if (numberingSystem === 'international') {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  } else if (intPart.length > 3) {
    // Indian format: last 3 digits, then groups of 2 digits
    const lastThree = intPart.substring(intPart.length - 3);
    const otherNumbers = intPart.substring(0, intPart.length - 3);
    intPart = otherNumbers.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + lastThree;
  }

  let formatted = `${symbol}${intPart}${decPart}`;

  if (isNegative) {
    formatted = `-${formatted}`;
  } else if (showSign && amount > 0) {
    formatted = `+${formatted}`;
  }

  return formatted;
}

/**
 * Format an exact, unmasked, non-compact currency value.
 * Always bypasses Privacy Mode and Compact display preferences (for audits, reconciliations, and confirmations).
 */
export function formatExactRupee(
  amount: number | null | undefined,
  options?: {
    showSign?: boolean;
    includeSymbol?: boolean;
    decimals?: number;
    numberingSystem?: 'indian' | 'international';
  }
): string {
  return formatRupee(amount, {
    ...options,
    exact: true,
    compact: false,
    maskIfPrivate: false,
  });
}

/**
 * Format an optional/historical currency value without conflating missing or invalid
 * data with legitimate ₹0 balances.
 */
export function formatOptionalRupee(
  amount: number | null | undefined,
  missingLabel: string = 'Not available',
  options?: {
    showSign?: boolean;
    includeSymbol?: boolean;
    decimals?: number;
    compact?: boolean;
    numberingSystem?: 'indian' | 'international';
    exact?: boolean;
    maskIfPrivate?: boolean;
  }
): string {
  if (amount === null || amount === undefined || typeof amount !== 'number' || !Number.isFinite(amount)) {
    return missingLabel;
  }
  return formatRupee(amount, options);
}

/**
 * Format percentage with positive/negative signs
 */
export function formatPercentage(
  percent: number | null | undefined,
  showSign: boolean = true,
  decimals: number = 2
): string {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) {
    return '0.00%';
  }
  const normalized = Math.abs(percent) < 1e-9 ? 0 : percent;
  const sign = normalized > 0 && showSign ? '+' : '';
  return `${sign}${normalized.toFixed(decimals)}%`;
}

/**
 * Canonical signed rupee formatter.
 * Guarantees: zero duplicate signs (++ / --), never outputs +₹0 or -₹0,
 * handles null/NaN/Infinity with an explicit unavailable label, and respects Privacy Mode.
 */
export function formatSignedRupee(
  amount: number | null | undefined,
  options?: {
    includeSymbol?: boolean;
    decimals?: number;
    compact?: boolean;
    numberingSystem?: 'indian' | 'international';
    exact?: boolean;
    maskIfPrivate?: boolean;
    unavailableLabel?: string;
    zeroLabel?: string;
    useUnicodeMinus?: boolean;
  }
): string {
  const includeSymbol = options?.includeSymbol !== false;
  const symbol = includeSymbol ? '₹' : '';

  const shouldMask =
    !options?.exact &&
    options?.maskIfPrivate !== false &&
    globalDisplayPrefs.privacyMode;

  if (shouldMask) {
    return `${symbol}${PRIVACY_MASK}`;
  }

  if (amount === null || amount === undefined || typeof amount !== 'number' || !Number.isFinite(amount)) {
    return options?.unavailableLabel ?? '—';
  }

  // Normalize floating-point noise near zero so we never render +₹0 or -₹0
  if (Math.abs(amount) < 0.005) {
    return options?.zeroLabel ?? (includeSymbol ? '₹0' : '0');
  }

  const formattedAbs = formatRupee(Math.abs(amount), {
    showSign: false,
    includeSymbol,
    decimals: options?.decimals,
    compact: options?.compact,
    numberingSystem: options?.numberingSystem,
    exact: options?.exact,
    maskIfPrivate: false,
  });

  if (amount > 0) return `+${formattedAbs}`;
  return `${options?.useUnicodeMinus ? '−' : '-'}${formattedAbs}`;
}

/**
 * Canonical signed percentage formatter.
 * Guarantees: zero duplicate signs (never ++22.58%), never outputs +0.00% or -0.00%,
 * and renders explicit unavailableLabel for null/undefined/NaN/Infinity.
 */
export function formatSignedPercentage(
  percent: number | null | undefined,
  options?: {
    showPlus?: boolean;
    decimals?: number;
    unavailableLabel?: string;
    useUnicodeMinus?: boolean;
    maskIfPrivate?: boolean;
  }
): string {
  if (options?.maskIfPrivate && globalDisplayPrefs.privacyMode) {
    return PRIVACY_MASK;
  }
  if (percent === null || percent === undefined || typeof percent !== 'number' || !Number.isFinite(percent)) {
    return options?.unavailableLabel ?? 'N/A';
  }

  const decimals = options?.decimals !== undefined && Number.isFinite(options.decimals)
    ? Math.max(0, Math.min(4, Math.floor(options.decimals)))
    : 2;
  const showPlus = options?.showPlus !== false;
  const threshold = Math.pow(10, -(decimals + 1)) * 5;
  if (Math.abs(percent) < threshold) {
    return `${(0).toFixed(decimals)}%`;
  }

  const absText = Math.abs(percent).toFixed(decimals);
  if (percent > 0) return showPlus ? `+${absText}%` : `${absText}%`;
  return `${options?.useUnicodeMinus ? '−' : '-'}${absText}%`;
}

/**
 * Safe percentage calculation & formatter for ratios and period-over-period growth.
 * Returns unavailableLabel when the denominator is missing, zero, or negative
 * (unless allowNegativeDenominator is explicitly enabled using |denominator|).
 */
export function calculateSafeGrowthPct(
  current: number | null | undefined,
  baseline: number | null | undefined,
  options?: { allowNegativeDenominator?: boolean }
): number | null {
  if (
    current === null || current === undefined || !Number.isFinite(current) ||
    baseline === null || baseline === undefined || !Number.isFinite(baseline)
  ) {
    return null;
  }
  if (baseline === 0) return null;
  if (baseline < 0 && !options?.allowNegativeDenominator) return null;
  const pct = ((current - baseline) / Math.abs(baseline)) * 100;
  return Number.isFinite(pct) ? Math.round(pct * 100) / 100 : null;
}

export function formatGrowthPercentage(
  current: number | null | undefined,
  baseline: number | null | undefined,
  options?: {
    decimals?: number;
    unavailableLabel?: string;
    allowNegativeDenominator?: boolean;
    useUnicodeMinus?: boolean;
  }
): string {
  const pct = calculateSafeGrowthPct(current, baseline, {
    allowNegativeDenominator: options?.allowNegativeDenominator,
  });
  return formatSignedPercentage(pct, {
    decimals: options?.decimals,
    unavailableLabel: options?.unavailableLabel ?? 'N/A',
    useUnicodeMinus: options?.useUnicodeMinus,
  });
}

/**
 * Format relative or formatted timestamp
 */
export function formatFinancialDate(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

/**
 * Format price update timestamp with friendly relative format:
 * e.g. "Today, 3:30 PM", "Yesterday, 11:00 AM", "18 Aug, 9:30 PM"
 */
export function formatPriceUpdatedTime(dateString?: string): string {
  if (!dateString) return 'Not updated';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Recently';

    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 5) return `${diffHours}h ago`;

    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    const timeStr = date.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    if (isToday) return `Today, ${timeStr}`;
    if (isYesterday) return `Yesterday, ${timeStr}`;

    return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${timeStr}`;
  } catch {
    return 'Recently';
  }
}

export function formatRelativeTime(dateString?: string): string {
  return formatPriceUpdatedTime(dateString);
}

/**
 * Format last synced timestamp for dashboard header and status indicators.
 * Produces crisp, friendly local status: e.g. "Synced just now", "Synced 2m ago", "Synced today at 3:30 PM"
 */
export function formatLastSyncedTime(date?: Date | string | null): string {
  if (!date) return 'Synced just now';
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return 'Synced just now';

    const now = new Date();
    const diffMs = Math.max(0, now.getTime() - d.getTime());
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);

    if (diffSecs < 10) return 'Just now';
    if (diffSecs < 60) return `${diffSecs}s ago`;
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 6) return `${diffHours}h ago`;

    const timeStr = d.toLocaleTimeString('en-IN', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });

    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) return `Today at ${timeStr}`;

    return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${timeStr}`;
  } catch {
    return 'Just now';
  }
}

/**
 * Get color token name according to financial value
 */
export function getFinancialSentiment(
  value: number
): 'positive' | 'negative' | 'neutral' {
  if (value > 0) return 'positive';
  if (value < 0) return 'negative';
  return 'neutral';
}
