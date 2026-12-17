import { useEffect, useState } from 'react';
import { checkForUpdates, type UpdateCheckResult } from '../../app/serviceWorker';
import { ComingSoon } from '../../components/ComingSoon';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { Segmented } from '../../components/Segmented';
import { updateSettings, useSettings } from '../../db/settings';
import type { ThemePreference } from '../../db/types';
import { APP_VERSION, BUILD_DATE, COMMIT_HASH, REPO_URL } from '../../lib/appInfo';
import {
  formatBytes,
  getStorageStatus,
  requestPersistentStorage,
  type StorageStatus,
} from '../../lib/storage';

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
  const settings = useSettings();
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
        </dl>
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

      <ComingSoon
        title="More settings"
        items={[
          'Profile and kg/lb units (milestone 2)',
          'Goal plan (milestone 5)',
          'Exercise timer and rest timer (milestone 7)',
          'Backup: export and import as JSON, CSV per table (milestone 9)',
        ]}
      />
    </>
  );
}
