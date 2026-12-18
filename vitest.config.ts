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
    // No on-disk module cache: the suite is small, and it is one less thing that can
    // differ between runs. (The failures once blamed on it came from the drive
    // letter's case on Windows: see scripts/vitest.mjs.)
    fsModuleCache: false,
  },
});
