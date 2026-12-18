import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { ColumnChart } from '../../components/charts/ColumnChart';
import { ChartTable } from '../../components/charts/ChartParts';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { Segmented } from '../../components/Segmented';
import { useExercises } from '../../db/exercises';
import { useAllSets, useWorkoutRange } from '../../db/insights';
import type { BodyPart, Exercise, ExerciseSet, ISODate, WeightUnit } from '../../db/types';
import { addMonths, describeDay, formatMonth, formatMonthShort, monthEnd, monthOf, monthStart, type ISOMonth } from '../../lib/dates';
import { bodyPartLabel } from '../../lib/exercises';
import { fromKg } from '../../lib/units';
import { formatMinutes, formatVolume } from '../../lib/workout';
import {
  exerciseProgress,
  personalRecords,
  trackingFromSessions,
  trainedExercises,
  workoutMonths,
} from '../../lib/workoutInsights';
import { MonthPicker, PeriodNav } from './PeriodNav';
import { recordValueText } from './recordText';

const CHART_MONTHS = 12;

const MEASURES = [
  { value: 'sessions', label: 'Workouts' },
  { value: 'volume', label: 'Volume' },
] as const;

type Measure = (typeof MEASURES)[number]['value'];

/** Workouts in a month, the last twelve months, body parts trained and exercise progress. */
export function WorkoutInsights({
  month,
  today,
  onMonth,
}: {
  month: ISOMonth;
  today: ISODate;
  onMonth: (month: ISOMonth) => void;
}) {
  const next = addMonths(month, 1);
  return (
    <>
      <PeriodNav
        unit="month"
        onPrevious={() => onMonth(addMonths(month, -1))}
        onNext={next <= monthOf(today) ? () => onMonth(next) : undefined}
      >
        <MonthPicker month={month} today={today} onChange={onMonth} />
      </PeriodNav>
      <MonthSummary key={month} month={month} />
      <ExerciseProgressList today={today} />
    </>
  );
}

function MonthSummary({ month }: { month: ISOMonth }) {
  const { settings } = useAppData();
  const [measure, setMeasure] = useState<Measure>('sessions');
  const months = Array.from({ length: CHART_MONTHS }, (_, index) => addMonths(month, index - CHART_MONTHS + 1));
  const data = useWorkoutRange(monthStart(months[0]), monthEnd(month));
  const exercises = useExercises();
  if (!data || !exercises) return <div className="insights-loading" />;

  const parts = new Map(exercises.map((exercise) => [exercise.id, exercise.bodyPart]));
  const summary = workoutMonths(months, data.sessions, data.exercises, data.sets, (id) => parts.get(id));
  const current = summary[summary.length - 1];
  const unit = settings.weightUnit;
  const name = formatMonth(month);

  return (
    <>
      <section className="card" aria-labelledby="workout-month-title">
        <h2 className="card-title" id="workout-month-title">
          {name} at a glance
        </h2>
        {current.sessions === 0 ? (
          <p className="muted small">No finished workouts in {name}.</p>
        ) : (
          <div className="stats">
            <div className="stat">
              <p className="stat-label">Workouts</p>
              <p className="stat-value">{current.sessions}</p>
              <p className="stat-note">finished</p>
            </div>
            <div className="stat">
              <p className="stat-label">Total volume</p>
              <p className="stat-value">{formatVolume(current.volumeKg, unit)}</p>
              <p className="stat-note">weight × reps, warm-ups left out</p>
            </div>
            <div className="stat">
              <p className="stat-label">Time trained</p>
              <p className="stat-value">{current.timedSessions > 0 ? formatMinutes(current.durationSec) : '–'}</p>
              <p className="stat-note">
                {current.timedSessions === current.sessions
                  ? 'all workouts timed'
                  : `${current.timedSessions} of ${current.sessions} workouts timed`}
              </p>
            </div>
            <div className="stat">
              <p className="stat-label">Working sets</p>
              <p className="stat-value">{current.workingSets}</p>
              <p className="stat-note">warm-up sets left out</p>
            </div>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="body-parts-title">
        <h2 className="card-title" id="body-parts-title">
          Body parts trained
        </h2>
        {current.bodyParts.length === 0 ? (
          <p className="muted small">Body parts appear here once you finish a workout in {name}.</p>
        ) : (
          <>
            <p className="muted small card-intro">
              How many of the {current.sessions} {current.sessions === 1 ? 'workout' : 'workouts'} in {name} trained
              each body part.
            </p>
            <BodyPartBars parts={current.bodyParts} total={current.sessions} />
          </>
        )}
      </section>

      <section className="card" aria-labelledby="months-title">
        <div className="card-head">
          <h2 className="card-title" id="months-title">
            Last {CHART_MONTHS} months
          </h2>
        </div>
        <span id="measure-label" className="visually-hidden">
          Measure
        </span>
        <Segmented value={measure} options={MEASURES} onChange={setMeasure} labelledBy="measure-label" />
        <div className="chart-gap" />
        <ColumnChart
          key={measure}
          data={summary.map((item) => ({
            key: item.month,
            label: formatMonthShort(item.month),
            title: formatMonth(item.month),
            value: measure === 'sessions' ? item.sessions : volumeIn(item.volumeKg, unit),
          }))}
          label={measure === 'sessions' ? 'Finished workouts each month' : 'Total volume each month'}
          seriesName={measure === 'sessions' ? 'Workouts' : 'Volume'}
          formatValue={(value) =>
            measure === 'sessions' ? `${value} ${value === 1 ? 'workout' : 'workouts'}` : `${new Intl.NumberFormat().format(value)} ${unit}`
          }
          formatTick={(value) => compactNumber(value)}
          minLabelWidth={34}
        />
        <ChartTable
          caption="Workouts and volume each month"
          columns={['Month', 'Workouts', 'Volume', 'Working sets']}
          rows={summary.map((item) => ({
            key: item.month,
            cells: [formatMonth(item.month), String(item.sessions), formatVolume(item.volumeKg, unit), String(item.workingSets)],
          }))}
        />
      </section>
    </>
  );
}

const volumeIn = (kg: number, unit: WeightUnit) => Math.round(fromKg(kg, unit));

/** 12500 → "12.5k", for axis ticks. */
function compactNumber(value: number): string {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** Body parts as bars ranked by how often they were trained, each labelled with its count. */
function BodyPartBars({ parts, total }: { parts: readonly { bodyPart: BodyPart; sessions: number }[]; total: number }) {
  const most = Math.max(...parts.map((part) => part.sessions));
  return (
    <ul className="bar-list series-1">
      {parts.map((part) => (
        <li key={part.bodyPart}>
          <span className="bar-list-label">{bodyPartLabel(part.bodyPart)}</span>
          <span className="bar-list-track" aria-hidden="true">
            <span className="bar-list-bar" style={{ width: `${(part.sessions / most) * 100}%` }} />
          </span>
          <span className="bar-list-value">
            {part.sessions}
            <span className="visually-hidden"> of {total} workouts</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Exercises with sets logged, most recent first, each opening its progress and records. */
function ExerciseProgressList({ today }: { today: ISODate }) {
  const { settings } = useAppData();
  const data = useAllSets();
  const exercises = useExercises();
  if (!data || !exercises) return null;

  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const setsById = new Map<string, ExerciseSet[]>();
  for (const set of data.sets) {
    const list = setsById.get(set.exerciseId);
    if (list) list.push(set);
    else setsById.set(set.exerciseId, [set]);
  }
  const trained = trainedExercises(data.sets);

  return (
    <section aria-labelledby="exercise-progress-title">
      <h2 className="section-title" id="exercise-progress-title">
        Exercise progress
      </h2>
      {trained.length === 0 ? (
        <p className="muted small history-empty">
          Exercises you log appear here with their personal records and progress charts.
        </p>
      ) : (
        <ul className="list card">
          {trained.map((item) => {
            const exercise: Exercise | undefined = byId.get(item.exerciseId);
            const sessions = exerciseProgress(setsById.get(item.exerciseId) ?? []);
            const tracking = exercise?.tracking ?? trackingFromSessions(sessions);
            const [best] = personalRecords(sessions, tracking);
            const name = exercise?.name ?? data.loggedNames.get(item.exerciseId) ?? 'Exercise';
            return (
              <li key={item.exerciseId}>
                <Link to={`/insights/exercise/${encodeURIComponent(item.exerciseId)}`} className="list-row">
                  <span className="list-row-main">
                    <span className="list-row-title">{name}</span>
                    <span className="list-row-sub">
                      Last {describeDay(item.lastDate, today)} · {item.sessions}{' '}
                      {item.sessions === 1 ? 'session' : 'sessions'}
                    </span>
                  </span>
                  {best && <span className="list-row-meta">{recordValueText(best, settings.weightUnit)}</span>}
                  <Icon name="chevronRight" size={18} className="list-row-chevron" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
