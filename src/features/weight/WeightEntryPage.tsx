import { useState, type FormEvent } from 'react';
import { useAppData } from '../../app/appData';
import { goBack } from '../../app/router';
import { useConfirm } from '../../components/confirm';
import { EmptyState } from '../../components/EmptyState';
import { DateField, NumberField, TextField } from '../../components/fields';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import {
  deleteWeightEntry,
  DuplicateDateError,
  logWeight,
  updateWeightEntry,
  useBodyWeights,
} from '../../db/bodyWeights';
import type { BodyWeightEntry, WeightUnit } from '../../db/types';
import { describeDay, formatLongDate, isISODate, todayISO } from '../../lib/dates';
import { formatWeight, weightToInput } from '../../lib/units';
import { checkWeight, weightRule } from '../profile/profileForm';

type EntryField = 'weight' | 'date' | 'note';
type EntryErrors = Partial<Record<EntryField, string>>;

/** In screen order, for focusing the first error. */
const FIELD_IDS: Record<EntryField, string> = {
  weight: 'weight-value',
  date: 'weight-date',
  note: 'weight-note',
};

const NOTE_MAX_LENGTH = 100;

/** Log a new weight (no `entryId`) or edit an existing entry. */
export function WeightEntryPage({ entryId }: { entryId?: number }) {
  const { settings } = useAppData();
  const entries = useBodyWeights();

  if (entries === undefined) {
    return <PageHeader title={entryId === undefined ? 'Log weight' : 'Edit weight'} backTo="/weight" />;
  }
  return (
    <LoadedWeightEntry
      key={entryId ?? 'new'}
      entryId={entryId}
      entries={entries}
      unit={settings.weightUnit}
    />
  );
}

function LoadedWeightEntry({
  entryId,
  entries,
  unit,
}: {
  entryId?: number;
  entries: BodyWeightEntry[];
  unit: WeightUnit;
}) {
  // The entry as it was when the screen opened. Kept after a delete, so the screen
  // doesn't flash "not found" while it closes.
  const [entry] = useState(() =>
    entryId === undefined ? undefined : entries.find((candidate) => candidate.id === entryId),
  );

  if (entryId !== undefined && !entry) {
    return (
      <>
        <PageHeader title="Edit weight" backTo="/weight" />
        <EmptyState
          icon="alert"
          title="Entry not found"
          action={
            <Link to="/weight" className="btn btn-primary" replace>
              Go to body weight
            </Link>
          }
        >
          It may have been deleted.
        </EmptyState>
      </>
    );
  }
  return <WeightEntryForm entry={entry} entries={entries} unit={unit} />;
}

function WeightEntryForm({
  entry,
  entries,
  unit,
}: {
  entry?: BodyWeightEntry;
  entries: BodyWeightEntry[];
  unit: WeightUnit;
}) {
  const confirm = useConfirm();
  const today = todayISO();
  const isNew = entry === undefined;

  const [weight, setWeight] = useState(entry ? weightToInput(entry.weightKg, unit) : '');
  const [date, setDate] = useState(entry?.date ?? today);
  const [note, setNote] = useState(entry?.note ?? '');
  const [errors, setErrors] = useState<EntryErrors>({});
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');

  const sameDayEntry = entries.find(
    (candidate) => candidate.date === date && candidate.id !== entry?.id,
  );
  const latest = entries[0];
  const busy = status === 'busy';

  const edit = (field: EntryField, setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const takenDateMessage = (takenDate: string) =>
    `${formatLongDate(takenDate)} already has an entry. Choose another date, or edit that entry instead.`;

  const showErrors = (nextErrors: EntryErrors) => {
    setErrors(nextErrors);
    focusFirstInvalid(
      (Object.keys(FIELD_IDS) as EntryField[])
        .filter((field) => nextErrors[field])
        .map((field) => FIELD_IDS[field]),
    );
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    const nextErrors: EntryErrors = {};
    const weightCheck = checkWeight(weight, unit, weightRule(unit), entry?.weightKg);
    if (weightCheck.error) nextErrors.weight = weightCheck.error;
    if (!isISODate(date)) nextErrors.date = 'Choose a date.';
    else if (date > today) nextErrors.date = "The date can't be in the future.";
    else if (!isNew && sameDayEntry) nextErrors.date = takenDateMessage(date);
    if (note.trim().length > NOTE_MAX_LENGTH) {
      nextErrors.note = `Use ${NOTE_MAX_LENGTH} characters or fewer.`;
    }
    if (Object.keys(nextErrors).length > 0 || weightCheck.value === undefined) {
      showErrors(nextErrors);
      return;
    }

    const input = { date, weightKg: weightCheck.value, note };
    setStatus('busy');
    try {
      if (entry?.id === undefined) await logWeight(input);
      else await updateWeightEntry(entry.id, input);
      goBack('/weight');
    } catch (error) {
      if (error instanceof DuplicateDateError) {
        setStatus('idle');
        showErrors({ date: takenDateMessage(error.date) });
        return;
      }
      console.error('Could not save the weight', error);
      setStatus('failed');
    }
  };

  const remove = async () => {
    if (entry?.id === undefined || busy) return;
    const confirmed = await confirm({
      title: 'Delete this entry?',
      message: `${formatWeight(entry.weightKg, unit)} on ${formatLongDate(entry.date)} will be removed from your body-weight log.`,
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (!confirmed) return;

    setStatus('busy');
    try {
      await deleteWeightEntry(entry.id);
      goBack('/weight');
    } catch (error) {
      console.error('Could not delete the weight', error);
      setStatus('failed');
    }
  };

  return (
    <>
      <PageHeader title={isNew ? 'Log weight' : 'Edit weight'} backTo="/weight" />
      <form className="card form" onSubmit={(event) => void submit(event)} noValidate>
        <NumberField
          id={FIELD_IDS.weight}
          label="Weight"
          suffix={unit}
          value={weight}
          onChange={edit('weight', setWeight)}
          autoFocus={isNew}
          hint={
            isNew && latest
              ? `Last logged: ${formatWeight(latest.weightKg, unit)}, ${describeDay(latest.date, today)}`
              : undefined
          }
          error={errors.weight}
        />
        <DateField
          id={FIELD_IDS.date}
          label="Date"
          value={date}
          max={today}
          onChange={edit('date', setDate)}
          error={errors.date}
        />
        {isNew && sameDayEntry && (
          <p className="notice" role="status">
            <Icon name="info" size={18} />
            <span>
              You already logged {formatWeight(sameDayEntry.weightKg, unit)} for{' '}
              {describeDay(date, today)}. Saving replaces it.
            </span>
          </p>
        )}
        <TextField
          id={FIELD_IDS.note}
          label="Note"
          optional
          value={note}
          onChange={edit('note', setNote)}
          maxLength={NOTE_MAX_LENGTH}
          placeholder="For example: morning, before breakfast"
          error={errors.note}
        />

        {status === 'failed' && (
          <p className="form-error" role="alert">
            <Icon name="alert" size={18} />
            That didn't work. Please try again.
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {isNew ? 'Save weight' : 'Save changes'}
        </button>
        {!isNew && (
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={() => void remove()}
            disabled={busy}
          >
            <Icon name="trash" size={18} />
            Delete entry
          </button>
        )}
      </form>
    </>
  );
}
