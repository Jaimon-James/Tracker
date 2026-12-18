import type { ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import type { ISODate } from '../../db/types';
import { formatMonth, isISODate, isISOMonth, type ISOMonth } from '../../lib/dates';
import { recentMonths } from './insightsRoute';

interface PeriodNavProps {
  /** What a period is called in the button labels: "day", "week" or "month". */
  unit: string;
  onPrevious: () => void;
  /** Undefined when the next period would be in the future. */
  onNext?: () => void;
  /** The picker or label in the middle. */
  children: ReactNode;
}

/** Previous · current period · next. */
export function PeriodNav({ unit, onPrevious, onNext, children }: PeriodNavProps) {
  return (
    <nav className="day-nav period-nav" aria-label={`Choose a ${unit}`}>
      <button type="button" className="icon-btn" aria-label={`Previous ${unit}`} onClick={onPrevious}>
        <Icon name="chevronLeft" size={22} />
      </button>
      {children}
      <button type="button" className="icon-btn" aria-label={`Next ${unit}`} disabled={!onNext} onClick={onNext}>
        <Icon name="chevronRight" size={22} />
      </button>
    </nav>
  );
}

export function DayPicker({ date, today, onChange }: { date: ISODate; today: ISODate; onChange: (date: ISODate) => void }) {
  return (
    <label className="day-picker">
      <Icon name="calendar" size={18} />
      <span className="visually-hidden">Day</span>
      <input
        type="date"
        value={date}
        max={today}
        onChange={(event) => {
          const value = event.target.value;
          if (isISODate(value) && value <= today) onChange(value);
        }}
      />
    </label>
  );
}

/** A month picker: the last two years, plus the month shown if it is older. */
export function MonthPicker({ month, today, onChange }: { month: ISOMonth; today: ISODate; onChange: (month: ISOMonth) => void }) {
  const months = recentMonths(today);
  if (!months.includes(month)) months.push(month);
  return (
    <label className="day-picker month-picker">
      <Icon name="calendar" size={18} />
      <span className="visually-hidden">Month</span>
      <select
        value={month}
        onChange={(event) => {
          if (isISOMonth(event.target.value)) onChange(event.target.value);
        }}
      >
        {months.map((value) => (
          <option key={value} value={value}>
            {formatMonth(value)}
          </option>
        ))}
      </select>
    </label>
  );
}
