import abs from './exercises/abs.json';
import back from './exercises/back.json';
import biceps from './exercises/biceps.json';
import cardio from './exercises/cardio.json';
import chest from './exercises/chest.json';
import forearms from './exercises/forearms.json';
import fullBody from './exercises/full-body.json';
import legs from './exercises/legs.json';
import shoulders from './exercises/shoulders.json';
import triceps from './exercises/triceps.json';

/**
 * The built-in exercise library, one JSON file per body part. It is loaded into the
 * database on first run (see seed.ts) and checked by parseExerciseLibrary().
 */
export const RAW_EXERCISE_LIBRARY: readonly unknown[] = [
  ...chest,
  ...back,
  ...shoulders,
  ...biceps,
  ...triceps,
  ...forearms,
  ...legs,
  ...abs,
  ...cardio,
  ...fullBody,
];
