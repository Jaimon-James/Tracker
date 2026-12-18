import { useEffect, useState } from 'react';
import { useAppData } from '../../app/appData';
import { checkForUpdates, type UpdateCheckResult } from '../../app/serviceWorker';
import { Icon } from '../../components/Icon';
import { Link } from '../../components/Link';
import { PageHeader } from '../../components/PageHeader';
import { Segmented } from '../../components/Segmented';
import { updateSettings } from '../../db/settings';
import type { Profile, ThemePreference, WeightUnit } from '../../db/types';
import { APP_VERSION, BUILD_DATE, COMMIT_HASH, REPO_URL } from '../../lib/appInfo';
import {
  formatBytes,
  getStorageStatus,
  requestPersistentStorage,
  type StorageStatus,
} from '../../lib/storage';
import { formatDecimal, formatWeight } from '../../lib/units';
import { activityLabel, sexLabel, WEIGHT_UNIT_OPTIONS } from '../profile/profileOptions';
import { formatBackupTime } from './backupText';
import { GoalSection } from './GoalSection';
import { LabelReaderSection } from './LabelReaderSection';
import { WorkoutSettingsSection } from './WorkoutSettingsSection';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const UPDATE_MESSAGES: Record<UpdateCheckResult, string> = {
  'update-found': 'A new version is downloading. You will be asked to update.',
  'up-to-date': 'You have the latest version.',
  unavailable: 'Updates are checked once the app is installed or opened from the web.',
  offline: 'You are offline. Connect to the internet to check for updates.',
};

export function SettingsPage() {
  const { settings, profile } = useAppData();
  const [storage, setStorage] = useState<StorageStatus | null>(null);
  const [updateStatus, setUpdateStatus] = useState<'checking' | UpdateCheckResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    getStorageStatus()
      .catch((): StorageStatus => ({ persisted: null }))
      .then((status) => {
        if (!cancelled) setStorage(status);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const protectData = async () => {
    try {
      await requestPersistentStorage();
      setStorage(await getStorageStatus());
    } catch {
      setStorage({ persisted: null });
    }
  };

  const runUpdateCheck = async () => {
    setUpdateStatus('checking');
    try {
      setUpdateStatus(await checkForUpdates());
    } catch {
      setUpdateStatus('offline');
    }
  };

  return (
    <>
      <PageHeader title="Settings" />

      <h2 className="section-title">Profile</h2>
      <div className="card">
        <ProfileSummary profile={profile} unit={settings.weightUnit} />
        <div className="button-row">
          <Link to="/settings/profile" className="btn">
            <Icon name="edit" size={18} />
            Edit profile
          </Link>
          <Link to="/weight" className="btn btn-ghost">
            <Icon name="scale" size={18} />
            Body-weight log
          </Link>
        </div>
      </div>

      <h2 className="section-title">Goal</h2>
      <GoalSection />

      <h2 className="section-title">Workout</h2>
      <WorkoutSettingsSection />

      <h2 className="section-title">Units</h2>
      <div className="card">
        <p className="field-label" id="weight-unit-label">
          Weight unit
        </p>
        <Segmented
          labelledBy="weight-unit-label"
          value={settings.weightUnit}
          options={WEIGHT_UNIT_OPTIONS}
          onChange={(weightUnit) => void updateSettings({ weightUnit })}
        />
        <p className="muted small">
          For body weight and the weights you lift. Weights are saved in kg, so switching
          never changes your data.
        </p>
      </div>

      <h2 className="section-title">Appearance</h2>
      <div className="card">
        <p className="field-label" id="theme-label">
          Theme
        </p>
        <Segmented
          labelledBy="theme-label"
          value={settings.theme}
          options={THEME_OPTIONS}
          onChange={(theme) => void updateSettings({ theme })}
        />
      </div>

      <h2 className="section-title">Data and storage</h2>
      <div className="card">
        <dl className="details">
          <div>
            <dt>Where your data is</dt>
            <dd>On this device only</dd>
          </div>
          <div>
            <dt>Protected from automatic cleanup</dt>
            <dd>
              {storage === null
                ? '…'
                : storage.persisted === null
                  ? 'Not supported by this browser'
                  : storage.persisted
                    ? 'Yes'
                    : 'Not yet'}
            </dd>
          </div>
          {storage?.usageBytes !== undefined && (
            <div>
              <dt>Space used</dt>
              <dd>{formatBytes(storage.usageBytes)}</dd>
            </div>
          )}
          <div>
            <dt>Last backup</dt>
            <dd>{settings.lastBackupAt ? formatBackupTime(settings.lastBackupAt) : 'Never'}</dd>
          </div>
        </dl>
        <div className="button-row">
          <Link to="/settings/backup" className="btn">
            <Icon name="download" size={18} />
            Backup and restore
          </Link>
        </div>
        {storage?.persisted === false && (
          <>
            <p className="muted small">
              Without protection, the browser may clear app data when the phone runs low on
              space. Installing the app usually turns protection on.
            </p>
            <button type="button" className="btn" onClick={() => void protectData()}>
              Protect my data
            </button>
          </>
        )}
      </div>

      <h2 className="section-title">Label reader</h2>
      <LabelReaderSection />

      <h2 className="section-title">About</h2>
      <div className="card">
        <dl className="details">
          <div>
            <dt>Version</dt>
            <dd>{APP_VERSION}</dd>
          </div>
          <div>
            <dt>Build</dt>
            <dd>
              {COMMIT_HASH} · {new Date(BUILD_DATE).toLocaleDateString()}
            </dd>
          </div>
        </dl>
        <div className="button-row">
          <button
            type="button"
            className="btn"
            onClick={() => void runUpdateCheck()}
            disabled={updateStatus === 'checking'}
          >
            <Icon name="refresh" size={18} />
            {updateStatus === 'checking' ? 'Checking…' : 'Check for updates'}
          </button>
          <a className="btn btn-ghost" href={REPO_URL} target="_blank" rel="noreferrer">
            <Icon name="external" size={18} />
            Source code
          </a>
        </div>
        {updateStatus && updateStatus !== 'checking' && (
          <p className="muted small" role="status">
            {UPDATE_MESSAGES[updateStatus]}
          </p>
        )}
      </div>
    </>
  );
}

function ProfileSummary({ profile, unit }: { profile: Profile; unit: WeightUnit }) {
  const notSet = <dd className="muted">Not set</dd>;
  return (
    <dl className="details">
      {profile.name && (
        <div>
          <dt>Name</dt>
          <dd>{profile.name}</dd>
        </div>
      )}
      <div>
        <dt>Sex</dt>
        <dd>{sexLabel(profile.sex)}</dd>
      </div>
      <div>
        <dt>Age</dt>
        <dd>{profile.age} years</dd>
      </div>
      <div>
        <dt>Height</dt>
        <dd>{formatDecimal(profile.heightCm)} cm</dd>
      </div>
      <div>
        <dt>Weight</dt>
        <dd>{formatWeight(profile.weightKg, unit)}</dd>
      </div>
      <div>
        <dt>Body fat</dt>
        {profile.bodyFatPct === undefined ? notSet : <dd>{formatDecimal(profile.bodyFatPct)}%</dd>}
      </div>
      <div>
        <dt>Activity level</dt>
        {profile.activityLevel ? <dd>{activityLabel(profile.activityLevel)}</dd> : notSet}
      </div>
      <div>
        <dt>Target weight</dt>
        {profile.targetWeightKg === undefined ? (
          notSet
        ) : (
          <dd>{formatWeight(profile.targetWeightKg, unit)}</dd>
        )}
      </div>
    </dl>
  );
}
