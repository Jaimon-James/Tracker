# Roadmap

The ten milestones from [`PROJECT_PROMPT.md`](../PROJECT_PROMPT.md), adapted for an installable web app (PWA) instead of a Flutter APK. That change was decided on 2026-12-17; see [ADR 0001](adr/0001-pwa-instead-of-flutter.md).

Each milestone is built on its own `feature/…` branch. Before it is merged into `main`, type-check, lint, unit tests and the production build must pass. After the merge it is deployed, gets a `CHANGELOG.md` entry and a version tag, and its items are ticked here.

- [x] **1. Setup** (`v0.1.0`)
  - [x] Vite + React + TypeScript project and folder structure
  - [x] IndexedDB database (Dexie): full data model, versioned schema, versioned seed data
  - [x] App shell: bottom navigation (Today · Products · Workout · Insights · Settings), light/dark/system theme, crash screen
  - [x] Installable PWA: manifest, icons, offline cache, "new version" prompt, persistent-storage request
  - [x] CI on every push (type-check, lint, unit tests, build); `main` deploys to GitHub Pages
  - [x] Git repository, README, CHANGELOG, ROADMAP, schema docs, ADR 0001
- [x] **2. Onboarding, profile and body-weight log** (`v0.2.0`)
  - [x] First-launch setup: age, sex, height and weight (required); body fat %, activity level and target weight (optional)
  - [x] Profile editing in Settings; kg/lb units
  - [x] Body-weight log; the latest entry updates the profile
- [x] **3. Products** (`v0.3.0`)
  - [x] Add, edit, duplicate and delete (with confirmation); search and A–Z sorting; food, drink and supplement categories
  - [x] Warning when a product with the same name and brand already exists
  - [x] Label scan: camera or gallery, optional crop, on-device OCR (Tesseract.js)
  - [x] Label parser in its own module with unit tests: Indian and international layouts, kJ→kcal, per 100 g/ml and per serving, two-column tables
  - [x] Editable review form that highlights values that couldn't be read
- [x] **4. Food logging and the Today screen** (`v0.4.0`)
  - [x] Log in grams/ml or servings to Breakfast, Lunch, Snack, Dinner, Pre-workout or Post-workout
  - [x] Calories and protein against the goal, with what is left; entries grouped by meal
  - [x] Swipe to edit or delete; recent and frequent products; logging for past dates
- [x] **5. Goal plans** (`v0.5.0`)
  - [x] BMR (Mifflin-St Jeor; Katch-McArdle when body fat % is known) and TDEE
  - [x] Six plans from aggressive cut to bulk, each with an explanation screen
  - [x] Protein target of 1.6–2.2 g/kg; warnings for goals below BMR and for losing more than ~1% of body weight a week; "not medical advice" note
  - [x] Recalculate when the profile or weight changes, and ask before applying
- [x] **6. Exercise library** (`v0.6.0`)
  - [x] Built-in library: 10–15 exercises per major body part, across beginner, intermediate and advanced
  - [x] Exercise detail screen: purpose, muscles worked, form cues, common mistakes
  - [x] Custom exercises: add, edit, delete
- [x] **7. Workout logging** (`v0.7.0`)
  - [x] Multi-select body parts; split templates (Push/Pull/Legs, Bro split, Upper/Lower, custom)
  - [x] Exercise picker filtered by body part, equipment and difficulty
  - [x] Sets with weight, reps, set type, optional RPE and note; copy previous set; last session's numbers
  - [x] Warm-up section: cardio, mobility and warm-up sets
  - [x] Optional exercise timer (off by default), rest timer, total workout duration
- [x] **8. Insights** (`v0.8.0`)
  - [x] Daily, weekly and monthly nutrition: averages, days on target, highest and lowest days, adherence calendar
  - [x] Body-weight trend against average calorie intake
  - [x] Exercise progress (best set, estimated 1RM, volume) and personal records
  - [x] Monthly workout summary: sessions, body-part frequency, total volume
- [x] **9. Backup** (`v0.9.0`)
  - [x] Export and import a full JSON backup; CSV export per table
- [x] **10. Release** (`v1.0.0`)
  - [x] Final install guide for Android and iPhone with screenshots ([INSTALL.md](INSTALL.md)); tag `v1.0.0`
