import { useMemo, useState } from 'react';
import { goBack } from '../../app/router';
import { Chips } from '../../components/Chips';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { useExercises } from '../../db/exercises';
import type { BodyPart, Difficulty, Equipment } from '../../db/types';
import { addSessionExercise, useSessionData } from '../../db/workouts';
import {
  BODY_PARTS,
  DIFFICULTIES,
  difficultyLabel,
  EQUIPMENT,
  equipmentLabel,
  filterExercises,
  legRegionLabel,
} from '../../lib/exercises';

/**
 * Add an exercise to a workout. The list starts filtered to the workout's body parts;
 * equipment and level narrow it further.
 */
export function ExercisePickerPage({ sessionId }: { sessionId: number }) {
  const data = useSessionData(sessionId);
  const library = useExercises();
  const [parts, setParts] = useState<BodyPart[] | null>(null);
  const [search, setSearch] = useState('');
  const [equipment, setEquipment] = useState<Equipment | 'all'>('all');
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [adding, setAdding] = useState(false);

  const sessionParts = data?.session.bodyParts;
  const selected = useMemo(() => parts ?? sessionParts ?? [], [parts, sessionParts]);
  const shown = useMemo(() => {
    const inParts = (library ?? []).filter((exercise) => selected.length === 0 || selected.includes(exercise.bodyPart));
    return filterExercises(inParts, { query: search, equipment, difficulty });
  }, [library, selected, search, equipment, difficulty]);

  if (data === undefined || library === undefined) return <PageHeader title="Add exercise" backTo={`/workout/${sessionId}`} />;
  if (data === null) return <PageHeader title="Add exercise" backTo="/workout" />;

  const added = new Set(data.exercises.map((item) => item.exerciseId));

  const pick = async (exerciseId: string) => {
    if (adding) return;
    setAdding(true);
    await addSessionExercise(sessionId, exerciseId);
    goBack(`/workout/${sessionId}`);
  };

  const togglePart = (part: BodyPart) => {
    setParts(selected.includes(part) ? selected.filter((value) => value !== part) : [...selected, part]);
  };

  return (
    <>
      <PageHeader title="Add exercise" subtitle={data.session.title} backTo={`/workout/${sessionId}`} />
      <div className="list-tools">
        <div className="search-field">
          <Icon name="search" size={18} />
          <input
            type="search"
            className="input"
            aria-label="Search exercises"
            placeholder="Search by name or muscle"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            enterKeyHint="search"
          />
        </div>
        <p className="visually-hidden" id="picker-parts-label">
          Body parts
        </p>
        <Chips labelledBy="picker-parts-label" options={BODY_PARTS} values={selected} onSelect={togglePart} />
        <div className="filter-selects">
          <label>
            <span className="visually-hidden">Equipment</span>
            <select className="input select" value={equipment} onChange={(event) => setEquipment(event.target.value as Equipment | 'all')}>
              <option value="all">Any equipment</option>
              {EQUIPMENT.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="visually-hidden">Level</span>
            <select className="input select" value={difficulty} onChange={(event) => setDifficulty(event.target.value as Difficulty | 'all')}>
              <option value="all">Any level</option>
              {DIFFICULTIES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon="search"
          title="No matches"
          action={
            <Link to="/exercises/new" className="btn">
              <Icon name="plus" size={18} />
              Add your own exercise
            </Link>
          }
        >
          No exercise matches. Choose more body parts, fewer filters, or add your own.
        </EmptyState>
      ) : (
        <ul className="list card" aria-label="Exercises">
          {shown.map((exercise) => (
            <li key={exercise.id}>
              <button type="button" className="list-row" onClick={() => void pick(exercise.id)} disabled={adding}>
                <span className="list-row-main">
                  <span className="list-row-title">
                    {exercise.name}
                    {added.has(exercise.id) && <span className="tag tag-quiet">Added</span>}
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
                <Icon name="plus" size={20} className="list-row-chevron" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
