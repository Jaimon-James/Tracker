import { useState } from 'react';
import { useAppData } from '../../app/appData';
import { Icon } from '../../components/Icon';
import { PageHeader } from '../../components/PageHeader';
import { backupToJson, createBackup, exportCsvFiles, recordBackup, useRowCounts, type CsvFile } from '../../db/backup';
import { backupContents, backupFileName, type Backup } from '../../db/backupFormat';
import { BACKUP_TABLES, type TableName } from '../../db/backupTables';
import { APP_VERSION } from '../../lib/appInfo';
import { CSV_BOM } from '../../lib/csv';
import { todayISO } from '../../lib/dates';
import { canShareFiles, downloadFile, shareFiles } from '../../lib/download';
import { createZip } from '../../lib/zip';
import { formatBackupTime } from './backupText';
import { RestoreFromFile } from './RestoreFromFile';

type Status = { kind: 'busy' } | { kind: 'done'; text: string } | { kind: 'failed'; text: string } | null;

const BACKUP_FAILED = 'The backup could not be made. Please try again.';
const EXPORT_FAILED = 'The CSV files could not be made. Please try again.';

/** A backup and its file, ready to save. */
interface BackupFile {
  backup: Backup;
  file: File;
}

async function makeBackupFile(): Promise<BackupFile> {
  const backup = await createBackup({ appVersion: APP_VERSION });
  const name = backupFileName(todayISO(new Date(backup.exportedAt)));
  return { backup, file: new File([backupToJson(backup)], name, { type: 'application/json' }) };
}

/** Whether this browser can share a backup file (Chrome on Android, for one, can't). */
function canShareBackups(): boolean {
  return canShareFiles([new File(['{}'], backupFileName(todayISO()), { type: 'application/json' })]);
}

export function BackupPage() {
  return (
    <>
      <PageHeader title="Backup and restore" backTo="/settings" />

      <h2 className="section-title">Back up</h2>
      <BackupSection />

      <h2 className="section-title">Restore</h2>
      <div className="card">
        <p className="card-intro muted small">
          Restoring replaces everything in the app with the data in a backup file, for
          example on a new phone.
        </p>
        <RestoreFromFile chooseLabel="Choose a backup file" confirmReplace />
      </div>

      <h2 className="section-title">Export for spreadsheets</h2>
      <CsvSection />
    </>
  );
}

function BackupSection() {
  const { settings } = useAppData();
  const counts = useRowCounts();
  const [canShare] = useState(canShareBackups);
  const [status, setStatus] = useState<Status>(null);
  /** A backup made for sharing when the share sheet couldn't open straight away. */
  const [readyToShare, setReadyToShare] = useState<BackupFile | null>(null);
  const busy = status?.kind === 'busy';

  const download = async () => {
    setStatus({ kind: 'busy' });
    setReadyToShare(null);
    try {
      const { backup, file } = await makeBackupFile();
      downloadFile(file, file.name);
      await recordBackup(backup);
      setStatus({ kind: 'done', text: `Saved ${file.name} to your downloads.` });
    } catch (error) {
      console.error('Could not make the backup', error);
      setStatus({ kind: 'failed', text: BACKUP_FAILED });
    }
  };

  const share = async (prepared?: BackupFile) => {
    setStatus({ kind: 'busy' });
    setReadyToShare(null);
    let backupFile = prepared;
    try {
      backupFile ??= await makeBackupFile();
      if (await shareFiles([backupFile.file], 'Tracker backup')) {
        await recordBackup(backupFile.backup);
        setStatus({ kind: 'done', text: `Shared ${backupFile.file.name}.` });
      } else {
        setStatus(null);
      }
    } catch (error) {
      // Browsers only open the share sheet right after a tap. Making a large backup can
      // take longer than that, so it is offered again with the file ready.
      if (error instanceof DOMException && error.name === 'NotAllowedError' && backupFile && !prepared) {
        setReadyToShare(backupFile);
        setStatus(null);
        return;
      }
      console.error('Could not share the backup', error);
      setStatus({ kind: 'failed', text: BACKUP_FAILED });
    }
  };

  return (
    <div className="card">
      <p className="card-intro muted small">
        Your data is only on this phone. Save a backup now and then and keep it somewhere
        else, such as your computer or cloud drive: if the phone is lost or the app’s data
        is cleared, a backup is the only way to get it back.
      </p>
      <dl className="details">
        <div>
          <dt>Last backup</dt>
          <dd>{settings.lastBackupAt ? formatBackupTime(settings.lastBackupAt) : 'Never'}</dd>
        </div>
      </dl>
      <p className="muted small backup-contents">
        In the app now: {counts ? backupContents(counts).join(', ') : '…'}
      </p>
      <div className="button-row">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void download()}>
          <Icon name="download" size={18} />
          {busy ? 'Making the backup…' : 'Download backup'}
        </button>
        {canShare &&
          (readyToShare ? (
            <button type="button" className="btn" onClick={() => void share(readyToShare)}>
              <Icon name="share" size={18} />
              Share the backup file
            </button>
          ) : (
            <button type="button" className="btn" disabled={busy} onClick={() => void share()}>
              <Icon name="share" size={18} />
              Share…
            </button>
          ))}
      </div>
      <StatusMessage status={status} />
    </div>
  );
}

function CsvSection() {
  const counts = useRowCounts();
  const [status, setStatus] = useState<Status>(null);
  const busy = status?.kind === 'busy';

  /** Makes the CSV files (one read for all), then saves the ones picked. */
  const save = async (pick: (files: CsvFile[]) => { blob: Blob; name: string }) => {
    setStatus({ kind: 'busy' });
    try {
      const { blob, name } = pick(await exportCsvFiles());
      downloadFile(blob, name);
      setStatus({ kind: 'done', text: `Saved ${name} to your downloads.` });
    } catch (error) {
      console.error('Could not export CSV', error);
      setStatus({ kind: 'failed', text: EXPORT_FAILED });
    }
  };

  const downloadAll = () =>
    save((files) => ({
      blob: new Blob([createZip(files.map((file) => ({ name: file.fileName, content: CSV_BOM + file.csv })))], {
        type: 'application/zip',
      }),
      name: `tracker-csv-${todayISO()}.zip`,
    }));

  const downloadOne = (table: TableName) =>
    save((files) => {
      const file = files.find((candidate) => candidate.table === table);
      if (!file) throw new Error(`No CSV for ${table}`);
      return {
        blob: new Blob([CSV_BOM + file.csv], { type: 'text/csv;charset=utf-8' }),
        name: `tracker-${file.fileName.replace(/\.csv$/, '')}-${todayISO()}.csv`,
      };
    });

  return (
    <>
      <div className="card">
        <p className="card-intro muted small">
          CSV files open in Excel, Google Sheets or Power BI, one file per table. They are
          for looking at your data: to move it to another phone, use a backup.
        </p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void downloadAll()}>
          <Icon name="download" size={18} />
          Download all tables (.zip)
        </button>
        <StatusMessage status={status} />
      </div>
      <ul className="list card csv-list" aria-label="Tables">
        {BACKUP_TABLES.filter((table) => table.csvFile).map((table) => (
          <li key={table.name} className="list-row">
            <div className="list-row-main">
              <span className="list-row-title">{table.label}</span>
              <span className="list-row-sub">
                {counts ? `${counts[table.name].toLocaleString()} ${counts[table.name] === 1 ? 'row' : 'rows'}` : '…'}
              </span>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              aria-label={`Download ${table.label} as CSV`}
              onClick={() => void downloadOne(table.name)}
            >
              <Icon name="download" size={16} />
              CSV
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function StatusMessage({ status }: { status: Status }) {
  if (status?.kind === 'done') {
    return (
      <p className="notice status-message" role="status">
        <Icon name="check" size={18} />
        {status.text}
      </p>
    );
  }
  if (status?.kind === 'failed') {
    return (
      <p className="form-error status-message" role="alert">
        <Icon name="alert" size={18} />
        {status.text}
      </p>
    );
  }
  return null;
}
