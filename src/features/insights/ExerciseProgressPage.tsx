import { useAppData } from '../../app/appData';
import { ColumnChart } from '../../components/charts/ColumnChart';
import { LineChart, type LineSeries } from '../../components/charts/LineChart';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercise } from '../../db/exercises';
import { useExerciseSets } from '../../db/insights';
import type { WeightUnit } from '../../db/types';
import { formatDayMonth, formatShortDate } from '../../lib/dates';
import { formatDecimal, formatWeight, fromKg } from '../../lib/units';
import { formatClock, formatVolume } from '../../lib/workout';
import {
  exerciseProgress,
  personalRecords,
  RECORD_LABELS,
  trackingFromSessions,
  type ExerciseSession,
} from '../../lib/workoutInsights';
import { recordValueText } from './recordText';

const BACK = '/insights?tab=workouts';

/** One exercise over time: personal records, progress charts and every session. */
export function ExerciseProgressPage({ exerciseId }: { exerciseId: string }) {
  const { settings } = useAppData();
  const { exercise, loaded } = useExercise(exerciseId);
  const data = useExerciseSets(exerciseId);

  if (!loaded || !data) return <PageHeader title="Progress" backTo={BACK} />;

  const name = exercise?.name ?? data.loggedName;
  const sessions = exerciseProgress(data.sets);
  if (!name || sessions.length === 0) {
    return (
      <>
        <PageHeader title={name ?? 'Progress'} backTo={BACK} />
        <EmptyState icon="chart" title="No sets logged yet">
          Log this exercise in a workout to see its records and progress here.
        </EmptyState>
      </>
    );
  }

  const unit = settings.weightUnit;
  const tracking = exercise?.tracking ?? trackingFromSessions(sessions);
  const records = personalRecords(sessions, tracking);

  return (
    <>
      <PageHeader
        title={name}
        subtitle={`Progress · ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`}
        backTo={BACK}
      />

      <section className="card" aria-labelledby="records-title">
        <h2 className="card-title" id="records-title">
          <Icon name="target" />
          Personal records
        </h2>
        <div className="stats">
          {records.map((record) => (
            <div key={record.kind} className="stat">
              <p className="stat-label">{RECORD_LABELS[record.kind]}</p>
              <p className="stat-value">{recordValueText(record, unit)}</p>
              <p className="stat-note">{formatShortDate(record.date)}</p>
            </div>
          ))}
        </div>
        {tracking === 'weight_reps' && records.some((record) => record.kind === 'e1rm') && (
          <p className="muted small summary-note">
            Estimated 1RM uses the Epley formula: weight × (1 + reps ÷ 30), from your best working set.
          </p>
        )}
      </section>

      <ProgressCharts sessions={sessions} unit={unit} />

      <section aria-labelledby="sessions-title">
        <h2 className="section-title" id="sessions-title">
          Sessions
        </h2>
        <ul className="list card">
          {[...sessions].reverse().map((session) => (
            <li key={session.sessionId}>
              <Link to={`/workout/${session.sessionId}`} className="list-row">
                <span className="list-row-main">
                  <span className="list-row-title">{formatShortDate(session.date)}</span>
                  <span className="list-row-sub">{sessionText(session, unit)}</span>
                </span>
                {session.volumeKg > 0 && <span className="list-row-meta">{formatVolume(session.volumeKg, unit)}</span>}
                <Icon name="chevronRight" size={18} className="list-row-chevron" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {exercise && (
        <Link to={`/exercises/${encodeURIComponent(exercise.id)}`} className="btn btn-block">
          <Icon name="info" size={18} />
          How to do this exercise
        </Link>
      )}
    </>
  );
}

/** "Best 100 kg × 5 · e1RM 116.7 kg · 3 sets" (what applies to the exercise). */
function sessionText(session: ExerciseSession, unit: WeightUnit): string {
  return [
    session.bestSet && `Best ${formatWeight(session.bestSet.weightKg, unit)} × ${session.bestSet.reps}`,
    session.e1rmKg !== undefined && `e1RM ${formatWeight(session.e1rmKg, unit)}`,
    !session.bestSet && session.maxReps !== undefined && `Best ${session.maxReps} reps`,
    session.longestKm !== undefined && `${formatDecimal(session.longestKm)} km`,
    session.longestSec !== undefined && `Longest ${formatClock(session.longestSec)}`,
    `${session.workingSets} ${session.workingSets === 1 ? 'set' : 'sets'}`,
  ]
    .filter(Boolean)
    .join(' · ');
}

/**
 * Charts for whatever the sessions recorded, one session per position so the charts
 * line up: strength (estimated 1RM and heaviest set), volume, reps, time, distance.
 */
function ProgressCharts({ sessions, unit }: { sessions: readonly ExerciseSession[]; unit: WeightUnit }) {
  const count = sessions.length;
  const xLabels = sessions.map((session, index) => ({ x: index, label: formatDayMonth(session.date) }));
  const titleFor = (index: number) => formatShortDate(sessions[index].date);
  const points = (pick: (session: ExerciseSession) => number | undefined) =>
    sessions.flatMap((session, index) => {
      const value = pick(session);
      return value === undefined ? [] : [{ x: index, value }];
    });

  const strength: LineSeries[] = [
    { key: 'e1rm', name: 'Est. 1RM', slot: 1, points: points((session) => session.e1rmKg && fromKg(session.e1rmKg, unit)) },
    {
      key: 'heaviest',
      name: 'Heaviest',
      slot: 2,
      points: points((session) => session.bestSet && fromKg(session.bestSet.weightKg, unit)),
    },
  ];
  const hasStrength = strength[0].points.length > 0;
  const hasVolume = sessions.some((session) => session.volumeKg > 0);
  const hasReps = !hasStrength && sessions.some((session) => session.maxReps !== undefined);
  const hasTime = sessions.some((session) => session.longestSec !== undefined);
  const hasDistance = sessions.some((session) => session.longestKm !== undefined);
  const weightText = (value: number) => `${formatDecimal(value)} ${unit}`;

  if (count < 2) {
    return (
      <p className="muted small history-empty">Progress charts appear after your second session of this exercise.</p>
    );
  }

  return (
    <>
      {hasStrength && (
        <section className="card" aria-labelledby="strength-title">
          <h2 className="card-title" id="strength-title">
            Strength
          </h2>
          <LineChart
            series={strength}
            bands={count}
            label="Estimated 1RM and heaviest set in each session"
            xLabels={xLabels}
            titleFor={titleFor}
            formatValue={weightText}
            formatTick={(value) => formatDecimal(value)}
          />
        </section>
      )}
      {hasVolume && (
        <section className="card" aria-labelledby="volume-title">
          <h2 className="card-title" id="volume-title">
            Volume per session
          </h2>
          <ColumnChart
            data={sessions.map((session, index) => ({
              key: String(session.sessionId),
              label: xLabels[index].label,
              title: titleFor(index),
              value: Math.round(fromKg(session.volumeKg, unit)),
              note: `${session.workingSets} working ${session.workingSets === 1 ? 'set' : 'sets'}`,
            }))}
            label="Volume in each session"
            seriesName="Volume"
            formatValue={(value) => `${new Intl.NumberFormat().format(value)} ${unit}`}
            formatTick={(value) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(value)}
            minLabelWidth={48}
          />
        </section>
      )}
      {hasReps && (
        <section className="card" aria-labelledby="reps-title">
          <h2 className="card-title" id="reps-title">
            Reps
          </h2>
          <LineChart
            series={[
              { key: 'best', name: 'Best set', slot: 1, points: points((session) => session.maxReps) },
              {
                key: 'total',
                name: 'All sets',
                slot: 2,
                points: points((session) => (session.totalReps > 0 ? session.totalReps : undefined)),
              },
            ]}
            bands={count}
            label="Reps in the best set and in all sets of each session"
            xLabels={xLabels}
            titleFor={titleFor}
            formatValue={(value) => `${value} reps`}
            formatTick={(value) => String(value)}
            zeroBased
          />
        </section>
      )}
      {hasDistance && (
        <section className="card" aria-labelledby="distance-title">
          <h2 className="card-title" id="distance-title">
            Distance
          </h2>
          <LineChart
            series={[{ key: 'distance', name: 'Longest', slot: 1, points: points((session) => session.longestKm) }]}
            bands={count}
            label="Longest distance in each session"
            xLabels={xLabels}
            titleFor={titleFor}
            formatValue={(value) => `${formatDecimal(value)} km`}
            formatTick={(value) => formatDecimal(value)}
            zeroBased
          />
        </section>
      )}
      {hasTime && (
        <section className="card" aria-labelledby="time-title">
          <h2 className="card-title" id="time-title">
            Time
          </h2>
          <LineChart
            series={[
              {
                key: 'time',
                name: 'Longest',
                slot: 1,
                points: points((session) => (session.longestSec !== undefined ? session.longestSec / 60 : undefined)),
              },
            ]}
            bands={count}
            label="Longest set in each session, in minutes"
            xLabels={xLabels}
            titleFor={titleFor}
            formatValue={(value) => formatClock(value * 60)}
            formatTick={(value) => `${formatDecimal(value)}m`}
            zeroBased
          />
        </section>
      )}
    </>
  );
}
