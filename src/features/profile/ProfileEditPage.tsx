import { useState, type FormEvent } from 'react';
import { useAppData } from '../../app/appData';
import { goBack } from '../../app/router';
import { focusFirstInvalid } from '../../components/focusFirstInvalid';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { saveProfile } from '../../db/profile';
import { ActivityGoalFields, AboutYouFields, BodyFields } from './ProfileFields';
import {
  invalidFieldIds,
  profileToFormValues,
  validateProfileForm,
  withoutErrors,
  type ProfileField,
  type ProfileFormErrors,
  type ProfileFormValues,
} from './profileForm';

/** Settings → Profile: edit everything entered during onboarding. */
export function ProfileEditPage() {
  const { profile, settings } = useAppData();
  const unit = settings.weightUnit;
  const [values, setValues] = useState(() => profileToFormValues(profile, unit));
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'failed'>('idle');

  const setField = <K extends ProfileField>(field: K, value: ProfileFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => withoutErrors(current, [field]));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === 'saving') return;

    const result = validateProfileForm(values, unit, profile);
    if (!result.input) {
      setErrors(result.errors);
      focusFirstInvalid(invalidFieldIds(result.errors));
      return;
    }

    setStatus('saving');
    try {
      await saveProfile(result.input);
      goBack('/settings');
    } catch (error) {
      console.error('Could not save the profile', error);
      setStatus('failed');
    }
  };

  const fieldProps = { values, errors, unit, onChange: setField };

  return (
    <>
      <PageHeader title="Profile" backTo="/settings" />
      <form className="stack" onSubmit={(event) => void submit(event)} noValidate>
        <section className="card form" aria-labelledby="profile-about-title">
          <h2 className="card-title" id="profile-about-title">
            About you
          </h2>
          <AboutYouFields {...fieldProps} />
        </section>

        <section className="card form" aria-labelledby="profile-body-title">
          <h2 className="card-title" id="profile-body-title">
            Your body
          </h2>
          <BodyFields {...fieldProps} weightHint="A new weight is also logged for today." />
        </section>

        <section className="card form" aria-labelledby="profile-goal-title">
          <h2 className="card-title" id="profile-goal-title">
            Activity and goal
          </h2>
          <ActivityGoalFields {...fieldProps} />
        </section>

        {status === 'failed' && (
          <p className="form-error" role="alert">
            <Icon name="alert" size={18} />
            Your changes could not be saved. Please try again.
          </p>
        )}

        <div className="sticky-actions">
          <button type="button" className="btn" onClick={() => goBack('/settings')}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>
            {status === 'saving' ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </>
  );
}
