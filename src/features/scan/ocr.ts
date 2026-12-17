import type { LoggerMessage, Worker as TesseractWorker } from 'tesseract.js';
import { parseLabel, type ParsedLabel } from './labelParser';

/**
 * Runs Tesseract.js on the phone. The library is loaded only when a label is scanned,
 * and its files come from the app's own site (see ocr-assets.ts), so there is no
 * third-party service. The service worker caches them after first use.
 */

export interface OcrProgress {
  /** "loading": getting the reader ready (a download the first time); "reading": OCR. */
  stage: 'loading' | 'reading';
  /** 0–1 within the stage. */
  progress: number;
}

export interface ScanResult {
  text: string;
  label: ParsedLabel;
}

/**
 * About how much is downloaded the first time: worker, engine and English data, as
 * GitHub Pages sends them compressed (measured at 4.5 MB for Tesseract.js 7).
 */
export const OCR_DOWNLOAD_MB = 5;

/** Absolute URL of the folder holding the label reader's files. */
export function ocrAssetsUrl(): string {
  return new URL(`${import.meta.env.BASE_URL}${__OCR_ASSETS_PATH__}`, window.location.href).href;
}

let workerPromise: Promise<TesseractWorker> | null = null;
let listener: ((progress: OcrProgress) => void) | null = null;

function report(message: LoggerMessage) {
  const reading = message.status === 'recognizing text';
  listener?.({ stage: reading ? 'reading' : 'loading', progress: message.progress });
}

async function getWorker(): Promise<TesseractWorker> {
  workerPromise ??= (async () => {
    const { createWorker, OEM } = await import('tesseract.js');
    const base = ocrAssetsUrl();
    const worker = await createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: `${base}worker.min.js`,
      // A folder: the worker picks the engine build this phone's CPU supports.
      corePath: base,
      langPath: base.replace(/\/$/, ''),
      gzip: true,
      // The service worker caches the files; no second copy in IndexedDB.
      cacheMethod: 'none',
      workerBlobURL: false,
      logger: report,
    });
    // Keeps wide gaps between table columns as several spaces.
    await worker.setParameters({ preserve_interword_spaces: '1' });
    return worker;
  })();
  try {
    return await workerPromise;
  } catch (error) {
    workerPromise = null;
    throw error;
  }
}

/** Downloads and starts the label reader without reading anything (Settings). */
export async function prepareOcr(onProgress?: (progress: OcrProgress) => void): Promise<void> {
  listener = onProgress ?? null;
  try {
    await getWorker();
  } finally {
    listener = null;
  }
}

/** Stops the reader and frees its memory (about 100 MB while running). */
export async function releaseOcr(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    await (await pending).terminate();
  } catch {
    // It failed to start or is already gone.
  }
}

/** How useful a parse is: values found, minus half a point for each to check. */
function score(label: ParsedLabel): number {
  return Object.values(label.status).reduce(
    (total, status) => total + (status === 'ok' ? 1 : status === 'check' ? 0.5 : 0),
    0,
  );
}

/**
 * Reads a prepared label image. Tables usually read best as one block of text; when
 * that misses energy or protein, the page layout is detected automatically instead,
 * and the better of the two readings is kept.
 */
export async function scanLabel(
  image: Blob,
  onProgress?: (progress: OcrProgress) => void,
): Promise<ScanResult> {
  listener = onProgress ?? null;
  try {
    const worker = await getWorker();
    const { PSM } = await import('tesseract.js');

    const read = async (mode: (typeof PSM)[keyof typeof PSM]) => {
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data } = await worker.recognize(image);
      return { text: data.text, label: parseLabel(data.text) };
    };

    const block = await read(PSM.SINGLE_BLOCK);
    if (block.label.status.kcal !== 'missing' && block.label.status.proteinG !== 'missing') {
      return block;
    }
    const auto = await read(PSM.AUTO);
    return score(auto.label) > score(block.label) ? auto : block;
  } finally {
    listener = null;
  }
}

/* ------------------------------------------------------------- Status */

export type OcrStatus = 'ready' | 'not-downloaded' | 'unknown';

/** Whether the label reader's files are in the service-worker cache (works offline). */
export async function getOcrStatus(): Promise<OcrStatus> {
  if (!('caches' in window) || !navigator.serviceWorker?.controller) return 'unknown';
  try {
    if (!(await caches.has(__OCR_CACHE_NAME__))) return 'not-downloaded';
    const cache = await caches.open(__OCR_CACHE_NAME__);
    const urls = (await cache.keys()).map((request) => request.url);
    const base = ocrAssetsUrl();
    const has = (pattern: RegExp) => urls.some((url) => url.startsWith(base) && pattern.test(url));
    return has(/worker\.min\.js$/) && has(/tesseract-core-.*\.wasm\.js$/) && has(/eng\.traineddata\.gz$/)
      ? 'ready'
      : 'not-downloaded';
  } catch {
    return 'unknown';
  }
}
