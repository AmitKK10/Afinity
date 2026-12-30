import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type {
  CashflowFilterCriteria,
  CashflowSourceFilter,
} from '../../utils/cashflowDisplayPrefs';

interface CashflowFilterSheetProps {
  isOpen: boolean;
  onClose: () => void;
  criteria: CashflowFilterCriteria;
  availableCategories: string[];
  availableSubcategories: string[];
  availableAccounts: string[];
  availableBatches: Array<{ id: string; label: string }>;
  onUpdate: (patch: Partial<CashflowFilterCriteria>) => void;
  onReset: () => void;
  matchedCount: number;
}

export const CashflowFilterSheet: React.FC<CashflowFilterSheetProps> = ({
  isOpen,
  onClose,
  criteria,
  availableCategories,
  availableSubcategories,
  availableAccounts,
  availableBatches,
  onUpdate,
  onReset,
  matchedCount,
}) => {
  const selectClass =
    'w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]';

  const inputClass =
    'w-full min-h-[42px] px-3 rounded-xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] text-xs text-[var(--color-text-primary)] af-tabular-num focus:outline-none focus:border-[var(--color-accent-primary)]';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Filter Transactions"
      subtitle={`${matchedCount.toLocaleString('en-IN')} transaction${matchedCount === 1 ? '' : 's'} currently match`}
      size="lg"
    >
      <div className="space-y-4 py-1" data-ui-v2="true">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Type */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Transaction Type
            </span>
            <select
              aria-label="Filter by transaction type"
              value={criteria.typeFilter}
              onChange={(e) =>
                onUpdate({ typeFilter: e.target.value as CashflowFilterCriteria['typeFilter'] })
              }
              className={selectClass}
            >
              <option value="ALL">All Types</option>
              <option value="INCOME">Income</option>
              <option value="EXPENSE">Expenses</option>
              <option value="TRANSFER">Transfers</option>
              <option value="CARD_PAYMENT">Credit Card Payments</option>
              <option value="INVESTMENT">Investments / SIP</option>
              <option value="REFUNDED">Has Refund</option>
              <option value="CASHBACK">Has Cashback</option>
              <option value="SMART_SPLIT">Smart Split</option>
            </select>
          </label>

          {/* Provenance & Accounting Mode */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Source &amp; Mode
            </span>
            <select
              aria-label="Filter by source and accounting mode"
              value={criteria.sourceFilter}
              onChange={(e) =>
                onUpdate({ sourceFilter: e.target.value as CashflowSourceFilter })
              }
              className={selectClass}
            >
              <option value="ALL">All Sources &amp; Modes</option>
              <option value="AFINITY_NATIVE">Native Afinity Entries</option>
              <option value="MONEY_MANAGER">Money Manager Imports</option>
              <option value="TRACKING_ONLY">Tracking Only (₹0 Balance Impact)</option>
              <option value="LINKED_ACCOUNTING">Linked Accounting</option>
            </select>
          </label>

          {/* Category */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Category
            </span>
            <select
              aria-label="Filter by category"
              value={criteria.categoryFilter}
              onChange={(e) =>
                onUpdate({ categoryFilter: e.target.value, subcategoryFilter: 'ALL' })
              }
              className={selectClass}
            >
              <option value="ALL">All Categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          {/* Subcategory */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Subcategory
            </span>
            <select
              aria-label="Filter by subcategory"
              value={criteria.subcategoryFilter}
              onChange={(e) => onUpdate({ subcategoryFilter: e.target.value })}
              className={selectClass}
            >
              <option value="ALL">All Subcategories</option>
              {availableSubcategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          </label>

          {/* Account */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Account / Source
            </span>
            <select
              aria-label="Filter by account"
              value={criteria.accountFilter}
              onChange={(e) => onUpdate({ accountFilter: e.target.value })}
              className={selectClass}
            >
              <option value="ALL">All Accounts</option>
              {availableAccounts.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>
          </label>

          {/* Import Batch */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Import Batch
            </span>
            <select
              aria-label="Filter by import batch"
              value={criteria.batchFilter}
              onChange={(e) => onUpdate({ batchFilter: e.target.value })}
              className={selectClass}
            >
              <option value="ALL">All Batches</option>
              {availableBatches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          {/* Min Amount */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Min Amount (₹)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="0"
              aria-label="Minimum amount"
              value={criteria.minAmount || ''}
              onChange={(e) => onUpdate({ minAmount: e.target.value })}
              className={inputClass}
            />
          </label>

          {/* Max Amount */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              Max Amount (₹)
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              placeholder="No limit"
              aria-label="Maximum amount"
              value={criteria.maxAmount || ''}
              onChange={(e) => onUpdate({ maxAmount: e.target.value })}
              className={inputClass}
            />
          </label>

          {/* From Date */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              From Date
            </span>
            <input
              type="date"
              aria-label="Filter from date"
              value={criteria.startDate || ''}
              onChange={(e) => onUpdate({ startDate: e.target.value })}
              className={inputClass}
            />
          </label>

          {/* To Date */}
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wider">
              To Date
            </span>
            <input
              type="date"
              aria-label="Filter to date"
              value={criteria.endDate || ''}
              onChange={(e) => onUpdate({ endDate: e.target.value })}
              className={inputClass}
            />
          </label>
        </div>

        <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-3 border-t border-[var(--color-divider)]">
          <button
            type="button"
            id="cashflow-filter-reset-btn"
            onClick={onReset}
            className="af-btn-secondary min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All</span>
          </button>
          <button
            type="button"
            id="cashflow-filter-apply-btn"
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
            style={{
              backgroundColor: 'var(--color-accent-primary)',
              color: 'var(--color-accent-contrast)',
            }}
          >
            Show {matchedCount.toLocaleString('en-IN')} Result{matchedCount === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </Modal>
  );
};
