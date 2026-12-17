import { ComingSoon } from '../../components/ComingSoon';
import { EmptyState } from '../../components/EmptyState';
import { PageHeader } from '../../components/PageHeader';

export function WorkoutPage() {
  return (
    <>
      <PageHeader title="Workout" />
      <EmptyState icon="dumbbell" title="No workouts yet">
        Pick the day's body parts, then log every set with its weight and reps.
      </EmptyState>
      <div className="stack">
        <ComingSoon
          milestone={6}
          title="Exercise library"
          items={[
            'Exercises for every body part, from beginner to advanced',
            'What each exercise is for, the muscles it works, form cues and common mistakes',
            'Your own custom exercises',
          ]}
        />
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
      </div>
    </>
  );
}
