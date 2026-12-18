/*
 * Saving files from the app. Everything stays on the device: a download saves the file
 * to the phone's Downloads (or Files on iPhone), and sharing hands it to another app the
 * user picks, such as a cloud drive or email.
 */

/** Saves a file through the browser's download. */
export function downloadFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.rel = 'noopener';
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start reading the file after click() returns, so it is released later.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Whether the share sheet can take these files. Browsers only share some file types:
 * Chrome on Android, for one, refuses .json files, so check before offering to share.
 */
export function canShareFiles(files: readonly File[]): boolean {
  try {
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [...files] });
  } catch {
    return false;
  }
}

/** Opens the share sheet. Resolves to false when it was closed without sharing. */
export async function shareFiles(files: readonly File[], title: string): Promise<boolean> {
  try {
    await navigator.share({ files: [...files], title });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return false;
    throw error;
  }
}
