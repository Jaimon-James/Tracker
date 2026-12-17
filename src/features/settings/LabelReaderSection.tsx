import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';
import { getOcrStatus, OCR_DOWNLOAD_MB, prepareOcr, releaseOcr, type OcrStatus } from '../scan/ocr';

type State = OcrStatus | 'checking' | 'downloading' | 'failed';

const MESSAGES: Record<State, string> = {
  checking: 'Checking…',
  ready: 'Downloaded. Label scanning works offline.',
  'not-downloaded': `Not downloaded yet. It downloads the first time you scan a label (about ${OCR_DOWNLOAD_MB} MB), or download it now to scan offline later.`,
  unknown: `Downloads the first time you scan a label (about ${OCR_DOWNLOAD_MB} MB). Install the app to keep it for offline use.`,
  downloading: 'Downloading…',
  failed: "The download didn't finish. Check your internet connection and try again.",
};

/** Settings → Label reader: whether OCR works offline, and a way to download it now. */
export function LabelReaderSection() {
  const [state, setState] = useState<State>('checking');

  useEffect(() => {
    let cancelled = false;
    getOcrStatus()
      .then((status) => {
        if (!cancelled) setState(status);
      })
      .catch(() => {
        if (!cancelled) setState('unknown');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const download = async () => {
    setState('downloading');
    try {
      await prepareOcr();
      await releaseOcr();
      setState(await getOcrStatus());
    } catch (error) {
      console.error('Label reader download failed', error);
      setState('failed');
    }
  };

  return (
    <div className="card">
      <p className="settings-status">
        <Icon name={state === 'ready' ? 'check' : 'download'} size={18} />
        <span role="status">{MESSAGES[state]}</span>
      </p>
      {(state === 'not-downloaded' || state === 'failed' || state === 'downloading') && (
        <button
          type="button"
          className="btn"
          onClick={() => void download()}
          disabled={state === 'downloading'}
        >
          <Icon name="download" size={18} />
          {state === 'downloading' ? 'Downloading…' : 'Download now'}
        </button>
      )}
      <p className="muted small">
        Labels are read on this phone with Tesseract, an open-source text reader. Photos are
        never uploaded.
      </p>
    </div>
  );
}
