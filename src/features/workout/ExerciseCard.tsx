import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { useConfirm } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import type { Exercise, ExerciseSet, SessionExercise, WorkoutSession } from '../../db/types';
import {
  addSet,
  deleteSet,
  removeSessionExercise,
  startRest,
  updateSet,
  useLastPerformance,
} from '../../db/workouts';
import { primeSound } from '../../lib/alerts';
import { describeDay } from '../../lib/dates';
import { formatSet, formatVolume, SET_TYPES, volumeKg, workingSets } from '../../lib/workout';
import { ExerciseTimer } from './SessionTimers';
import { SetForm } from './SetForm';

interface ExerciseCardProps {
  item: SessionExercise;
  /** The library exercise, unless it has since been deleted. */
  exercise?: Exercise;
  sets: ExerciseSet[];
  session: WorkoutSession;
}

/** One exercise in a session: last time's numbers, its sets, and a form for the next set. */
export function ExerciseCard({ item, exercise, sets, session }: ExerciseCardProps) {
  const { settings } = useAppData();
  const confirm = useConfirm();
  const unit = settings.weightUnit;
  const tracking = exercise?.tracking ?? 'weight_reps';
  const last = useLastPerformance(item.exerciseId, session);
  const [editing, setEditing] = useState<number | null>(null);
  const itemId = item.id ?? -1;
  const sessionId = session.id ?? -1;
  const lastSet = sets.at(-1);

  const logSet = async (input: Parameters<typeof addSet>[1]) => {
    if (settings.restTimerEnabled && settings.restTimerSound) primeSound();
    await addSet(itemId, input);
    if (settings.restTimerEnabled) await startRest(sessionId, settings.restTimerSeconds);
  };

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Remove this exercise?',
      message:
        sets.length > 0
          ? `${item.exerciseName} and its ${sets.length} ${sets.length === 1 ? 'set' : 'sets'} will be removed from this workout.`
          : `${item.exerciseName} will be removed from this workout.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (confirmed) await removeSessionExercise(itemId);
  };

  const removeSet = async (set: ExerciseSet) => {
    const confirmed = await confirm({
      title: 'Delete this set?',
      message: `Set ${set.setNumber}: ${formatSet(set, tracking, unit)}.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed && set.id !== undefined) {
      await deleteSet(set.id);
      setEditing(null);
    }
  };

  const volume = volumeKg(sets);
  // Working sets are numbered 1, 2, 3…; warm-up, drop and failure sets show a letter.
  const workingNumber = new Map<number | undefined, number>();
  let counter = 0;
  for (const set of sets) if (set.setType === 'working') workingNumber.set(set.id, (counter += 1));
  const lastWorking = last ? workingSets(last.sets) : [];

  return (
    <section className="card exercise-card" aria-labelledby={`exercise-${itemId}-title`}>
      <div className="exercise-head">
        <h2 className="exercise-title" id={`exercise-${itemId}-title`}>
          <span className="exercise-position">{item.position}</span>
          {exercise ? (
            <Link to={`/exercises/${encodeURIComponent(exercise.id)}`}>{item.exerciseName}</Link>
          ) : (
            item.exerciseName
          )}
        </h2>
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove ${item.exerciseName}`}
          onClick={() => void remove()}
        >
          <Icon name="trash" size={18} />
        </button>
      </div>

      <p className="last-time small">
        {last === undefined
          ? ' '
          : last === null || lastWorking.length === 0
            ? 'First time logging this exercise.'
            : `Last time (${describeDay(last.date)}): ${lastWorking.map((set) => formatSet(set, tracking, unit)).join(' · ')}`}
      </p>

      {settings.exerciseTimerEnabled && <ExerciseTimer item={item} />}

      {sets.length > 0 && (
        <ol className="set-list" aria-label={`Sets of ${item.exerciseName}`}>
          {sets.map((set) =>
            editing === set.id ? (
              <li key={set.id} className="set-editing">
                <SetForm
                  idPrefix={`edit-set-${set.id}`}
                  tracking={tracking}
                  unit={unit}
                  initial={set}
                  submitLabel="Save set"
                  onSubmit={async (input) => {
                    await updateSet(set.id ?? -1, input);
                    setEditing(null);
                  }}
                  onCancel={() => setEditing(null)}
                  onDelete={() => void removeSet(set)}
                />
              </li>
            ) : (
              <li key={set.id}>
                <button type="button" className="set-row" onClick={() => setEditing(set.id ?? null)}>
                  <span className={`set-number set-${set.setType}`} aria-label={`Set ${set.setNumber}`}>
                    {set.setType === 'working'
                      ? workingNumber.get(set.id)
                      : SET_TYPES.find((type) => type.value === set.setType)?.short}
                  </span>
                  <span className="set-text">
                    {formatSet(set, tracking, unit)}
                    {set.setType !== 'working' && (
                      <span className="set-type"> · {SET_TYPES.find((type) => type.value === set.setType)?.label}</span>
                    )}
                    {set.note && <span className="set-note">{set.note}</span>}
                  </span>
                  <Icon name="edit" size={16} className="list-row-chevron" />
                </button>
              </li>
            ),
          )}
        </ol>
      )}

      {editing === null && (
        <SetForm
          idPrefix={`set-${itemId}`}
          tracking={tracking}
          unit={unit}
          previous={lastSet}
          submitLabel="Add set"
          onSubmit={logSet}
        />
      )}

      {tracking === 'weight_reps' && volume > 0 && (
        <p className="muted small exercise-volume">
          Volume {formatVolume(volume, unit)} · {workingSets(sets).length} working{' '}
          {workingSets(sets).length === 1 ? 'set' : 'sets'}
        </p>
      )}
    </section>
  );
}
