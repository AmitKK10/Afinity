import { ReconciliationCheck } from '../services/reconciliationService';
import { formatRupee } from './formatters';

/**
 * Reconciliation check categories whose expected/actual/discrepancy values
 * represent discrete item counts rather than monetary rupee amounts.
 */
const COUNT_METRIC_CATEGORIES = new Set<string>(['HOLDING_CLASSIFICATION']);

/** Returns true when a reconciliation check compares record counts instead of ₹ currency. */
export function isCountReconciliationCheck(
  check: Pick<ReconciliationCheck, 'id' | 'category'>
): boolean {
  if (check.category && COUNT_METRIC_CATEGORIES.has(check.category)) return true;
  return check.id === 'holding-counts-audit';
}

/**
 * Formats a reconciliation expected/actual/difference value without altering
 * the underlying Task 21 exact monetary audit contract in reconciliationService.ts.
 */
export function formatReconciliationMetric(
  check: Pick<ReconciliationCheck, 'id' | 'category'>,
  value: number | string | undefined,
  options?: { showSign?: boolean }
): string {
  if (value === undefined || value === null) return '—';
  if (typeof value !== 'number') return String(value);

  if (isCountReconciliationCheck(check)) {
    const rounded = Number.isInteger(value) ? value : Number(value.toFixed(2));
    const formatted = Math.abs(rounded).toLocaleString('en-IN');
    if (rounded === 0) return '0';
    if (rounded < 0) return `-${formatted}`;
    return options?.showSign ? `+${formatted}` : formatted;
  }

  return formatRupee(value, options?.showSign ? { showSign: value !== 0 } : undefined);
}
