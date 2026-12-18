import { useMemo } from 'react';
import { navigate, useRoute } from '../../app/router';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercises } from '../../db/exercises';
import type { BodyPart, Difficulty, Equipment, Exercise } from '../../db/types';
import {
  BODY_PARTS,
  bodyPartLabel,
  DIFFICULTIES,
  difficultyLabel,
  EQUIPMENT,
  equipmentLabel,
  filterExercises,
  legRegionLabel,
} from '../../lib/exercises';

const PART_FILTERS = [{ value: 'all' as const, label: 'All' }, ...BODY_PARTS];
const EQUIPMENT_FILTERS = [{ value: 'all' as const, label: 'Any equipment' }, ...EQUIPMENT];
const LEVEL_FILTERS = [{ value: 'all' as const, label: 'Any level' }, ...DIFFICULTIES];

const pick = <T extends string>(options: readonly { value: T }[], value: string | null, fallback: T): T =>
  options.find((option) => option.value === value)?.value ?? fallback;

/**
 * The exercise library: search, filter by body part, equipment and level. Filters live
 * in the URL (#/exercises?part=chest&equipment=barbell) so Back returns to the same list.
 */
export function ExerciseLibraryPage() {
  const { query } = useRoute();
  const exercises = useExercises();

  const search = query.get('q') ?? '';
  const bodyPart = pick<BodyPart | 'all'>(PART_FILTERS, query.get('part'), 'all');
  const equipment = pick<Equipment | 'all'>(EQUIPMENT_FILTERS, query.get('equipment'), 'all');
  const difficulty = pick<Difficulty | 'all'>(LEVEL_FILTERS, query.get('level'), 'all');

  const shown = useMemo(
    () => (exercises ? filterExercises(exercises, { query: search, bodyPart, equipment, difficulty }) : []),
    [exercises, search, bodyPart, equipment, difficulty],
  );
  const groups = useMemo(() => {
    const byPart = new Map<BodyPart, Exercise[]>();
    for (const exercise of shown) byPart.set(exercise.bodyPart, [...(byPart.get(exercise.bodyPart) ?? []), exercise]);
    return [...byPart.entries()];
  }, [shown]);

  const setParam = (key: string, value: string, defaultValue: string) => {
    const params = new URLSearchParams(query);
    if (value === defaultValue) params.delete(key);
    else params.set(key, value);
    const text = params.toString();
    navigate(text ? `/exercises?${text}` : '/exercises', { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Exercise library"
        subtitle={exercises ? `${exercises.length} exercises` : undefined}
        backTo="/workout"
        actions={
          <Link to="/exercises/new" className="btn btn-primary btn-sm">
            <Icon name="plus" size={18} />
            Add
          </Link>
        }
      />

      <div className="list-tools">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            className="input"
            aria-label="Search exercises"
            placeholder="Search by name or muscle"
            value={search}
            onChange={(event) => setParam('q', event.target.value, '')}
            enterKeyHint="search"
          />
        </div>
        <p className="visually-hidden" id="exercise-part-label">
          Body part
        </p>
        <Chips
          labelledBy="exercise-part-label"
          options={PART_FILTERS}
          value={bodyPart}
          onSelect={(value) => setParam('part', value, 'all')}
        />
        <div className="filter-selects">
          <label>
            <span className="visually-hidden">Equipment</span>
            <select
              className="input select"
              value={equipment}
              onChange={(event) => setParam('equipment', event.target.value, 'all')}
            >
              {EQUIPMENT_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="visually-hidden">Level</span>
            <select
              className="input select"
              value={difficulty}
              onChange={(event) => setParam('level', event.target.value, 'all')}
            >
              {LEVEL_FILTERS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        {exercises && (
          <p className="muted small" role="status">
            {shown.length === exercises.length ? `${shown.length} exercises` : `${shown.length} of ${exercises.length}`}
          </p>
        )}
      </div>

      {exercises && shown.length === 0 && (
        <EmptyState icon="search" title="No matches">
          No exercise matches these filters. Try fewer filters, or add your own exercise.
        </EmptyState>
      )}

      {groups.map(([part, items]) => (
        <section key={part} aria-labelledby={`part-${part}`}>
          <h2 className="section-title" id={`part-${part}`}>
            {bodyPartLabel(part)} · {items.length}
          </h2>
          <ul className="list card">
            {items.map((exercise) => (
              <li key={exercise.id}>
                <Link to={`/exercises/${encodeURIComponent(exercise.id)}`} className="list-row">
                  <span className="list-row-main">
                    <span className="list-row-title">
                      {exercise.name}
                      {exercise.isCustom && <span className="tag">Yours</span>}
                    </span>
                    <span className="list-row-sub">
                      {[
                        exercise.legRegion && legRegionLabel(exercise.legRegion),
                        equipmentLabel(exercise.equipment),
                        difficultyLabel(exercise.difficulty),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} className="list-row-chevron" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
