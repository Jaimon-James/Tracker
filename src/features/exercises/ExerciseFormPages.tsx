import { useEffect, useState, type FormEvent } from 'react';
import { goBack, navigate } from '../../app/router';
import { SelectField, TextAreaField, TextField } from '../../components/fields';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { Segmented } from '../../components/Segmented';
import {
  addCustomExercise,
  DuplicateExerciseError,
  findExerciseByName,
  updateCustomExercise,
  useExercise,
} from '../../db/exercises';
import type { Exercise } from '../../db/types';
import {
  BODY_PARTS,
  DIFFICULTIES,
  EQUIPMENT,
  EXERCISE_TYPES,
  LEG_REGIONS,
  TRACKING_MODES,
} from '../../lib/exercises';
import { ExerciseNotFound } from './ExerciseDetailPage';
import {
  EMPTY_EXERCISE_FORM,
  exerciseFieldId,
  exerciseToFormValues,
  invalidExerciseFieldIds,
  LIMITS,
  validateExerciseForm,
  type ExerciseField,
  type ExerciseFormErrors,
  type ExerciseFormValues,
} from './exerciseForm';

const exercisePath = (id: string) => `/exercises/${encodeURIComponent(id)}`;

export function ExerciseNewPage() {
  return (
    <>
      <PageHeader title="New exercise" backTo="/exercises" />
      <ExerciseEditor
        initialValues={EMPTY_EXERCISE_FORM}
        submitLabel="Save exercise"
        onSaved={(id) => navigate(exercisePath(id), { replace: true })}
        onCancel={() => goBack('/exercises')}
      />
    </>
  );
}

export function ExerciseEditPage({ exerciseId }: { exerciseId: string }) {
  const { exercise, loaded } = useExercise(exerciseId);
  if (!loaded) return <PageHeader title="Edit exercise" backTo={exercisePath(exerciseId)} />;
  if (!exercise) return <ExerciseNotFound title="Edit exercise" />;
  if (!exercise.isCustom) {
    return (
      <>
        <PageHeader title="Edit exercise" backTo={exercisePath(exerciseId)} />
        <p className="notice notice-page">
          <Icon name="info" size={18} />
          <span>Built-in exercises can't be changed. You can add your own version instead.</span>
        </p>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Edit exercise" backTo={exercisePath(exerciseId)} />
      <ExerciseEditor
        key={exercise.id}
        initialValues={exerciseToFormValues(exercise)}
        editing={exercise}
        submitLabel="Save changes"
        onSaved={() => goBack(exercisePath(exerciseId))}
        onCancel={() => goBack(exercisePath(exerciseId))}
      />
    </>
  );
}

interface ExerciseEditorProps {
  initialValues: ExerciseFormValues;
  editing?: Exercise;
  submitLabel: string;
  onSaved: (id: string) => void;
  onCancel: () => void;
}

function ExerciseEditor({ initialValues, editing, submitLabel, onSaved, onCancel }: ExerciseEditorProps) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<ExerciseFormErrors>({});
  const [duplicate, setDuplicate] = useState<Exercise | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  // Point out an exercise with the same name while typing.
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!values.name.trim()) {
        setDuplicate(null);
        return;
      }
      findExerciseByName(values.name, editing?.id)
        .then((found) => {
          if (!cancelled) setDuplicate(found ?? null);
        })
        .catch(() => undefined);
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [values.name, editing?.id]);

  const setField = <K extends ExerciseField>(field: K, value: ExerciseFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving') return;
    const result = validateExerciseForm(values);
    if (!result.input) {
      setErrors(result.errors);
      focusFirstInvalid(invalidExerciseFieldIds(result.errors));
      return;
    }
    setStatus('saving');
    try {
      if (editing) {
        await updateCustomExercise(editing.id, result.input);
        onSaved(editing.id);
      } else {
        onSaved(await addCustomExercise(result.input));
      }
    } catch (error) {
      if (error instanceof DuplicateExerciseError) {
        setStatus('idle');
        setErrors({ name: `${error.message} Choose another name.` });
        focusFirstInvalid([exerciseFieldId('name')]);
        return;
      }
      console.error('Could not save the exercise', error);
      setStatus('failed');
    }
  };

  const id = exerciseFieldId;

  return (
    <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
      <section className="card form" aria-labelledby="exercise-about-title">
        <h2 className="card-title" id="exercise-about-title">
          Exercise
        </h2>
        <TextField
          id={id('name')}
          label="Name"
          value={values.name}
          onChange={(value) => setField('name', value)}
          maxLength={LIMITS.name}
          placeholder="For example: Sled push"
          error={errors.name}
        />
        {duplicate && !errors.name && (
          <p className="notice notice-warning" role="status">
            <Icon name="alert" size={18} />
            <span>
              “{duplicate.name}” is already in the library.{' '}
              <Link to={exercisePath(duplicate.id)}>Open it</Link> or choose another name.
            </span>
          </p>
        )}
        <SelectField
          id={id('bodyPart')}
          label="Body part"
          value={values.bodyPart}
          options={BODY_PARTS}
          onChange={(value) => setField('bodyPart', value)}
        />
        {values.bodyPart === 'legs' && (
          <SelectField
            id={id('legRegion')}
            label="Leg muscles"
            value={values.legRegion}
            options={LEG_REGIONS}
            onChange={(value) => setField('legRegion', value)}
          />
        )}
        <SelectField
          id={id('equipment')}
          label="Equipment"
          value={values.equipment}
          options={EQUIPMENT}
          onChange={(value) => setField('equipment', value)}
        />
        <div className="field">
          <p className="field-label" id="exercise-level-label">
            Level
          </p>
          <Segmented
            labelledBy="exercise-level-label"
            value={values.difficulty}
            options={DIFFICULTIES}
            onChange={(value) => setField('difficulty', value)}
          />
        </div>
        <SelectField
          id={id('type')}
          label="Type"
          value={values.type}
          options={EXERCISE_TYPES}
          onChange={(value) => setField('type', value)}
          hint="Compound exercises move several joints (a squat); isolation ones move one (a curl)."
        />
        <SelectField
          id={id('tracking')}
          label="Log sets as"
          value={values.tracking}
          options={TRACKING_MODES}
          onChange={(value) => setField('tracking', value)}
        />
      </section>

      <section className="card form" aria-labelledby="exercise-muscles-title">
        <h2 className="card-title" id="exercise-muscles-title">
          Muscles
        </h2>
        <TextField
          id={id('primaryMuscle')}
          label="Main muscle"
          value={values.primaryMuscle}
          onChange={(value) => setField('primaryMuscle', value)}
          maxLength={LIMITS.muscle}
          placeholder="For example: Quads"
          error={errors.primaryMuscle}
        />
        <TextField
          id={id('secondaryMuscles')}
          label="Other muscles"
          optional
          value={values.secondaryMuscles}
          onChange={(value) => setField('secondaryMuscles', value)}
          placeholder="For example: Glutes, Calves"
          hint="Separate them with commas."
          error={errors.secondaryMuscles}
        />
      </section>

      <section className="card form" aria-labelledby="exercise-howto-title">
        <h2 className="card-title" id="exercise-howto-title">
          How to do it
        </h2>
        <TextAreaField
          id={id('purpose')}
          label="What it's for"
          optional
          rows={2}
          maxLength={LIMITS.purpose}
          value={values.purpose}
          onChange={(value) => setField('purpose', value)}
          error={errors.purpose}
        />
        <TextAreaField
          id={id('formCues')}
          label="Form cues"
          optional
          value={values.formCues}
          onChange={(value) => setField('formCues', value)}
          hint="One per line."
          error={errors.formCues}
        />
        <TextAreaField
          id={id('commonMistakes')}
          label="Common mistakes"
          optional
          rows={3}
          value={values.commonMistakes}
          onChange={(value) => setField('commonMistakes', value)}
          hint="One per line."
          error={errors.commonMistakes}
        />
      </section>

      {status === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          The exercise could not be saved. Please try again.
        </p>
      )}

      <div className="sticky-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
          {status === 'saving' ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
