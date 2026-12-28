import React, { useMemo, useState } from 'react';
import { Calculator, Check, Delete, X } from 'lucide-react';
import { evaluateAmountExpression } from '../../../utils/transactionStudio';
import { formatExactRupee } from '../../../utils/formatters';
import { cn } from '../../../utils/cn';

interface StudioAmountHeroProps {
  id?: string;
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  tone?: 'expense' | 'income' | 'neutral' | 'investment';
  presets?: number[];
  presetMode?: 'add' | 'set';
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  rightSlot?: React.ReactNode;
  enableCalculator?: boolean;
  calculatorToggleId?: string;
  placeholder?: string;
}

export const StudioAmountHero: React.FC<StudioAmountHeroProps> = ({
  id = 'studio-amount-input',
  label,
  value,
  onChange,
  tone = 'neutral',
  presets = [],
  presetMode = 'add',
  error,
  disabled = false,
  autoFocus = false,
  rightSlot,
  enableCalculator = true,
  calculatorToggleId = 'studio-calculator-toggle',
  placeholder = '0.00',
}) => {
  const [calcOpen, setCalcOpen] = useState(false);
  const [expr, setExpr] = useState('');

  const toneColor =
    tone === 'expense'
      ? 'var(--color-negative)'
      : tone === 'income'
      ? 'var(--color-positive)'
      : tone === 'investment'
      ? 'var(--color-accent-primary)'
      : 'var(--color-text-primary)';

  const toneSoft =
    tone === 'expense'
      ? 'var(--color-negative-soft)'
      : tone === 'income'
      ? 'var(--color-positive-soft)'
      : 'var(--color-bg-subtle)';

  const toneBorder = error
    ? 'var(--color-negative-border)'
    : tone === 'expense'
    ? 'var(--color-negative-border)'
    : tone === 'income'
    ? 'var(--color-positive-border)'
    : 'var(--color-border-default)';

  const calcResult = useMemo(() => {
    if (!expr.trim()) return null;
    return evaluateAmountExpression(expr);
  }, [expr]);

  const numericValue = useMemo(() => {
    const cleaned = (value || '').replace(/[₹,\s]/g, '');
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [value]);

  const handleToggleCalc = () => {
    if (!calcOpen) {
      setExpr(value && value.trim() ? value.trim() : '');
    }
    setCalcOpen((v) => !v);
  };

  const handleApplyCalc = () => {
    if (calcResult && calcResult.ok) {
      onChange(String(calcResult.value));
      setExpr('');
      setCalcOpen(false);
    }
  };

  const handleCalcKey = (key: string) => {
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === 'BS') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    setExpr((prev) => prev + key);
  };

  const handlePresetClick = (preset: number) => {
    if (presetMode === 'set') {
      onChange(String(preset));
      return;
    }
    const next = Math.round((numericValue + preset) * 100) / 100;
    onChange(String(next));
  };

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 transition-colors space-y-3"
      style={{
        backgroundColor: toneSoft,
        borderColor: toneBorder,
      }}
      data-ui-v2="true"
    >
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="af-editorial-eyebrow text-[var(--color-text-secondary)]"
        >
          {label}
        </label>
        <div className="flex items-center gap-2">
          {rightSlot}
          {enableCalculator && (
            <button
              type="button"
              id={calculatorToggleId}
              onClick={handleToggleCalc}
              disabled={disabled}
              aria-expanded={calcOpen}
              aria-label="Toggle arithmetic calculator"
              className={cn(
                'min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap',
                calcOpen
                  ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                  : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-card)]'
              )}
            >
              <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Calc</span>
            </button>
          )}
        </div>
      </div>

      {/* Flagship Fraunces Amount Input */}
      <div className="flex items-baseline gap-2 border-b border-[var(--color-divider)] pb-2.5">
        <span
          className="font-display text-2xl sm:text-3xl font-normal select-none shrink-0"
          style={{ color: toneColor }}
          aria-hidden="true"
        >
          ₹
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          disabled={disabled}
          value={value}
          onChange={(e) => {
            const raw = e.target.value;
            // Allow digits, single decimal dot, and empty string; keep typing responsive
            if (raw === '' || /^\d*\.?\d{0,2}$/.test(raw) || /^\d*\.?\d*$/.test(raw)) {
              onChange(raw);
            }
          }}
          placeholder={placeholder}
          aria-invalid={Boolean(error)}
          className="w-full min-w-0 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 font-display text-3xl sm:text-4xl font-medium tracking-tight af-tabular-num placeholder:opacity-30"
          style={{ color: numericValue > 0 ? toneColor : 'var(--color-text-primary)' }}
        />
        {numericValue > 0 && !disabled && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Clear amount"
            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-card)] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Inline Validation Message */}
      {error && (
        <p className="text-xs font-medium" style={{ color: 'var(--color-negative)' }} role="alert">
          {error}
        </p>
      )}

      {/* Optional Quick Arithmetic Calculator Helper */}
      {calcOpen && (
        <div
          id="studio-calculator-panel"
          className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] space-y-2.5"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              id="studio-calculator-expression"
              value={expr}
              onChange={(e) => setExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleApplyCalc();
                } else if (e.key === 'Escape') {
                  e.stopPropagation();
                  setCalcOpen(false);
                }
              }}
              placeholder="e.g. 250 + 120 + 80"
              aria-label="Arithmetic amount expression"
              className="flex-1 min-w-0 min-h-[42px] px-3 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-sm font-mono text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
            />
            <button
              type="button"
              id="studio-calculator-apply"
              onClick={handleApplyCalc}
              disabled={!calcResult || !calcResult.ok}
              className="min-h-[42px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--color-accent-primary)',
                color: 'var(--color-accent-contrast)',
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>Apply</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs af-tabular-num min-h-[20px]">
            {calcResult ? (
              calcResult.ok === true ? (
                <span className="font-semibold" style={{ color: 'var(--color-positive)' }}>
                  = {formatExactRupee(calcResult.value)}
                </span>
              ) : (
                <span style={{ color: 'var(--color-negative)' }}>{calcResult.error}</span>
              )
            ) : (
              <span className="text-[var(--color-text-dim)] text-[11px]">
                Supports +, −, ×, ÷, decimals, and parentheses
              </span>
            )}
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {[' + ', ' - ', ' * ', ' / ', 'BS', '(', ')', '.', 'C'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleCalcKey(k)}
                className="min-h-[38px] rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-xs font-semibold text-[var(--color-text-primary)] flex items-center justify-center cursor-pointer transition-colors"
                aria-label={k === 'BS' ? 'Backspace' : k === 'C' ? 'Clear expression' : k.trim()}
              >
                {k === 'BS' ? (
                  <Delete className="w-3.5 h-3.5" />
                ) : k === ' * ' ? (
                  '×'
                ) : k === ' / ' ? (
                  '÷'
                ) : k === ' - ' ? (
                  '−'
                ) : (
                  k.trim()
                )}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCalcOpen(false)}
              className="min-h-[38px] rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] border border-[var(--color-border-subtle)] text-[11px] font-semibold text-[var(--color-text-muted)] flex items-center justify-center cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Subtle Quick-Increment Text Strip (avoids heavy badge walls) */}
      {presets.length > 0 && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
          <span className="text-[11px] text-[var(--color-text-dim)] font-medium">
            {presetMode === 'add' ? 'Quick add:' : 'Quick set:'}
          </span>
          <div className="flex items-center gap-1 flex-wrap">
            {presets.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={disabled}
                onClick={() => handlePresetClick(preset)}
                className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold af-tabular-num text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-card)] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                {presetMode === 'add' ? `+₹${preset.toLocaleString('en-IN')}` : `₹${preset.toLocaleString('en-IN')}`}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
