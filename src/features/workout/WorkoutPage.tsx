import { ComingSoon } from '../../components/ComingSoon';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercises } from '../../db/exercises';

export function WorkoutPage() {
  const exercises = useExercises();
  const custom = exercises?.filter((exercise) => exercise.isCustom).length ?? 0;

  return (
    <>
      <PageHeader title="Workout" />
      <section className="card" aria-labelledby="library-title">
        <h2 className="card-title" id="library-title">
          <Icon name="dumbbell" />
          Exercise library
        </h2>
        <p className="muted">
          {exercises ? `${exercises.length} exercises` : 'Exercises'} for every body part, from
          beginner to advanced, with what each is for, the muscles it works, form cues and common
          mistakes.{custom > 0 && ` Including ${custom} of your own.`}
        </p>
        <div className="button-row">
          <Link to="/exercises" className="btn btn-primary">
            <Icon name="search" size={18} />
            Browse exercises
          </Link>
          <Link to="/exercises/new" className="btn">
            <Icon name="plus" size={18} />
            Add your own
          </Link>
        </div>
      </section>
      <ComingSoon
        milestone={7}
        title="Workout logging"
        items={[
          'Single or combined body parts (e.g. Chest + Triceps) and saved split templates',
          'Weight, reps and set type for every set, with last session’s numbers',
          'Warm-up section: cardio, mobility and warm-up sets',
          'Optional per-exercise timer and rest timer (off by default)',
        ]}
      />
    </>
  );
}
