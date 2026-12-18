import { useState, type FormEvent } from 'react';
import { Chips } from '../../components/Chips';
import { NumberField, SelectField, TextField } from '../../components/fields';
import { Icon } from '../../components/Icon';
import type { TrackingMode, WeightUnit } from '../../db/types';
import {
  EMPTY_SET_FORM,
  SET_FIELDS,
  SET_TYPES,
  setToFormValues,
  validateSet,
  type SetField,
  type SetFormValues,
  type SetInput,
} from '../../lib/workout';

const RPE_OPTIONS = [
  { value: '', label: 'Not set' },
  ...[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((value) => ({ value: String(value), label: String(value) })),
];

interface SetFormProps {
  /** Prefix for field ids; several forms can be on one screen. */
  idPrefix: string;
  tracking: TrackingMode;
  unit: WeightUnit;
  initial?: Partial<SetInput>;
  /** The set to copy with "Copy previous set". */
  previous?: Partial<SetInput>;
  submitLabel: string;
  onSubmit: (input: SetInput) => Promise<void>;
  onCancel?: () => void;
  onDelete?: () => void;
}

/** Enter one set: the fields depend on how the exercise is tracked. */
export function SetForm({
  idPrefix,
  tracking,
  unit,
  initial,
  previous,
  submitLabel,
  onSubmit,
  onCancel,
  onDelete,
}: SetFormProps) {
  const [values, setValues] = useState<SetFormValues>(initial ? setToFormValues(initial, unit) : EMPTY_SET_FORM);
  const [errors, setErrors] = useState<Partial<Record<SetField, string>>>({});
  const [showExtra, setShowExtra] = useState(Boolean(initial?.rpe !== undefined || initial?.note));
  const [busy, setBusy] = useState(false);
  const fields = SET_FIELDS[tracking];
  const id = (field: string) => `${idPrefix}-${field}`;

  const set = <K extends keyof SetFormValues>(field: K, value: SetFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (field !== 'setType') setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const result = validateSet(values, tracking, unit);
    if (!result.input) {
      setErrors(result.errors);
      if (result.errors.rpe || result.errors.note) setShowExtra(true);
      const first = [...fields, 'rpe', 'note'].find((field) => result.errors[field as SetField]);
      if (first) document.getElementById(id(first))?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit(result.input);
      if (!initial) {
        setValues((current) => ({ ...EMPTY_SET_FORM, setType: current.setType }));
        setErrors({});
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="set-form" onSubmit={(event) => void submit(event)} noValidate>
      <p className="visually-hidden" id={id('type-label')}>
        Set type
      </p>
      <Chips
        labelledBy={id('type-label')}
        options={SET_TYPES}
        value={values.setType}
        onSelect={(setType) => set('setType', setType)}
      />
      <div className="set-fields">
        {fields.includes('weight') && (
          <NumberField
            id={id('weight')}
            label="Weight"
            suffix={unit}
            value={values.weight}
            onChange={(value) => set('weight', value)}
            error={errors.weight}
          />
        )}
        {fields.includes('distance') && (
          <NumberField
            id={id('distance')}
            label="Distance"
            suffix="km"
            optional
            value={values.distance}
            onChange={(value) => set('distance', value)}
            error={errors.distance}
          />
        )}
        {fields.includes('reps') && (
          <NumberField
            id={id('reps')}
            label="Reps"
            wholeNumber
            value={values.reps}
            onChange={(value) => set('reps', value)}
            error={errors.reps}
          />
        )}
        {fields.includes('duration') && (
          <TextField
            id={id('duration')}
            label="Time"
            placeholder="1:30"
            value={values.duration}
            onChange={(value) => set('duration', value)}
            error={errors.duration}
          />
        )}
      </div>
      {showExtra ? (
        <div className="set-fields">
          <SelectField
            id={id('rpe')}
            label="RPE"
            optional
            value={values.rpe}
            options={RPE_OPTIONS}
            onChange={(value) => set('rpe', value)}
            hint="Effort, 10 = nothing left"
            error={errors.rpe}
          />
          <TextField
            id={id('note')}
            label="Note"
            optional
            maxLength={100}
            value={values.note}
            onChange={(value) => set('note', value)}
            error={errors.note}
          />
        </div>
      ) : null}
      <div className="set-tools">
        {!showExtra && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowExtra(true)}>
            Add RPE or note
          </button>
        )}
        {previous && !initial && (
          <button
            type="button"
            className="btn btn-sm set-copy"
            onClick={() => {
              setValues(setToFormValues(previous, unit));
              setErrors({});
              if (previous.rpe !== undefined || previous.note) setShowExtra(true);
            }}
          >
            <Icon name="copy" size={16} />
            Copy previous set
          </button>
        )}
      </div>
      <div className="set-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {submitLabel}
        </button>
      </div>
      {onDelete && (
        <button type="button" className="btn btn-danger btn-sm btn-block" onClick={onDelete}>
          <Icon name="trash" size={16} />
          Delete set
        </button>
      )}
    </form>
  );
}
