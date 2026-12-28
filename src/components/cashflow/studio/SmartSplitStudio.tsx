import React, { useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Divide,
  Plus,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { formatRupee } from '../../../utils/formatters';
import {
  computeEqualSplitPaise,
  computeProportionalAllocation,
  getPersonMonogram,
} from '../../../utils/khatabookStudio';
import { cn } from '../../../utils/cn';

export interface SmartSplitParticipantInput {
  id: string;
  personName: string;
  share: string;
}

interface SmartSplitStudioProps {
  isSplit: boolean;
  onToggleSplit: (checked: boolean) => void;
  totalAmount: number;
  myShare: string;
  myNumericShare: number;
  onMyShareChange: (value: string) => void;
  participants: SmartSplitParticipantInput[];
  onAddParticipant: () => void;
  onRemoveParticipant: (id: string) => void;
  onParticipantNameChange: (id: string, name: string) => void;
  onParticipantShareChange: (id: string, share: string) => void;
  onDistributeEqually: () => void;
  existingPeople: string[];
  duplicateParticipantNames: string[];
  hasSelfAsParticipant: boolean;
  hasEmptyParticipantName: boolean;
  hasInvalidParticipantShare: boolean;
  isSplitBalanced: boolean;
  isSplitValid: boolean;
  remainingBalance: number;
  splitMode?: 'equal' | 'custom';
  onSplitModeChange?: (mode: 'equal' | 'custom') => void;
}

export const SmartSplitStudio: React.FC<SmartSplitStudioProps> = ({
  isSplit,
  onToggleSplit,
  totalAmount,
  myShare,
  myNumericShare,
  onMyShareChange,
  participants,
  onAddParticipant,
  onRemoveParticipant,
  onParticipantNameChange,
  onParticipantShareChange,
  onDistributeEqually,
  existingPeople,
  duplicateParticipantNames,
  hasSelfAsParticipant,
  hasEmptyParticipantName,
  hasInvalidParticipantShare,
  isSplitBalanced,
  isSplitValid,
  remainingBalance,
  splitMode = 'equal',
  onSplitModeChange,
}) => {
  const parsedParticipants = useMemo(
    () =>
      participants.map((p) => ({
        id: p.id,
        name: p.personName,
        share: parseFloat(p.share) || 0,
      })),
    [participants]
  );

  const allocation = useMemo(
    () =>
      computeProportionalAllocation({
        totalAmount,
        myShare: myNumericShare,
        participants: parsedParticipants,
      }),
    [totalAmount, myNumericShare, parsedParticipants]
  );

  const equalPreview = useMemo(
    () => computeEqualSplitPaise(totalAmount, participants.length),
    [totalAmount, participants.length]
  );

  const validationMessage = useMemo(() => {
    if (totalAmount <= 0) return 'Enter total bill amount first';
    if (hasEmptyParticipantName) return 'Enter a name for every participant';
    if (duplicateParticipantNames.length > 0) {
      return `Duplicate participant "${duplicateParticipantNames[0]}"`;
    }
    if (hasSelfAsParticipant) return 'External participant cannot be "Me" or "You"';
    if (hasInvalidParticipantShare) return 'Participant share must exceed ₹0';
    if (remainingBalance > 0) return `Under-allocated by ${formatRupee(remainingBalance)}`;
    if (remainingBalance < 0) return `Over-allocated by ${formatRupee(Math.abs(remainingBalance))}`;
    return null;
  }, [
    totalAmount,
    hasEmptyParticipantName,
    duplicateParticipantNames,
    hasSelfAsParticipant,
    hasInvalidParticipantShare,
    remainingBalance,
  ]);

  return (
    <section
      aria-label="Smart Split Studio"
      data-ui-v2="true"
      className="rounded-2xl bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] p-3.5 sm:p-4 space-y-3.5"
    >
      {/* Header Toggle */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isSplit ? 'var(--color-accent-primary-soft)' : 'var(--color-bg-card)',
              borderColor: isSplit ? 'var(--color-accent-primary)' : 'var(--color-border-subtle)',
              color: isSplit ? 'var(--color-accent-primary)' : 'var(--color-warning)',
            }}
          >
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <label
              htmlFor="split-expense-toggle"
              className="text-xs font-semibold text-[var(--color-text-primary)] cursor-pointer block"
            >
              Split this expense
            </label>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              Personal share posts as expense · others become receivables
            </p>
          </div>
        </div>

        <button
          type="button"
          id="split-expense-toggle"
          role="switch"
          aria-checked={isSplit}
          onClick={() => onToggleSplit(!isSplit)}
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
            isSplit ? 'bg-[var(--color-accent-primary)]' : 'bg-[var(--color-border-strong)]'
          )}
        >
          <span
            className={cn(
              'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[var(--color-bg-elevated)] shadow transition-transform',
              isSplit ? 'translate-x-5' : 'translate-x-0'
            )}
          />
        </button>
      </div>

      {isSplit && (
        <div className="pt-3 border-t border-[var(--color-divider)] space-y-3.5">
          {/* Split Mode Bar & Participant Count */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center p-0.5 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] gap-0.5">
              <button
                type="button"
                id="split-equally-btn"
                onClick={() => {
                  onSplitModeChange?.('equal');
                  if (totalAmount > 0) onDistributeEqually();
                }}
                disabled={totalAmount <= 0}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-45',
                  splitMode === 'equal'
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <Divide className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Split Equally</span>
              </button>
              <button
                type="button"
                id="split-custom-mode-btn"
                onClick={() => onSplitModeChange?.('custom')}
                className={cn(
                  'min-h-[34px] px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors',
                  splitMode === 'custom'
                    ? 'bg-[var(--color-accent-primary)] text-[var(--color-accent-contrast)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                )}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Custom</span>
              </button>
            </div>

            <span className="text-[11px] text-[var(--color-text-muted)] af-tabular-num font-medium">
              {1 + participants.length} people · {participants.length} receivable{participants.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Proportional Allocation Visual Band */}
          {allocation.hasValidTotal && allocation.segments.length > 0 && (
            <div className="space-y-2 p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)]">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="af-editorial-eyebrow text-[var(--color-text-dim)]">
                  Allocation Breakdown
                </span>
                <span className="text-[var(--color-text-secondary)] af-tabular-num font-medium">
                  You {formatRupee(myNumericShare)} · Recover {formatRupee(allocation.recoverableTotal)}
                </span>
              </div>
              <div
                className="w-full h-2.5 rounded-full overflow-hidden flex bg-[var(--color-bg-subtle)]"
                role="img"
                aria-label="Proportional split allocation bar"
              >
                {allocation.segments.map((seg) => (
                  <div
                    key={seg.id}
                    className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                    style={{
                      width: `${Math.max(2, Math.min(100, seg.percentage))}%`,
                      backgroundColor: seg.toneVar,
                    }}
                    title={`${seg.label}: ${formatRupee(seg.amount)} (${seg.percentage.toFixed(1)}%)`}
                  />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] af-tabular-num">
                {allocation.segments.map((seg) => (
                  <span key={seg.id} className="inline-flex items-center gap-1.5 text-[var(--color-text-secondary)]">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: seg.toneVar }}
                      aria-hidden="true"
                    />
                    <span className="truncate max-w-[110px]">{seg.label}</span>
                    <span className="text-[var(--color-text-dim)]">{seg.percentage.toFixed(0)}%</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Exact-Paise Rounding Disclosure */}
          {splitMode === 'equal' && totalAmount > 0 && equalPreview.roundingAdjustmentPaise > 0 && (
            <div
              id="split-rounding-note"
              className="px-3 py-2 rounded-xl border text-[11px] text-[var(--color-text-secondary)] af-tabular-num"
              style={{
                backgroundColor: 'var(--color-bg-card)',
                borderColor: 'var(--color-border-subtle)',
              }}
            >
              Exact paise split: remainder of{' '}
              <strong className="text-[var(--color-text-primary)]">
                ₹{(equalPreview.roundingAdjustmentPaise / 100).toFixed(2)}
              </strong>{' '}
              assigned to your share so total strictly equals {formatRupee(totalAmount)}.
            </div>
          )}

          {/* Personal Share Row */}
          <div className="p-3 rounded-xl bg-[var(--color-bg-card)] border border-[var(--color-border-subtle)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 border"
                style={{
                  backgroundColor: 'var(--color-positive-soft)',
                  borderColor: 'var(--color-positive-border)',
                  color: 'var(--color-positive)',
                }}
                aria-hidden="true"
              >
                ME
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">Me (You)</div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">
                  Counts as personal expense
                </div>
              </div>
            </div>

            <div className="relative w-32 shrink-0">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs font-semibold">
                ₹
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                id="split-my-share-input"
                value={myShare}
                onChange={(e) => {
                  onSplitModeChange?.('custom');
                  onMyShareChange(e.target.value);
                }}
                placeholder="0.00"
                aria-label="My personal share amount"
                className="w-full min-h-[44px] pl-6 pr-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs font-semibold af-tabular-num text-right text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
              />
            </div>
          </div>

          {/* Participant Rows */}
          <div className="space-y-2">
            {participants.map((p, index) => {
              const trimmedName = p.personName.trim();
              const isDup =
                Boolean(trimmedName) &&
                duplicateParticipantNames.includes(trimmedName.toLowerCase());
              const isSelf = ['me', 'you', 'self'].includes(trimmedName.toLowerCase());
              const numericShare = parseFloat(p.share) || 0;
              const isInvalidShare = p.share !== '' && numericShare <= 0;
              const hasRowIssue = isDup || isSelf || isInvalidShare;

              return (
                <div
                  key={p.id}
                  className="p-3 rounded-xl bg-[var(--color-bg-card)] border space-y-2"
                  style={{
                    borderColor: hasRowIssue
                      ? 'var(--color-negative-border)'
                      : 'var(--color-border-subtle)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="hidden sm:flex w-8 h-8 rounded-full bg-[var(--color-bg-subtle)] border border-[var(--color-border-subtle)] items-center justify-center text-[10.5px] font-bold text-[var(--color-accent-primary)] shrink-0"
                      aria-hidden="true"
                    >
                      {getPersonMonogram(trimmedName || `P${index + 1}`)}
                    </div>
                    <input
                      type="text"
                      id={`split-person-input-${index}`}
                      value={p.personName}
                      onChange={(e) => onParticipantNameChange(p.id, e.target.value)}
                      placeholder={`Person ${index + 1}`}
                      list="khatabook-people-datalist"
                      maxLength={60}
                      aria-label={`Participant ${index + 1} name`}
                      className="flex-1 min-w-0 min-h-[44px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs text-[var(--color-text-primary)] placeholder:text-[var(--color-text-dim)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                    />
                    <div className="relative w-24 sm:w-28 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-muted)] text-xs font-semibold">
                        ₹
                      </span>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="any"
                        min="0.01"
                        id={`split-person-share-${index}`}
                        value={p.share}
                        onChange={(e) => {
                          onSplitModeChange?.('custom');
                          onParticipantShareChange(p.id, e.target.value);
                        }}
                        placeholder="0.00"
                        aria-label={`Participant ${index + 1} share`}
                        className="w-full min-h-[44px] pl-6 pr-2 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] text-base sm:text-xs font-semibold af-tabular-num text-right text-[var(--color-text-primary)] focus:outline-none focus:border-[var(--color-accent-primary)]"
                      />
                    </div>
                    {participants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveParticipant(p.id)}
                        aria-label={`Remove ${trimmedName || `participant ${index + 1}`}`}
                        className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-negative)] hover:bg-[var(--color-negative-soft)] cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {hasRowIssue && (
                    <p
                      className="text-[11px] font-medium flex items-center gap-1"
                      style={{ color: 'var(--color-negative)' }}
                      role="alert"
                    >
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {isSelf
                          ? 'Use "Me (You)" row for your own share.'
                          : isDup
                          ? 'This person is already listed in this split.'
                          : 'Share must be greater than ₹0.'}
                      </span>
                    </p>
                  )}

                  {/* Quick suggestions from existing Khatabook relationships */}
                  {!trimmedName && existingPeople.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {existingPeople
                        .filter(
                          (person) =>
                            !participants.some(
                              (other) =>
                                other.id !== p.id &&
                                other.personName.trim().toLowerCase() === person.toLowerCase()
                            )
                        )
                        .slice(0, 5)
                        .map((person) => (
                          <button
                            key={person}
                            type="button"
                            onClick={() => onParticipantNameChange(p.id, person)}
                            className="min-h-[30px] px-2.5 rounded-lg bg-[var(--color-bg-subtle)] hover:bg-[var(--color-bg-hover)] text-[11px] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer transition-colors"
                          >
                            {person}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <datalist id="khatabook-people-datalist">
            {existingPeople.map((person) => (
              <option key={person} value={person} />
            ))}
          </datalist>

          <button
            type="button"
            id="split-add-person-btn"
            onClick={onAddParticipant}
            className="w-full min-h-[44px] px-3 rounded-xl border border-dashed border-[var(--color-border-strong)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-accent-primary)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Person</span>
          </button>

          {/* Live Split Balance & Accounting Summary */}
          <div
            id="split-live-summary-card"
            className="p-3.5 rounded-xl border text-xs space-y-2.5 af-tabular-num"
            style={{
              backgroundColor: isSplitValid
                ? 'var(--color-positive-soft)'
                : 'var(--color-bg-card)',
              borderColor: isSplitValid
                ? 'var(--color-positive-border)'
                : 'var(--color-border-subtle)',
            }}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">Total Bill</div>
                <div className="font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(totalAmount)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">Allocated</div>
                <div className="font-semibold text-[var(--color-text-primary)]">
                  {formatRupee(allocation.allocatedTotal)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] text-[var(--color-text-muted)]">
                  {remainingBalance < 0 ? 'Excess' : 'Remaining'}
                </div>
                <div
                  className="font-semibold"
                  style={{
                    color: isSplitBalanced
                      ? 'var(--color-positive)'
                      : remainingBalance < 0
                      ? 'var(--color-negative)'
                      : 'var(--color-warning)',
                  }}
                >
                  {formatRupee(Math.abs(remainingBalance))}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-medium flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--color-divider)]">
              {isSplitValid ? (
                <span
                  style={{ color: 'var(--color-positive)' }}
                  className="inline-flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Split balances total bill</span>
                </span>
              ) : (
                <span
                  style={{ color: 'var(--color-negative)' }}
                  className="inline-flex items-center gap-1.5"
                  role="alert"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{validationMessage}</span>
                </span>
              )}

              {totalAmount > 0 && allocation.recoverableTotal > 0 && (
                <span className="text-[10.5px] text-[var(--color-text-muted)]">
                  Receivables: {formatRupee(allocation.recoverableTotal)}
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
