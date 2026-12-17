import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import type { Plugin } from 'vite';

/*
 * The label reader (Tesseract.js) runs on the phone. Its worker, WebAssembly core and
 * English language data are served from the app's own site rather than a CDN, so
 * scanning needs no third-party service and works offline once downloaded.
 *
 * The files are copied from node_modules into public/tesseract/<version>/ (ignored by
 * git) whenever the dev server starts or the app is built. The folder name changes
 * with the package versions, so an updated engine gets new URLs and a phone never
 * keeps an old one from its cache.
 */

/** Cache where the service worker keeps the label-reader files after first use. */
export const OCR_CACHE_NAME = 'tracker-ocr';

const root = new URL('./', import.meta.url);

function packageVersion(name: string): string {
  const file = new URL(`node_modules/${name}/package.json`, root);
  return (JSON.parse(readFileSync(file, 'utf8')) as { version: string }).version;
}

/** e.g. "7.0.0-eng-1.0.0": the Tesseract.js and language-data versions. */
export function ocrAssetsVersion(): string {
  return `${packageVersion('tesseract.js')}-eng-${packageVersion('@tesseract.js-data/eng')}`;
}

/** Files to serve, relative to node_modules, and their names in the served folder. */
const FILES: readonly { from: string; to: string }[] = [
  { from: 'tesseract.js/dist/worker.min.js', to: 'worker.min.js' },
  // The worker picks one of these by what the phone's CPU supports; LSTM-only builds,
  // as the app uses the LSTM engine.
  ...['relaxedsimd-lstm', 'simd-lstm', 'lstm'].map((variant) => ({
    from: `tesseract.js-core/tesseract-core-${variant}.wasm.js`,
    to: `tesseract-core-${variant}.wasm.js`,
  })),
  // "best_int": the smaller, integer LSTM model that Tesseract.js uses by default.
  { from: '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', to: 'eng.traineddata.gz' },
  { from: 'tesseract.js/LICENSE.md', to: 'LICENSE-tesseract.js.md' },
  { from: 'tesseract.js-core/LICENSE', to: 'LICENSE-tesseract.js-core.txt' },
];

/** Copies the files into public/tesseract/<version>/ and removes older versions. */
export function copyOcrAssets(): string {
  const version = ocrAssetsVersion();
  const baseDir = new URL('public/tesseract/', root);
  const targetDir = new URL(`${version}/`, baseDir);
  mkdirSync(targetDir, { recursive: true });

  for (const { from, to } of FILES) {
    const source = new URL(`node_modules/${from}`, root);
    if (!existsSync(source)) throw new Error(`OCR asset missing: node_modules/${from}. Run npm ci.`);
    const target = new URL(to, targetDir);
    if (!existsSync(target)) copyFileSync(source, target);
  }
  for (const entry of readdirSync(baseDir)) {
    if (entry !== version) rmSync(new URL(entry, baseDir), { recursive: true, force: true });
  }
  return version;
}

/** Vite plugin that runs copyOcrAssets() when the dev server or a build starts. */
export function ocrAssetsPlugin(): Plugin {
  return {
    name: 'tracker:ocr-assets',
    buildStart() {
      copyOcrAssets();
    },
  };
}
