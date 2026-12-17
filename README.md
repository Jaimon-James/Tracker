# Tracker

A personal app for tracking **daily food intake** (calories and protein) and **gym workouts**.

- **No app store:** it installs on your phone from the browser.
- **Offline:** it keeps working without an internet connection.
- **Free and private:** no account, no fees, and all your data stays on your phone.

**Open the app:** https://jaimon-james.github.io/Tracker/

> **Status:** milestones 1 and 2 of 10 are done. The app installs and works offline, sets up your profile on first launch, and keeps a body-weight log. The other screens show what each upcoming milestone adds. See [docs/ROADMAP.md](docs/ROADMAP.md) for progress and [CHANGELOG.md](CHANGELOG.md) for what each release changed.

## What it does

- **Profile and body weight** *(ready)*:
  - A short setup on first launch: age, sex, height and weight, plus optional body fat, activity level and target weight. Everything can be changed later in **Settings → Profile**.
  - A daily body-weight log on the Today screen, with the change since the last entry and the distance to your target.
  - Weights in kilograms or pounds.
- **Nutrition** *(milestones 3–5)*:
  - Scan a product's nutrition label with the camera; the text is read on the phone.
  - Keep a product database so a label is never scanned twice.
  - Log meals in grams, ml or servings.
  - See calories and protein against a goal from a cut, maintenance or bulk plan.
- **Workouts** *(milestones 6–7)*:
  - Choose the day's body parts (for example Chest + Triceps).
  - Pick exercises from a library that runs from beginner to advanced, with form guidance.
  - Log weight, reps and set type for every set, plus warm-ups and optional timers.
- **Insights** *(milestone 8)*:
  - Daily, weekly and monthly trends.
  - Body-weight trend against calorie intake.
  - Exercise progress and personal records.
- **Backup** *(milestone 9)*: export and import as JSON, or CSV for Excel and Power BI.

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

- Uninstalling the app, or clearing Chrome's site data for this page, deletes your data. Milestone 9 adds backups.
- **Settings → Data and storage** shows whether the phone has protected the data from automatic cleanup. Installed apps usually get this protection automatically.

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
  components/   Shared UI components
  db/           Database: schema and migrations (Dexie), types, seed data, and one
                module per area (settings, profile, body weights)
  features/     One folder per area: onboarding, profile, weight, today, products,
                workout, insights, settings
  lib/          Plain helper functions (dates, units, validation, storage)
  styles/       Global CSS and design tokens
  test/         Test setup and helpers
docs/
  ROADMAP.md    Milestones and progress
  schema.md     Database tables, fields and the migration policy
  adr/          Architecture decision records
public/         Icons and other static files
```

### Tech stack

| Area | Tools |
|---|---|
| App | React 19, TypeScript 6, Vite 8 |
| Storage | IndexedDB via Dexie 4 |
| Offline and install | vite-plugin-pwa (Workbox) |
| Quality checks | Vitest for unit tests, ESLint |
| Label scanning (milestone 3) | Tesseract.js, which runs on the phone |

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
