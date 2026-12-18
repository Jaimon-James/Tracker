# Tracker

A personal app for tracking **daily food intake** (calories and protein) and **gym workouts**.

- **No app store:** it installs on your phone from the browser.
- **Offline:** it keeps working without an internet connection.
- **Free and private:** no account, no fees, and all your data stays on your phone.

**Open the app:** https://jaimon-james.github.io/Tracker/

> **Status:** milestones 1–9 of 10 are done. The app installs and works offline, sets up your profile on first launch, keeps a body-weight log, has a product database you can fill by scanning nutrition labels, logs what you eat on the Today screen, sets daily calorie and protein goals from a cut, maintenance or bulk plan, has an exercise library with form guidance, logs workouts set by set, shows nutrition and workout insights, and backs up and restores your data. Milestone 10 is the 1.0 release. See [docs/ROADMAP.md](docs/ROADMAP.md) for progress and [CHANGELOG.md](CHANGELOG.md) for what each release changed.

## What it does

- **Profile and body weight** *(ready)*:
  - A short setup on first launch: age, sex, height and weight, plus optional body fat, activity level and target weight. Everything can be changed later in **Settings → Profile**.
  - A daily body-weight log on the Today screen, with the change since the last entry and the distance to your target.
  - Weights in kilograms or pounds.
- **Products** *(ready)*:
  - Scan a product's nutrition label with the camera; the text is read on the phone, and you check the values before saving.
  - Or type the values in. Foods, drinks and supplements, per 100 g, per 100 ml or per serving.
  - A product is saved once and reused, with search, filters and sorting.
- **Food diary** *(ready)*:
  - Log food from your products in grams, ml or servings, by meal, in a few taps; recent and frequent products come first.
  - The Today screen shows the day's calories and protein by meal; swipe an entry to edit or delete it. Past days can be viewed and logged too.
- **Goals** *(ready)*:
  - Daily calorie and protein goals from six plans, from an aggressive cut to a bulk, worked out from your BMR and activity, with an explanation of each plan.
  - Today shows what is left of each goal. When your weight changes, the app offers to update the goals.
  - Safety warnings for goals below your BMR or weight loss faster than 1% a week. General guidance, not medical advice.
- **Exercise library** *(ready)*:
  - 136 exercises for every body part, from beginner to advanced, each with its purpose, the muscles it works, form cues and common mistakes.
  - Search and filter by body part, equipment and level; add your own exercises.
- **Workouts** *(ready)*:
  - Choose the day's body parts (for example Chest + Triceps) or a split template, and pick exercises from the library.
  - Log weight, reps and set type for every set, with last time's numbers to beat, plus a warm-up section.
  - Optional exercise and rest timers that keep time with the screen locked.
- **Insights** *(ready)*:
  - Calories and protein by day, week or month: averages, days on target, highest and lowest days, a calendar coloured by goal adherence, and day-by-day charts against the goal.
  - The day's macro split, and weekly body weight shown alongside average calories.
  - Workouts by month (count, volume, time, body parts trained), and each exercise's progress and personal records, including estimated 1RM.
- **Backup** *(ready)*:
  - Save everything in one backup file, and restore it on this phone or a new one (the first screen of a new install offers to restore).
  - Export any table, or all of them in a .zip, as CSV for Excel, Google Sheets or Power BI.

## Install on your phone

### Android (Chrome)

1. Open https://jaimon-james.github.io/Tracker/ in **Chrome**.
2. Tap **⋮** (top right), then **Install app** (on some phones, **Add to Home screen**).
3. Open **Tracker** from your home screen. From now on it works offline.

### iPhone (Safari)

1. Open the link in **Safari**.
2. Tap **Share**, then **Add to Home Screen**.

### Updates

When a new version is published, the app shows *"A new version of Tracker is ready"*; tap **Update**. You can also check from **Settings → About → Check for updates**.

### Where your data lives

Everything is stored on your phone, in the app's browser storage (IndexedDB). Nothing is uploaded.

- Uninstalling the app, or clearing Chrome's site data for this page, deletes your data. **Back up now and then:** a backup is the only way to get your data back if the phone is lost or its data is cleared.
- Label photos are read on the phone and are never saved or uploaded. The label reader (about 5 MB) downloads from this app's own site the first time you scan; after that it works offline. **Settings → Label reader** shows its status.
- **Settings → Data and storage** shows whether the phone has protected the data from automatic cleanup (installed apps usually get this protection automatically) and when you last backed up.

### Back up and restore

**Settings → Backup and restore**:

- **Download backup** saves a file such as `tracker-backup-2026-12-18.json` to the phone's Downloads (Files on iPhone). Copy it somewhere off the phone, such as your computer or cloud drive. Where the phone can share the file, **Share…** sends it straight to another app.
- **Choose a backup file** shows when the backup was made and what it holds, then replaces everything in the app with it once you confirm. On a new phone, install the app and tap **Restore from a backup** on the first screen instead of setting up.
- **Export for spreadsheets** saves CSV files, one per table or all together in a .zip. They are for looking at your data in Excel, Google Sheets or Power BI; to move data between phones, use a backup.

## Development

Requirements: [Node.js](https://nodejs.org) 24 (see `.nvmrc`) and npm.

```bash
npm ci            # install the exact dependency versions from package-lock.json
npm run dev       # dev server: http://localhost:5173/Tracker/
npm run check     # type-check + lint + unit tests (run before every commit)
npm run build     # production build in dist/
npm run preview   # serve the production build: http://localhost:4173/Tracker/
npm run icons     # regenerate the app icons from public/logo.svg
```

**Trying a change on your phone before it's deployed:**

1. Run `npm run dev -- --host` and connect the phone to the same Wi-Fi as the PC.
2. Open the "Network" address that Vite prints, with `/Tracker/` at the end.

Installing and offline mode need HTTPS, so they only work from the GitHub Pages address.

### Project structure

```text
src/
  app/          App shell: router, bottom navigation, theme, update prompt
  components/   Shared UI components, including the SVG charts
  db/           Database: schema and migrations (Dexie), types, seed data, and one
                module per area (settings, profile, body weights)
  features/     One folder per area: onboarding, profile, weight, today, food, goals,
                products, scan (label reader and parser), exercises, workout, insights,
                settings
  data/         Built-in data: the exercise library (JSON, one file per body part)
  lib/          Plain helper functions (dates, units, portions, goal plans, insights,
                validation, storage, CSV and zip files, downloads)
  styles/       Global CSS and design tokens
  test/         Test setup and helpers
docs/
  ROADMAP.md    Milestones and progress
  schema.md     Database tables, fields and the migration policy
  adr/          Architecture decision records
public/         Icons and other static files; public/tesseract/ is generated (see ocr-assets.ts)
scripts/        vitest.mjs: starts the unit tests (works around a Vitest bug on Windows)
ocr-assets.ts   Copies the label reader's files from node_modules when the app is built
```

### Tech stack

| Area | Tools |
|---|---|
| App | React 19, TypeScript 6, Vite 8 |
| Storage | IndexedDB via Dexie 4 |
| Offline and install | vite-plugin-pwa (Workbox) |
| Quality checks | Vitest for unit tests, ESLint |
| Label scanning | Tesseract.js 7 (Apache-2.0) with its English model, running on the phone |
| Charts | Small SVG charts written for the app (no chart library) |

The original spec asked for Flutter. [ADR 0001](docs/adr/0001-pwa-instead-of-flutter.md) explains why this is a web app instead.

### Deployment

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the type-check, lint, unit tests and build on every push. A push to `main` also deploys `dist/` to GitHub Pages.

One-time repository setup: **Settings → Pages → Build and deployment → Source: GitHub Actions**. If a deploy ran before this was set, open the failed run under **Actions** and choose **Re-run failed jobs**.

### Workflow and change tracking

- **Branches:** one per feature or milestone (`feature/<name>`), merged into `main` with a merge commit once all checks pass.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org), e.g. `feat(products): parse kcal and protein from OCR text`.
- **Records:**
  - [CHANGELOG.md](CHANGELOG.md) follows [Keep a Changelog](https://keepachangelog.com).
  - Each milestone is tagged (`v0.1.0`, `v0.2.0`, …) and ticked off in [docs/ROADMAP.md](docs/ROADMAP.md).
  - The version and commit of the running build are shown in **Settings → About**.
- **History:** never force-push to, or rewrite the history of, `main`.
