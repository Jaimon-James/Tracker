# ADR 0001: Build an installable web app (PWA) instead of a Flutter APK

- **Status:** Accepted
- **Date:** 2026-12-17
- **Decided by:** the project owner, choosing between the options below

## Context

[`PROJECT_PROMPT.md`](../../PROJECT_PROMPT.md) specified Flutter, SQLite (`sqflite`), Google ML Kit text recognition and an APK installed by sideloading. The prompt allowed another stack if there was a reason, as long as it was explained and agreed first.

When the project started, neither Flutter nor the Android SDK was installed on the development PC. The hard constraints were:

- everything free, with no API keys or paid services;
- label scanning done on the device;
- works offline;
- simple to install on a phone.

Three options were offered:

1. Flutter APK, with the SDKs installed by Claude Code (about 4–6 GB).
2. Flutter APK, with the SDKs installed by the owner first.
3. An installable web app (PWA) hosted free on GitHub Pages.

The owner chose option 3.

## Decision

Build a Progressive Web App. Each piece of the original stack maps to:

| Concern | Original spec (Flutter) | Chosen (PWA) |
|---|---|---|
| Framework | Flutter (Dart) | React 19 + TypeScript + Vite |
| Install | Sideloaded APK | "Install app" in Chrome (Android) or "Add to Home Screen" in Safari (iPhone) |
| Hosting and updates | Rebuild and reinstall the APK | GitHub Pages, deployed by GitHub Actions on every push to `main`; the installed app offers the update |
| Database | SQLite via `sqflite` | IndexedDB via Dexie, with versioned migrations |
| Label OCR | Google ML Kit (on-device) | Tesseract.js (WebAssembly, on-device). Its files are served from the app's own site and cached for offline use |
| Camera and gallery | `image_picker`, `image_cropper` | File input with camera capture; crop and rotate on a canvas |
| Charts | `fl_chart` | Hand-written SVG charts (no chart library) |
| State | Riverpod | React hooks + Dexie live queries |
| `flutter analyze` | | `tsc` type-check + ESLint |

## Consequences

**Benefits**

- No SDK setup on the PC. A merge into `main` deploys automatically, and the installed app offers the update.
- Works on Android and iPhone from one codebase.
- All data and processing, including OCR, stay on the phone. There are no accounts, API keys or paid services.

**Trade-offs and how they are handled**

- **OCR accuracy:** Tesseract.js is less accurate than ML Kit on curved or glossy labels. Every scan goes through an editable review form, and cropping to the nutrition table improves results.
- **Storage:** browser storage can be wiped by "Clear site data". The app asks for persistent storage, which installed apps usually get automatically. Milestone 9 adds JSON and CSV backups.
- **First scan needs the internet:** the first label scan downloads the OCR engine once (a few MB). After that, scanning works offline.
- **No APK in milestone 10:** it becomes a web release, with a `v1.0.0` tag and a final install guide.
