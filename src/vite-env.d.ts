/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/react" />

/** Injected at build time by vite.config.ts. */
declare const __APP_VERSION__: string;
declare const __COMMIT_HASH__: string;
declare const __BUILD_DATE__: string;
/** Folder of the label reader's files, relative to the base URL, e.g. "tesseract/7.0.0-eng-1.0.0/". */
declare const __OCR_ASSETS_PATH__: string;
/** Service-worker cache that holds the label reader's files. */
declare const __OCR_CACHE_NAME__: string;
