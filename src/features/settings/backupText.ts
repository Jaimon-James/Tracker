/** When a backup was made, e.g. "18 Dec 2026, 09:30", in the phone's language. */
export function formatBackupTime(time: number | string): string {
  return new Date(time).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
