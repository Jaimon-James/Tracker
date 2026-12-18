import { useRef, useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { Icon } from '../../components/Icon';
import { restoreBackup } from '../../db/backup';
import { backupContents, MAX_BACKUP_BYTES, parseBackup, tableCounts, type Backup } from '../../db/backupFormat';
import { db } from '../../db/db';
import { formatBackupTime } from './backupText';

type State =
  | { step: 'idle' }
  | { step: 'reading' }
  | { step: 'chosen'; backup: Backup; fileName: string }
  | { step: 'restoring'; backup: Backup; fileName: string }
  | { step: 'restored' }
  | { step: 'failed'; message: string };

interface RestoreFromFileProps {
  /** Label of the button that opens the file picker. */
  chooseLabel: string;
  /**
   * Asks before replacing the data in the app. Off on the welcome screen, where there
   * is nothing yet to lose.
   */
  confirmReplace: boolean;
}

/**
 * Picks a backup file, shows what it holds, and restores it. Once the restore is done,
 * every screen shows the restored data (and the app opens if setup was still showing).
 */
export function RestoreFromFile({ chooseLabel, confirmReplace }: RestoreFromFileProps) {
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ step: 'idle' });

  const readFile = async (file: File) => {
    if (file.size > MAX_BACKUP_BYTES) {
      setState({ step: 'failed', message: 'This file is too large to be a Tracker backup.' });
      return;
    }
    setState({ step: 'reading' });
    try {
      const result = parseBackup(await file.text(), db.verno);
      setState(
        result.ok
          ? { step: 'chosen', backup: result.backup, fileName: file.name }
          : { step: 'failed', message: result.error },
      );
    } catch (error) {
      console.error('Could not read the backup file', error);
      setState({ step: 'failed', message: 'The file could not be read. Please try again.' });
    }
  };

  const restore = async (backup: Backup, fileName: string) => {
    if (
      confirmReplace &&
      !(await confirm({
        title: 'Replace all your data?',
        message: `Everything in the app now is replaced by the backup from ${formatBackupTime(backup.exportedAt)}. This can’t be undone.`,
        confirmLabel: 'Replace my data',
        destructive: true,
      }))
    ) {
      return;
    }
    setState({ step: 'restoring', backup, fileName });
    try {
      await restoreBackup(backup);
      setState({ step: 'restored' });
    } catch (error) {
      console.error('Could not restore the backup', error);
      setState({ step: 'failed', message: 'The backup could not be restored. Your data has not changed.' });
    }
  };

  const chosen = state.step === 'chosen' || state.step === 'restoring' ? state : null;

  return (
    <div className="restore">
      <input
        ref={inputRef}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="backup-file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so choosing the same file again still counts as a change.
          event.target.value = '';
          if (file) void readFile(file);
        }}
      />

      {chosen ? (
        <section className="restore-preview" aria-labelledby="restore-preview-title">
          <h3 className="list-row-title" id="restore-preview-title">
            Backup from {formatBackupTime(chosen.backup.exportedAt)}
          </h3>
          <p className="muted small restore-file">
            {chosen.fileName} · Tracker {chosen.backup.appVersion}
          </p>
          <ul className="bullet-list">
            {backupContents(tableCounts(chosen.backup.tables)).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <div className="button-row">
            <button
              type="button"
              className={confirmReplace ? 'btn btn-danger-solid' : 'btn btn-primary'}
              disabled={state.step === 'restoring'}
              onClick={() => void restore(chosen.backup, chosen.fileName)}
            >
              <Icon name="upload" size={18} />
              {state.step === 'restoring' ? 'Restoring…' : 'Restore this backup'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={state.step === 'restoring'}
              onClick={() => setState({ step: 'idle' })}
            >
              Cancel
            </button>
          </div>
        </section>
      ) : (
        <button
          type="button"
          className="btn"
          disabled={state.step === 'reading'}
          onClick={() => inputRef.current?.click()}
        >
          <Icon name="upload" size={18} />
          {state.step === 'reading' ? 'Reading the file…' : chooseLabel}
        </button>
      )}

      {state.step === 'restored' && (
        <p className="notice" role="status">
          <Icon name="check" size={18} />
          Your backup has been restored.
        </p>
      )}
      {state.step === 'failed' && (
        <p className="form-error" role="alert">
          <Icon name="alert" size={18} />
          {state.message}
        </p>
      )}
    </div>
  );
}
