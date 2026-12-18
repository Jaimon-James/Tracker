import { useState } from 'react';
import { goBack } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { deleteCustomExercise, useExercise } from '../../db/exercises';
import { useExerciseSetCount } from '../../db/insights';
import {
  difficultyLabel,
  equipmentLabel,
  exerciseAreaLabel,
  exerciseTypeLabel,
  trackingLabel,
} from '../../lib/exercises';

export function ExerciseNotFound({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} backTo="/exercises" />
      <EmptyState
        icon="alert"
        title="Exercise not found"
        action={
          <Link to="/exercises" className="btn btn-primary" replace>
            Go to the library
          </Link>
        }
      >
        It may have been deleted.
      </EmptyState>
    </>
  );
}

/** What an exercise is for, the muscles it works, how to do it and what to avoid. */
export function ExerciseDetailPage({ exerciseId }: { exerciseId: string }) {
  const { exercise, loaded } = useExercise(exerciseId);
  const setCount = useExerciseSetCount(exerciseId);
  const confirm = useConfirm();
  const [status, setStatus] = useState<'idle' | 'deleting' | 'failed'>('idle');

  if (status === 'deleting') return <PageHeader title="" backTo="/exercises" />;
  if (!loaded) return <PageHeader title="Exercise" backTo="/exercises" />;
  if (!exercise) return <ExerciseNotFound title="Exercise" />;

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Delete this exercise?',
      message: `“${exercise.name}” will be removed from your library. Workouts you've already logged keep it.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;
    setStatus('deleting');
    try {
      await deleteCustomExercise(exercise.id);
      goBack('/exercises');
    } catch (error) {
      console.error('Could not delete the exercise', error);
      setStatus('failed');
    }
  };

  const path = `/exercises/${encodeURIComponent(exercise.id)}`;

  return (
    <>
      <PageHeader
        title={exercise.name}
        subtitle={`${exerciseAreaLabel(exercise)} · ${equipmentLabel(exercise.equipment)}`}
        backTo="/exercises"
      />

      <ul className="tag-list" aria-label="About this exercise">
        <li className={`level level-${exercise.difficulty}`}>{difficultyLabel(exercise.difficulty)}</li>
        <li>{exerciseTypeLabel(exercise.type)}</li>
        <li>Logged as {trackingLabel(exercise.tracking).toLowerCase()}</li>
        {exercise.isCustom && <li>Your exercise</li>}
      </ul>

      {setCount !== undefined && setCount > 0 && (
        <Link to={`/insights/exercise/${encodeURIComponent(exercise.id)}`} className="card progress-link">
          <Icon name="chart" />
          <span className="list-row-main">
            <span className="list-row-title">Your progress and records</span>
            <span className="list-row-sub">
              {setCount} {setCount === 1 ? 'set' : 'sets'} logged
            </span>
          </span>
          <Icon name="chevronRight" size={18} className="list-row-chevron" />
        </Link>
      )}

      {exercise.purpose && (
        <section className="card" aria-labelledby="purpose-title">
          <h2 className="card-title" id="purpose-title">
            What it's for
          </h2>
          <p className="card-text">{exercise.purpose}</p>
        </section>
      )}

      <section className="card" aria-labelledby="muscles-title">
        <h2 className="card-title" id="muscles-title">
          Muscles worked
        </h2>
        <dl className="details">
          <div>
            <dt>Main</dt>
            <dd>{exercise.primaryMuscle}</dd>
          </div>
          {exercise.secondaryMuscles.length > 0 && (
            <div>
              <dt>Also</dt>
              <dd>{exercise.secondaryMuscles.join(', ')}</dd>
            </div>
          )}
        </dl>
      </section>

      {exercise.formCues.length > 0 && (
        <section className="card" aria-labelledby="cues-title">
          <h2 className="card-title" id="cues-title">
            How to do it
          </h2>
          <ol className="cue-list">
            {exercise.formCues.map((cue) => (
              <li key={cue}>{cue}</li>
            ))}
          </ol>
        </section>
      )}

      {exercise.commonMistakes.length > 0 && (
        <section className="card" aria-labelledby="mistakes-title">
          <h2 className="card-title" id="mistakes-title">
            Common mistakes
          </h2>
          <ul className="mistake-list">
            {exercise.commonMistakes.map((mistake) => (
              <li key={mistake}>
                <Icon name="x" size={16} />
                <span>{mistake}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The exercise could not be deleted. Please try again.
        </p>
      )}

      {exercise.isCustom && (
        <div className="stack">
          <Link to={`${path}/edit`} className="btn btn-block">
            <Icon name="edit" size={18} />
            Edit
          </Link>
          <button type="button" className="btn btn-danger btn-block" onClick={() => void remove()}>
            <Icon name="trash" size={18} />
            Delete
          </button>
        </div>
      )}
    </>
  );
}
