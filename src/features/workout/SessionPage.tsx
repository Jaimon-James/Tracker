import { useMemo, useState } from 'react';
import { useAppData } from '../../app/appData';
import { goBack } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercises } from '../../db/exercises';
import { deleteSession, useSessionData } from '../../db/workouts';
import type { Exercise } from '../../db/types';
import { formatLongDate } from '../../lib/dates';
import { bodyPartLabel } from '../../lib/exercises';
import { useNow } from '../../lib/useNow';
import { formatMinutes, formatVolume, summarizeSession } from '../../lib/workout';
import { ExerciseCard } from './ExerciseCard';
import { RestBar, SessionClock } from './SessionTimers';
import { WarmupSection } from './WarmupSection';

/** A workout: warm-up, exercises with their sets, timers and totals. */
export function SessionPage({ sessionId }: { sessionId: number }) {
  const data = useSessionData(sessionId);
  const library = useExercises();
  const { settings } = useAppData();
  const confirm = useConfirm();
  const [closing, setClosing] = useState(false);
  const byId = useMemo(() => new Map<string, Exercise>((library ?? []).map((exercise) => [exercise.id, exercise])), [library]);
  const now = useNow(data?.session.status === 'in_progress', 30_000);

  if (closing || data === undefined || library === undefined) return <PageHeader title="Workout" backTo="/workout" />;
  if (data === null) {
    return (
      <>
        <PageHeader title="Workout" backTo="/workout" />
        <EmptyState
          icon="alert"
          title="Workout not found"
          action={
            <Link to="/workout" className="btn btn-primary" replace>
              Go to workouts
            </Link>
          }
        >
          It may have been deleted.
        </EmptyState>
      </>
    );
  }

  const { session, exercises, sets, warmups } = data;
  const inProgress = session.status === 'in_progress';
  const summary = summarizeSession({ session, exerciseCount: exercises.length, sets, warmups }, now);

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Delete this workout?',
      message: `${session.title} on ${formatLongDate(session.date)}, with ${exercises.length} ${exercises.length === 1 ? 'exercise' : 'exercises'} and ${sets.length} ${sets.length === 1 ? 'set' : 'sets'}, will be deleted.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    setClosing(true);
    await deleteSession(sessionId);
    goBack('/workout');
  };

  return (
    <>
      <PageHeader
        title={session.title}
        subtitle={`${formatLongDate(session.date)} · ${session.bodyParts.map(bodyPartLabel).join(', ')}`}
        backTo="/workout"
        actions={
          inProgress ? (
            <Link to={`/workout/${sessionId}/finish`} className="btn btn-primary btn-sm">
              <Icon name="check" size={18} />
              Finish
            </Link>
          ) : (
            <span className="tag">Finished</span>
          )
        }
      />

      <SessionClock session={session} />

      {!inProgress && (
        <section className="card" aria-label="Summary">
          <div className="stats">
            <div className="stat">
              <p className="stat-label">Time</p>
              <p className="stat-value">{summary.durationSec !== undefined ? formatMinutes(summary.durationSec) : '–'}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Volume</p>
              <p className="stat-value">{formatVolume(summary.volumeKg, settings.weightUnit)}</p>
            </div>
            <div className="stat">
              <p className="stat-label">Working sets</p>
              <p className="stat-value">{summary.workingSets}</p>
            </div>
          </div>
          {session.notes && <p className="session-notes">{session.notes}</p>}
        </section>
      )}

      <WarmupSection sessionId={sessionId} warmups={warmups} library={library} />

      {exercises.length === 0 ? (
        <p className="muted center add-hint">Add the first exercise for {session.bodyParts.map(bodyPartLabel).join(', ').toLowerCase()}.</p>
      ) : (
        exercises.map((item) => (
          <ExerciseCard
            key={item.id}
            item={item}
            exercise={byId.get(item.exerciseId)}
            sets={sets.filter((set) => set.sessionExerciseId === item.id)}
            session={session}
          />
        ))
      )}

      <Link to={`/workout/${sessionId}/add`} className="btn btn-block btn-lg add-exercise">
        <Icon name="plus" size={20} />
        Add exercise
      </Link>

      {sets.length > 0 && (
        <p className="muted small center">
          {summary.workingSets} working {summary.workingSets === 1 ? 'set' : 'sets'}
          {summary.warmupSets > 0 && ` + ${summary.warmupSets} warm-up`} · volume{' '}
          {formatVolume(summary.volumeKg, settings.weightUnit)} (warm-up sets not counted)
        </p>
      )}

      <button type="button" className="btn btn-danger btn-block delete-workout" onClick={() => void remove()}>
        <Icon name="trash" size={18} />
        Delete workout
      </button>

      <RestBar session={session} settings={settings} />
    </>
  );
}
