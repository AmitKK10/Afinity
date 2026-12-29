import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { ScheduledEventOccurrence } from '../../../types';
import { formatRupee } from '../../../utils/formatters';
import {
  buildCalendarMonthGrid,
  formatLocalDateFull,
} from '../../../utils/financialHorizon';
import { HorizonOccurrenceRow } from './HorizonOccurrenceRow';
import { cn } from '../../../utils/cn';

interface HorizonCalendarPanelProps {
  year: number;
  monthIndex: number;
  occurrences: ScheduledEventOccurrence[];
  todayKey: string;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onJumpToday: () => void;
  onRecord?: (occ: ScheduledEventOccurrence) => void;
  onSkip?: (occ: ScheduledEventOccurrence) => void;
  onUnskip?: (occ: ScheduledEventOccurrence) => void;
  onInspectTransaction?: (occ: ScheduledEventOccurrence) => void;
  onOpenDetails?: (occ: ScheduledEventOccurrence) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const HorizonCalendarPanel: React.FC<HorizonCalendarPanelProps> = ({
  year,
  monthIndex,
  occurrences,
  todayKey,
  selectedDateKey,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onJumpToday,
  onRecord,
  onSkip,
  onUnskip,
  onInspectTransaction,
  onOpenDetails,
}) => {
  const cells = useMemo(
    () => buildCalendarMonthGrid(year, monthIndex, occurrences, todayKey),
    [year, monthIndex, occurrences, todayKey]
  );

  const monthTitle = useMemo(() => {
    const d = new Date(year, monthIndex, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [year, monthIndex]);

  const selectedOccurrences = useMemo(
    () => occurrences.filter((o) => o.date === selectedDateKey),
    [occurrences, selectedDateKey]
  );

  const selectedSummary = useMemo(() => {
    let plannedOutflow = 0;
    let plannedInflow = 0;
    let recordedCount = 0;
    let pendingCount = 0;
    for (const o of selectedOccurrences) {
      if (o.status === 'RECORDED') {
        recordedCount += 1;
      } else if (o.status !== 'SKIPPED') {
        pendingCount += 1;
        if (o.type === 'INCOME') plannedInflow += Number(o.amount || 0);
        else if (o.type !== 'TRANSFER') plannedOutflow += Number(o.amount || 0);
      }
    }
    return { plannedOutflow, plannedInflow, recordedCount, pendingCount };
  }, [selectedOccurrences]);

  return (
    <div
      id="financial-horizon-calendar-panel"
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
    >
      {/* Interactive Monthly Calendar Grid (7 cols) */}
      <section
        className="lg:col-span-7 af-card rounded-3xl p-4 sm:p-6 space-y-4 min-w-0"
        aria-label={`Financial calendar for ${monthTitle}`}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-divider)]">
          <div>
            <span className="af-editorial-eyebrow text-[var(--color-text-muted)] block">
              Monthly Grid
            </span>
            <h3 className="font-heading text-xl font-semibold text-[var(--color-text-primary)]">
              {monthTitle}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Previous calendar month"
              className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onJumpToday}
              className="af-btn-secondary min-h-[36px] px-3 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Next calendar month"
              className="af-btn-secondary w-9 h-9 rounded-lg flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="text-[11px] font-semibold text-[var(--color-text-dim)] py-1.5 min-w-0"
            >
              <span className="sm:hidden">{wd[0]}</span>
              <span className="hidden sm:inline">{wd}</span>
            </div>
          ))}
        </div>

        {/* Calendar Cells — clean, uncrowded rhythm */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="grid">
          {cells.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey;
            const eventCount = cell.occurrences.length;
            return (
              <button
                key={cell.dateKey}
                type="button"
                role="gridcell"
                id={`cal-day-${cell.dateKey}`}
                aria-selected={isSelected}
                aria-label={`${formatLocalDateFull(cell.dateKey)}${
                  eventCount > 0 ? `, ${eventCount} scheduled event${eventCount === 1 ? '' : 's'}` : ''
                }${cell.hasOverdue ? ', has overdue' : ''}`}
                onClick={() => onSelectDate(cell.dateKey)}
                className={cn(
                  'min-w-0 overflow-hidden min-h-[48px] sm:min-h-[64px] p-1 sm:p-2 rounded-xl border text-left flex flex-col justify-between transition-colors cursor-pointer relative',
                  !cell.inCurrentMonth && 'opacity-35',
                  isSelected
                    ? 'border-[var(--color-accent-primary)] bg-[var(--color-accent-primary-soft)]'
                    : cell.isToday
                    ? 'border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]'
                    : eventCount > 0
                    ? 'border-[var(--color-border-subtle)] bg-[var(--color-bg-subtle)]/40 hover:bg-[var(--color-bg-subtle)]'
                    : 'border-transparent hover:border-[var(--color-divider)] hover:bg-[var(--color-bg-subtle)]'
                )}
              >
                <span
                  className={cn(
                    'text-[11px] sm:text-[13px] af-tabular-num leading-none',
                    isSelected || cell.isToday
                      ? 'font-bold text-[var(--color-accent-primary)]'
                      : 'font-medium text-[var(--color-text-primary)]'
                  )}
                >
                  {cell.dayNumber}
                </span>

                {/* Minimal geometric type indicators + subtle count on bottom row */}
                {eventCount > 0 ? (
                  <div className="flex items-center justify-between gap-1 w-full mt-1">
                    <div className="flex items-center gap-0.5 sm:gap-1 flex-wrap min-w-0">
                      {cell.hasOverdue && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-sm shrink-0"
                          style={{ backgroundColor: 'var(--color-negative)' }}
                          aria-hidden="true"
                        />
                      )}
                      {cell.hasExpense && !cell.hasOverdue && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-negative)' }}
                          aria-hidden="true"
                        />
                      )}
                      {cell.hasCard && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-warning)' }}
                          aria-hidden="true"
                        />
                      )}
                      {cell.hasSip && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-accent-primary)' }}
                          aria-hidden="true"
                        />
                      )}
                      {cell.hasIncome && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-positive)' }}
                          aria-hidden="true"
                        />
                      )}
                      {cell.hasTransfer && (
                        <span
                          className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--color-text-dim)' }}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    {eventCount > 1 && (
                      <span className="hidden sm:inline text-[10px] font-medium af-tabular-num text-[var(--color-text-dim)] leading-none shrink-0">
                        {eventCount}
                      </span>
                    )}
                  </div>
                ) : (
                  <span className="h-2" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>

        {/* Accessible Legend */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-3 border-t border-[var(--color-divider)] text-[11px] text-[var(--color-text-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-negative)' }} />
            Bills &amp; Overdue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-warning)' }} />
            Card Dues
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-accent-primary)' }} />
            SIP Mandates
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-positive)' }} />
            Expected Income
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-text-dim)' }} />
            Transfers
          </span>
        </div>
      </section>

      {/* Selected-Day Financial Agenda (5 cols) */}
      <section
        id="horizon-selected-day-agenda"
        className="lg:col-span-5 af-card rounded-3xl p-4 sm:p-6 space-y-4 min-w-0"
        aria-label="Selected day agenda"
      >
        <div className="pb-3 border-b border-[var(--color-divider)] flex items-start justify-between gap-3">
          <div>
            <span className="af-editorial-eyebrow text-[var(--color-accent-primary)] block">
              Selected Day Agenda
            </span>
            <h3 className="font-heading text-xl font-semibold text-[var(--color-text-primary)] mt-0.5">
              {formatLocalDateFull(selectedDateKey)}
            </h3>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              {selectedSummary.pendingCount} pending · {selectedSummary.recordedCount} recorded
            </p>
          </div>
          {(selectedSummary.plannedOutflow > 0 || selectedSummary.plannedInflow > 0) && (
            <div className="text-right shrink-0 space-y-0.5">
              {selectedSummary.plannedOutflow > 0 && (
                <div className="font-heading text-sm font-semibold text-[var(--color-text-primary)] af-tabular-num">
                  −{formatRupee(selectedSummary.plannedOutflow)}
                </div>
              )}
              {selectedSummary.plannedInflow > 0 && (
                <div className="font-heading text-xs font-semibold text-[var(--color-positive)] af-tabular-num">
                  +{formatRupee(selectedSummary.plannedInflow)}
                </div>
              )}
            </div>
          )}
        </div>

        {selectedOccurrences.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <CalendarIcon className="w-7 h-7 text-[var(--color-text-dim)] mx-auto" aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              Nothing scheduled on this date
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Select another marked day on the calendar to review obligations or record payments.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--color-divider)]">
            {selectedOccurrences.map((occ) => (
              <HorizonOccurrenceRow
                key={occ.id}
                occurrence={occ}
                compact
                onRecord={onRecord}
                onSkip={onSkip}
                onUnskip={onUnskip}
                onInspectTransaction={onInspectTransaction}
                onOpenDetails={onOpenDetails}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
