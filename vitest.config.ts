import { defineConfig } from 'vitest/config';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify('0.0.0-test'),
    __COMMIT_HASH__: JSON.stringify('test'),
    __BUILD_DATE__: JSON.stringify('1970-01-01T00:00:00.000Z'),
    __OCR_ASSETS_PATH__: JSON.stringify('tesseract/test/'),
    __OCR_CACHE_NAME__: JSON.stringify('tracker-ocr'),
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    // Provides an in-memory IndexedDB so the Dexie database can be tested in Node.
    setupFiles: ['src/test/setup.ts'],
    // Vitest 5 caches transformed modules on disk by default. On Windows that cache
    // sometimes gave a newly added test file a second copy of Vitest, so every test
    // in it failed with "Cannot read properties of undefined (reading 'config')"
    // until the cache was cleared. The suite is small, so it runs without it.
    fsModuleCache: false,
  },
});
