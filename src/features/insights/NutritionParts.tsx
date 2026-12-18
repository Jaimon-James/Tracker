import { useState } from 'react';
import { Icon, type IconName } from '../../components/Icon';
import { Link } from '../../components/Link';
import type { ISODate, Nutrients } from '../../db/types';
import { addDays, formatLongDate, formatShortDate, parseISODate } from '../../lib/dates';
import { ADHERENCE_LABELS, macroSplit, MACRO_LABELS, type Adherence, type DayNutrition, type Macro } from '../../lib/nutritionInsights';
import { dayPath } from '../today/day';
import { ADHERENCE_RULE, dayTotalsText, gapText, gramsText, kcalText } from './format';

/* --------------------------------------------------------------- Adherence */

const ADHERENCE_ICONS: Record<Adherence, IconName> = {
  on: 'check',
  close: 'target',
  off: 'x',
  no_goal: 'info',
  not_logged: 'info',
};

/** A level of goal adherence: its swatch from the calendar, an icon and its name. */
export function AdherenceBadge({ level }: { level: Adherence }) {
  return (
    <span className="adherence-badge">
      <span className={`adherence-swatch level-${level}`} aria-hidden="true" />
      <Icon name={ADHERENCE_ICONS[level]} size={16} />
      {ADHERENCE_LABELS[level]}
    </span>
  );
}

/* ----------------------------------------------------------- Goal meter */

/** How far a total got towards its goal: a bar with the goal marked on it. */
export function GoalMeter({ value, goal, label }: { value: number; goal: number; label: string }) {
  const scale = Math.max(value, goal) * 1.1 || 1;
  return (
    <div className="goal-meter series-1" role="img" aria-label={label}>
      <span className="goal-meter-fill" style={{ width: `${(value / scale) * 100}%` }} />
      <span className="goal-meter-goal" style={{ left: `${(goal / scale) * 100}%` }} />
    </div>
  );
}

/** Calories and protein for a day against the day's goal. */
export function TotalsCard({ day, level }: { day: DayNutrition; level: Adherence }) {
  const { totals, goal } = day;
  return (
    <section className="card" aria-labelledby="day-totals-title">
      <div className="card-head">
        <h2 className="card-title" id="day-totals-title">
          {goal ? 'Totals against the goal' : 'Totals'}
        </h2>
        {goal && <AdherenceBadge level={level} />}
      </div>
      <div className="stats goal-stats">
        <GoalStat name="Calories" value={totals.kcal} goal={goal?.calorieGoal} format={kcalText} />
        <GoalStat name="Protein" value={totals.proteinG} goal={goal?.proteinGoalG} format={gramsText} />
      </div>
      {goal ? (
        <p className="muted small summary-note">{ADHERENCE_RULE}</p>
      ) : (
        <p className="muted small summary-note">
          No goal for this day. <Link to="/goals">Choose a plan</Link> to compare against one.
        </p>
      )}
    </section>
  );
}

function GoalStat({
  name,
  value,
  goal,
  format,
}: {
  name: string;
  value: number;
  goal?: number;
  format: (value: number) => string;
}) {
  return (
    <div className="stat">
      <p className="stat-label">{name}</p>
      <p className="stat-value">{format(value)}</p>
      {goal !== undefined && (
        <>
          <GoalMeter value={value} goal={goal} label={`${name}: ${format(value)} of ${format(goal)}`} />
          <p className="stat-note">
            Goal {format(goal)} · {gapText(value, goal, format)}
          </p>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ Macro split */

const MACRO_SLOTS: Record<Macro, 1 | 2 | 3> = { protein: 1, carbs: 2, fat: 3 };

/** Where the day's energy came from: one bar split by macro, with a table of the amounts. */
export function MacroSplitCard({ totals, missing }: { totals: Nutrients; missing: number }) {
  const parts = macroSplit(totals);
  const [active, setActive] = useState<Macro | null>(null);

  return (
    <section className="card" aria-labelledby="macro-title">
      <h2 className="card-title" id="macro-title">
        Macro split
      </h2>
      {!parts ? (
        <p className="muted small">No protein, carbs or fat logged.</p>
      ) : (
        <>
          <p className="muted small card-intro">Share of the energy from protein, carbs and fat.</p>
          <div
            className="macro-bar"
            role="img"
            aria-label={parts.map((part) => `${MACRO_LABELS[part.macro]} ${part.percent}%`).join(', ')}
            onPointerLeave={() => setActive(null)}
          >
            {parts
              .filter((part) => part.kcal > 0)
              .map((part) => (
                <span
                  key={part.macro}
                  className={`macro-segment series-${MACRO_SLOTS[part.macro]}${active === part.macro ? ' is-active' : ''}`}
                  style={{ flexGrow: part.kcal }}
                  onPointerEnter={() => setActive(part.macro)}
                  onPointerDown={() => setActive(part.macro)}
                />
              ))}
          </div>
          <table className="macro-table">
            <caption className="visually-hidden">Macro split</caption>
            <thead>
              <tr>
                <th scope="col">Macro</th>
                <th scope="col" className="num">
                  Amount
                </th>
                <th scope="col" className="num">
                  Energy
                </th>
                <th scope="col" className="num">
                  Share
                </th>
              </tr>
            </thead>
            <tbody>
              {parts.map((part) => (
                <tr key={part.macro} className={active === part.macro ? 'is-active' : undefined}>
                  <th scope="row">
                    <span className={`chart-swatch series-${MACRO_SLOTS[part.macro]}`} aria-hidden="true" />
                    {MACRO_LABELS[part.macro]}
                  </th>
                  <td className="num">{gramsText(part.grams)}</td>
                  <td className="num">{kcalText(part.kcal)}</td>
                  <td className="num">
                    <strong>{part.percent}%</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {missing > 0 && (
            <p className="muted small summary-note">
              {missing === 1 ? '1 food has' : `${missing} foods have`} no carbs or fat on record, so the split can't
              count them.
            </p>
          )}
        </>
      )}
    </section>
  );
}

/* --------------------------------------------------------- Adherence calendar */

const CALENDAR_LEVELS: readonly Adherence[] = ['off', 'close', 'on', 'no_goal', 'not_logged'];
/** A Monday, for the weekday headings. */
const A_MONDAY = '2024-01-01';

/**
 * The period as a calendar, each day coloured by how close it came to the goal. Tap,
 * hover or focus a day to read its totals; the link opens its food diary.
 */
export function AdherenceCalendar({
  days,
  start,
  last,
  today,
  levels,
}: {
  days: readonly DayNutrition[];
  start: ISODate;
  last: ISODate;
  today: ISODate;
  levels: ReadonlyMap<ISODate, Adherence>;
}) {
  const [selected, setSelected] = useState<ISODate | null>(null);
  const byDate = new Map(days.map((day) => [day.date, day]));
  const lead = (parseISODate(start).getDay() + 6) % 7;
  const cells: (ISODate | null)[] = Array.from({ length: lead }, () => null);
  for (let date = start; date <= last; date = addDays(date, 1)) cells.push(date);

  const weekdays = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(parseISODate(addDays(A_MONDAY, index))),
  );
  const weekdayNames = Array.from({ length: 7 }, (_, index) =>
    new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(parseISODate(addDays(A_MONDAY, index))),
  );
  const shownLevels = CALENDAR_LEVELS.filter(
    (level) => level !== 'no_goal' || [...levels.values()].includes('no_goal'),
  );
  const selectedDay = selected ? byDate.get(selected) : undefined;
  const selectedLevel = selected ? levels.get(selected) : undefined;

  return (
    <>
      <div className="calendar" role="group" aria-label="Goal adherence by day">
        {weekdays.map((letter, index) => (
          <span key={index} className="calendar-weekday" aria-hidden="true" title={weekdayNames[index]}>
            {letter}
          </span>
        ))}
        {cells.map((date, index) => {
          if (!date) return <span key={`lead-${index}`} className="calendar-cell is-empty" aria-hidden="true" />;
          const level = levels.get(date);
          if (date > today || !level) {
            return (
              <span key={date} className="calendar-cell is-future" aria-hidden="true">
                {Number(date.slice(8))}
              </span>
            );
          }
          return (
            <button
              key={date}
              type="button"
              className={`calendar-cell level-${level}${date === today ? ' is-today' : ''}`}
              aria-pressed={selected === date}
              aria-label={`${formatShortDate(date, today)}: ${ADHERENCE_LABELS[level]}`}
              onClick={() => setSelected(date)}
              onFocus={() => setSelected(date)}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse') setSelected(date);
              }}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>

      <div className="calendar-readout" aria-live="polite">
        {selected && selectedDay && selectedLevel ? (
          <>
            <p className="calendar-readout-title">
              <strong>{formatLongDate(selected)}</strong>
              <AdherenceBadge level={selectedLevel} />
            </p>
            <p className="muted small">
              {selectedDay.foods > 0 ? dayTotalsText(selectedDay) : 'No food logged on this day.'}
            </p>
            <Link to={dayPath(selected, today)} className="btn btn-sm">
              Open this day
            </Link>
          </>
        ) : (
          <p className="muted small">Tap a day to see its totals.</p>
        )}
      </div>

      <ul className="calendar-legend" aria-label="Legend">
        {shownLevels.map((level) => (
          <li key={level}>
            <span className={`adherence-swatch level-${level}`} aria-hidden="true" />
            {ADHERENCE_LABELS[level]}
          </li>
        ))}
      </ul>
    </>
  );
}
