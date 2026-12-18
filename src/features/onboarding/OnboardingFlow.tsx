import { useEffect, useRef, useState, type FormEvent } from 'react';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon, type IconName } from '../../components/Icon';
import { Segmented } from '../../components/Segmented';
import { completeOnboarding } from '../../db/profile';
import type { WeightUnit } from '../../db/types';
import { ActivityGoalFields, AboutYouFields, BodyFields } from '../profile/ProfileFields';
import {
  EMPTY_PROFILE_FORM,
  invalidFieldIds,
  pickErrors,
  validateProfileForm,
  withoutErrors,
  type ProfileField,
  type ProfileFormErrors,
  type ProfileFormValues,
} from '../profile/profileForm';
import { WEIGHT_UNIT_OPTIONS } from '../profile/profileOptions';
import { RestoreFromFile } from '../settings/RestoreFromFile';

interface Step {
  id: 'welcome' | 'about' | 'body' | 'goal';
  title: string;
  intro: string;
  /** The fields checked before moving on. */
  fields: readonly ProfileField[];
}

const STEPS: readonly Step[] = [
  {
    id: 'welcome',
    title: 'Welcome to Tracker',
    intro: 'Track what you eat and how you train, in one app.',
    fields: [],
  },
  {
    id: 'about',
    title: 'About you',
    intro: 'This helps estimate how many calories you burn.',
    fields: ['name', 'sex', 'age'],
  },
  {
    id: 'body',
    title: 'Your body',
    intro: 'Your calorie and protein goals are based on these.',
    fields: ['heightCm', 'weight', 'bodyFatPct'],
  },
  {
    id: 'goal',
    title: 'Activity and goal',
    intro: 'Both are optional. You can add or change them later in Settings.',
    fields: ['activityLevel', 'targetWeight'],
  },
];

const FEATURES: readonly { icon: IconName; text: string }[] = [
  { icon: 'utensils', text: 'Log food, and see calories and protein against your daily goal.' },
  { icon: 'dumbbell', text: 'Record workouts with sets, reps and weights, and see your progress.' },
  { icon: 'lock', text: 'Your data stays on this phone. No account, no ads, and it works offline.' },
];

/** First-launch setup. Shown instead of the app until a profile is saved. */
export function OnboardingFlow({ initialUnit }: { initialUnit: WeightUnit }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [values, setValues] = useState<ProfileFormValues>(EMPTY_PROFILE_FORM);
  const [unit, setUnit] = useState<WeightUnit>(initialUnit);
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStepRef = useRef(stepIndex);

  const step = STEPS[stepIndex];
  const stepCount = STEPS.length - 1; // the welcome screen isn't counted
  const isLastStep = stepIndex === STEPS.length - 1;

  // On a new step, start at the top and move focus to its heading, so screen readers
  // announce it.
  useEffect(() => {
    if (shownStepRef.current === stepIndex) return;
    shownStepRef.current = stepIndex;
    window.scrollTo(0, 0);
    headingRef.current?.focus();
  }, [stepIndex]);

  const setField = <K extends ProfileField>(field: K, value: ProfileFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => withoutErrors(current, [field]));
  };

  const changeUnit = (next: WeightUnit) => {
    setUnit(next);
    // The allowed range changed, so earlier weight messages no longer apply.
    setErrors((current) => withoutErrors(current, ['weight', 'targetWeight']));
  };

  const goBack = () => {
    setErrors({});
    setStatus('idle');
    setStepIndex((index) => Math.max(0, index - 1));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving') return;

    const result = validateProfileForm(values, unit);
    const stepErrors = pickErrors(result.errors, step.fields);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      focusFirstInvalid(invalidFieldIds(stepErrors));
      return;
    }
    setErrors({});

    if (!isLastStep) {
      setStepIndex((index) => index + 1);
      return;
    }
    if (!result.input) {
      // Not expected, as every step was checked; show the first step with a problem.
      const firstInvalid = STEPS.findIndex(
        (candidate) => Object.keys(pickErrors(result.errors, candidate.fields)).length > 0,
      );
      setErrors(result.errors);
      setStepIndex(Math.max(firstInvalid, 1));
      return;
    }

    setStatus('saving');
    try {
      // Once saved, <App> replaces this flow with the app itself.
      await completeOnboarding(result.input, unit);
    } catch (error) {
      console.error('Could not save the profile', error);
      setStatus('failed');
    }
  };

  const fieldProps = { values, errors, unit, onChange: setField };
  const saving = status === 'saving';

  return (
    <main className="onboarding">
      {stepIndex > 0 && (
        <div className="onboarding-progress">
          <p className="small muted" id="onboarding-progress-label">
            Step {stepIndex} of {stepCount}
          </p>
          <div
            className="progress"
            role="progressbar"
            aria-labelledby="onboarding-progress-label"
            aria-valuemin={0}
            aria-valuemax={stepCount}
            aria-valuenow={stepIndex}
          >
            <div className="progress-bar" style={{ width: `${(stepIndex / stepCount) * 100}%` }} />
          </div>
        </div>
      )}

      <form
        className="onboarding-form"
        onSubmit={(event) => void submit(event)}
        noValidate
        aria-labelledby="onboarding-title"
      >
        {step.id === 'welcome' && (
          <img
            className="onboarding-logo"
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            width={88}
            height={88}
          />
        )}
        <h1 id="onboarding-title" ref={headingRef} tabIndex={-1}>
          {step.title}
        </h1>
        <p className="onboarding-intro">{step.intro}</p>

        {step.id === 'welcome' && (
          <>
            <ul className="feature-list">
              {FEATURES.map((feature) => (
                <li key={feature.icon}>
                  <Icon name={feature.icon} />
                  <span>{feature.text}</span>
                </li>
              ))}
            </ul>
            <p className="muted small">
              Setup takes about a minute. You can change everything later in Settings.
            </p>
            <div className="onboarding-restore">
              <p className="muted small">Used Tracker before? Restore your backup instead.</p>
              <RestoreFromFile chooseLabel="Restore from a backup" confirmReplace={false} />
            </div>
          </>
        )}

        {step.id === 'about' && (
          <div className="form">
            <AboutYouFields {...fieldProps} />
          </div>
        )}

        {step.id === 'body' && (
          <div className="form">
            <div className="field">
              <p className="field-label" id="onboarding-unit-label">
                Weight unit
              </p>
              <Segmented
                labelledBy="onboarding-unit-label"
                value={unit}
                options={WEIGHT_UNIT_OPTIONS}
                onChange={changeUnit}
              />
            </div>
            <BodyFields
              {...fieldProps}
              weightHint="This becomes the first entry in your body-weight log."
            />
          </div>
        )}

        {step.id === 'goal' && (
          <div className="form">
            <ActivityGoalFields {...fieldProps} />
          </div>
        )}

        {status === 'failed' && (
          <p className="form-error" role="alert">
            <Icon name="alert" size={18} />
            Your profile could not be saved. Please try again.
          </p>
        )}

        <div className="sticky-actions">
          {stepIndex > 0 && (
            <button type="button" className="btn" onClick={goBack} disabled={saving}>
              Back
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {stepIndex === 0
              ? 'Get started'
              : !isLastStep
                ? 'Continue'
                : saving
                  ? 'Saving…'
                  : 'Finish setup'}
          </button>
        </div>
      </form>
    </main>
  );
}
