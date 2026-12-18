import { useMemo, useState, type FormEvent } from 'react';
import { useConfirm } from '../../components/confirm';
import { NumberField, SelectField, TextField } from '../../components/fields';
import { Icon } from '../../components/Icon';
import { addWarmup, deleteWarmup } from '../../db/workouts';
import type { Exercise, WarmupEntry, WarmupKind } from '../../db/types';
import { formatDecimal } from '../../lib/units';
import { checkNumber } from '../../lib/validation';

const OTHER = '__other';

/** "Treadmill walk · 5 min · 0.4 km · 30 kcal" */
function warmupText(warmup: WarmupEntry): string {
  return [
    warmup.name,
    warmup.durationMin !== undefined && `${formatDecimal(warmup.durationMin)} min`,
    warmup.distanceKm !== undefined && `${formatDecimal(warmup.distanceKm)} km`,
    warmup.reps !== undefined && `${warmup.reps} reps`,
    warmup.kcal !== undefined && `${warmup.kcal} kcal`,
  ]
    .filter(Boolean)
    .join(' · ');
}

interface WarmupSectionProps {
  sessionId: number;
  warmups: WarmupEntry[];
  /** The library, for the cardio and mobility lists. */
  library: readonly Exercise[];
}

/**
 * The warm-up: cardio and mobility, kept apart from working sets. Warm-up sets for
 * lifts are logged in each exercise as "Warm-up".
 */
export function WarmupSection({ sessionId, warmups, library }: WarmupSectionProps) {
  const confirm = useConfirm();
  const [adding, setAdding] = useState<WarmupKind | null>(null);
  const minutes = warmups.reduce((total, warmup) => total + (warmup.durationMin ?? 0), 0);

  const remove = async (warmup: WarmupEntry) => {
    const confirmed = await confirm({
      title: 'Delete this warm-up?',
      message: `${warmupText(warmup)} will be removed.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (confirmed && warmup.id !== undefined) await deleteWarmup(warmup.id);
  };

  return (
    <section className="card warmup-card" aria-labelledby="warmup-title">
      <h2 className="card-title" id="warmup-title">
        <Icon name="flame" />
        Warm-up
        {minutes > 0 && <span className="muted small warmup-total">{formatDecimal(minutes)} min</span>}
      </h2>
      {warmups.length > 0 && (
        <ul className="warmup-list">
          {warmups.map((warmup) => (
            <li key={warmup.id}>
              <span>
                <span className="tag tag-quiet">{warmup.kind === 'cardio' ? 'Cardio' : 'Mobility'}</span> {warmupText(warmup)}
              </span>
              <button type="button" className="icon-btn" aria-label={`Delete ${warmup.name}`} onClick={() => void remove(warmup)}>
                <Icon name="x" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <WarmupForm
          kind={adding}
          library={library}
          onCancel={() => setAdding(null)}
          onSave={async (input) => {
            await addWarmup(sessionId, input);
            setAdding(null);
          }}
        />
      ) : (
        <>
          <div className="button-row">
            <button type="button" className="btn btn-sm" onClick={() => setAdding('cardio')}>
              <Icon name="plus" size={16} />
              Cardio
            </button>
            <button type="button" className="btn btn-sm" onClick={() => setAdding('mobility')}>
              <Icon name="plus" size={16} />
              Mobility
            </button>
          </div>
          <p className="muted small">Warm-up sets for lifts go in each exercise, marked “Warm-up”.</p>
        </>
      )}
    </section>
  );
}

function WarmupForm({
  kind,
  library,
  onSave,
  onCancel,
}: {
  kind: WarmupKind;
  library: readonly Exercise[];
  onSave: (input: Parameters<typeof addWarmup>[1]) => Promise<void>;
  onCancel: () => void;
}) {
  const choices = useMemo(
    () =>
      library
        .filter((exercise) => (kind === 'cardio' ? exercise.type === 'cardio' : exercise.type === 'mobility'))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [library, kind],
  );
  const [choice, setChoice] = useState<string>(choices[0]?.id ?? OTHER);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState(kind === 'cardio' ? '5' : '');
  const [distance, setDistance] = useState('');
  const [reps, setReps] = useState('');
  const [kcal, setKcal] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const picked = choices.find((exercise) => exercise.id === choice);
    const label = picked ? picked.name : name.trim();
    const durationCheck = checkNumber(duration, {
      name: 'duration',
      min: 0.5,
      max: 180,
      unit: 'min',
      required: kind === 'cardio',
      requiredMessage: 'Enter how many minutes.',
    });
    const distanceCheck = checkNumber(distance, { name: 'distance', min: 0.01, max: 100, unit: 'km' });
    const repsCheck = checkNumber(reps, { name: 'reps', min: 1, max: 1000, integer: true });
    const kcalCheck = checkNumber(kcal, { name: 'energy', min: 1, max: 3000, unit: 'kcal', integer: true });
    const next: Record<string, string | undefined> = {
      name: !label ? 'Enter the activity.' : label.length > 40 ? 'Use 40 characters or fewer.' : undefined,
      duration: durationCheck.error,
      distance: distanceCheck.error,
      reps: repsCheck.error,
      kcal: kcalCheck.error,
    };
    if (kind === 'mobility' && !next.duration && !next.reps && durationCheck.value === undefined && repsCheck.value === undefined) {
      next.duration = 'Enter the minutes or the reps.';
    }
    if (Object.values(next).some(Boolean)) {
      setErrors(next);
      return;
    }
    await onSave({
      kind,
      ...(picked ? { exerciseId: picked.id } : {}),
      name: label,
      ...(durationCheck.value !== undefined ? { durationMin: durationCheck.value } : {}),
      ...(distanceCheck.value !== undefined ? { distanceKm: distanceCheck.value } : {}),
      ...(repsCheck.value !== undefined ? { reps: repsCheck.value } : {}),
      ...(kcalCheck.value !== undefined ? { kcal: kcalCheck.value } : {}),
    });
  };

  return (
    <form className="form warmup-form" onSubmit={(event) => void submit(event)} noValidate>
      <SelectField
        id="warmup-choice"
        label={kind === 'cardio' ? 'Activity' : 'Stretch or drill'}
        value={choice}
        options={[...choices.map((exercise) => ({ value: exercise.id, label: exercise.name })), { value: OTHER, label: 'Other…' }]}
        onChange={setChoice}
      />
      {choice === OTHER && (
        <TextField id="warmup-name" label="Name" maxLength={40} value={name} onChange={setName} error={errors.name} />
      )}
      <div className="set-fields">
        <NumberField
          id="warmup-duration"
          label="Time"
          suffix="min"
          optional={kind === 'mobility'}
          value={duration}
          onChange={setDuration}
          error={errors.duration}
        />
        {kind === 'cardio' ? (
          <NumberField id="warmup-distance" label="Distance" suffix="km" optional value={distance} onChange={setDistance} error={errors.distance} />
        ) : (
          <NumberField id="warmup-reps" label="Reps" wholeNumber optional value={reps} onChange={setReps} error={errors.reps} />
        )}
      </div>
      {kind === 'cardio' && (
        <NumberField id="warmup-kcal" label="Energy (estimate)" suffix="kcal" wholeNumber optional value={kcal} onChange={setKcal} error={errors.kcal} />
      )}
      <div className="set-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Add warm-up
        </button>
      </div>
    </form>
  );
}
