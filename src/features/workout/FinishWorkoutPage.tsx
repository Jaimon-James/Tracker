import { useState, type FormEvent } from 'react';
import { useAppData } from '../../app/appData';
import { navigate } from '../../app/router';
import { NumberField, TextAreaField } from '../../components/fields';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { finishSession, useSessionData } from '../../db/workouts';
import { checkNumber } from '../../lib/validation';
import { formatMinutes, formatVolume, summarizeSession } from '../../lib/workout';

/** Finish a workout: its summary, the duration (measured, or typed in) and a note. */
export function FinishWorkoutPage({ sessionId }: { sessionId: number }) {
  const data = useSessionData(sessionId);
  if (data === undefined) return <PageHeader title="Finish workout" backTo={`/workout/${sessionId}`} />;
  if (data === null) return <PageHeader title="Finish workout" backTo="/workout" />;
  return <FinishForm key={sessionId} data={data} />;
}

function FinishForm({ data }: { data: NonNullable<ReturnType<typeof useSessionData>> }) {
  const { settings } = useAppData();
  const { session, exercises, sets, warmups } = data;
  const sessionId = session.id ?? -1;
  const [now] = useState(() => Date.now());
  const summary = summarizeSession({ session, exerciseCount: exercises.length, sets, warmups }, now);
  const measured = summary.durationSec !== undefined;
  const [minutes, setMinutes] = useState(measured ? String(Math.max(1, Math.round((summary.durationSec ?? 0) / 60))) : '');
  const [notes, setNotes] = useState(session.notes ?? '');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const check = checkNumber(minutes, { name: 'duration', min: 1, max: 600, unit: 'min', integer: true });
    if (check.error) {
      setError(check.error);
      document.getElementById('finish-minutes')?.focus();
      return;
    }
    setSaving(true);
    await finishSession(sessionId, {
      ...(check.value !== undefined ? { durationSec: check.value * 60 } : {}),
      notes,
    });
    navigate(`/workout/${sessionId}`, { replace: true });
  };

  return (
    <>
      <PageHeader title="Finish workout" subtitle={session.title} backTo={`/workout/${sessionId}`} />
      <section className="card" aria-label="Summary">
        <dl className="details">
          <div>
            <dt>Exercises</dt>
            <dd>{summary.exerciseCount}</dd>
          </div>
          <div>
            <dt>Working sets</dt>
            <dd>{summary.workingSets}</dd>
          </div>
          <div>
            <dt>Warm-up sets</dt>
            <dd>{summary.warmupSets}</dd>
          </div>
          <div>
            <dt>Volume (working sets)</dt>
            <dd>{formatVolume(summary.volumeKg, settings.weightUnit)}</dd>
          </div>
          <div>
            <dt>Warm-up</dt>
            <dd>
              {summary.warmupActivities === 0
                ? 'None'
                : `${warmups.map((warmup) => warmup.name).join(', ')}${summary.warmupMinutes > 0 ? ` (${formatMinutes(summary.warmupMinutes * 60)})` : ''}`}
            </dd>
          </div>
          {measured && (
            <div>
              <dt>Timed</dt>
              <dd>{formatMinutes(summary.durationSec ?? 0)}</dd>
            </div>
          )}
        </dl>
      </section>

      <form className="card form" onSubmit={(event) => void submit(event)} noValidate>
        <NumberField
          id="finish-minutes"
          label="Workout time"
          suffix="min"
          wholeNumber
          optional={!measured}
          value={minutes}
          onChange={(value) => {
            setMinutes(value);
            setError(undefined);
          }}
          hint={measured ? 'Measured from your first exercise; change it if needed.' : 'How long the workout took, if you know.'}
          error={error}
        />
        <TextAreaField id="finish-notes" label="Notes" optional rows={3} maxLength={500} value={notes} onChange={setNotes} />
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={saving}>
          <Icon name="check" size={20} />
          Save workout
        </button>
      </form>
    </>
  );
}
