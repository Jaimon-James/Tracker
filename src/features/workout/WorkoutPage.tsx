import { useAppData } from '../../app/appData';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercises } from '../../db/exercises';
import { useRecentSessions } from '../../db/workouts';
import { describeDay } from '../../lib/dates';
import { useNow } from '../../lib/useNow';
import { formatMinutes, formatVolume, summarizeSession } from '../../lib/workout';

/** How many past workouts the history shows. */
const HISTORY_LENGTH = 30;

/** Workouts: the one in progress, a way to start one, history, and the exercise library. */
export function WorkoutPage() {
  const { settings } = useAppData();
  const recent = useRecentSessions(HISTORY_LENGTH);
  const exercises = useExercises();
  const now = useNow(true, 60_000);

  const inProgress = recent?.filter((item) => item.session.status === 'in_progress') ?? [];
  const history = recent?.filter((item) => item.session.status === 'completed') ?? [];
  const summaryText = (item: NonNullable<typeof recent>[number]) => {
    const summary = summarizeSession({ ...item, warmups: [] }, now);
    return [
      describeDay(item.session.date),
      `${item.exerciseCount} ${item.exerciseCount === 1 ? 'exercise' : 'exercises'}`,
      summary.volumeKg > 0 && formatVolume(summary.volumeKg, settings.weightUnit),
      summary.durationSec !== undefined && formatMinutes(summary.durationSec),
    ]
      .filter(Boolean)
      .join(' · ');
  };

  return (
    <>
      <PageHeader title="Workout" />

      {inProgress.map((item) => (
        <section key={item.session.id} className="card review-card" aria-label="Workout in progress">
          <p className="eyebrow">In progress</p>
          <h2 className="card-title">{item.session.title}</h2>
          <p className="muted small">
            {summaryText(item)} · {item.sets.length} {item.sets.length === 1 ? 'set' : 'sets'}
          </p>
          <Link to={`/workout/${item.session.id}`} className="btn btn-primary">
            <Icon name="play" size={18} />
            Continue
          </Link>
        </section>
      ))}

      <Link to="/workout/new" className={inProgress.length > 0 ? 'btn btn-block btn-lg' : 'btn btn-primary btn-block btn-lg'}>
        <Icon name="plus" size={20} />
        Start a workout
      </Link>

      <h2 className="section-title">History</h2>
      {recent !== undefined && history.length === 0 ? (
        <p className="muted small history-empty">Finished workouts will be listed here.</p>
      ) : (
        <ul className="list card" aria-label="Past workouts">
          {history.map((item) => (
            <li key={item.session.id}>
              <Link to={`/workout/${item.session.id}`} className="list-row">
                <span className="list-row-main">
                  <span className="list-row-title">{item.session.title}</span>
                  <span className="list-row-sub">{summaryText(item)}</span>
                </span>
                <Icon name="chevronRight" size={18} className="list-row-chevron" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">Exercise library</h2>
      <section className="card" aria-label="Exercise library">
        <p className="muted">
          {exercises ? `${exercises.length} exercises` : 'Exercises'} from beginner to advanced, with form cues and
          common mistakes.
        </p>
        <div className="button-row">
          <Link to="/exercises" className="btn">
            <Icon name="search" size={18} />
            Browse exercises
          </Link>
          <Link to="/exercises/new" className="btn btn-ghost">
            <Icon name="plus" size={18} />
            Add your own
          </Link>
        </div>
      </section>
    </>
  );
}
