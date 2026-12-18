# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-18

Milestone 10: release. Everything from milestones 1–9 (profile and body weight, products and label scanning, the food diary, goal plans, the exercise library, workout logging, insights and backups) is now version 1.0.

The database (schema version 1) and the backup file (format 1) are stable: later versions will keep opening this data and restoring these backups.

### Added

- **Install guide** for Android and iPhone in [docs/INSTALL.md](docs/INSTALL.md): installing, the first launch, updates, keeping your data, moving to a new phone, uninstalling and troubleshooting.
- **Screenshots** of the app in the README and the install guide. Chrome on Android also shows them when you install the app.

### Changed

- The README describes the finished app and links to the install guide, and lists the open-source projects the app ships with.

## [0.9.0] - 2026-12-18

Milestone 9: backup.

### Added

- **Back up** (new screen: Settings → Backup and restore): saves everything in the app as one file, `tracker-backup-<date>.json`. Download it, or share it to another app where the phone can share the file. The screen says when the last backup was made, and so does Settings → Data and storage.
- **Restore:** choose a backup file to see when it was made, which version made it and what it holds (foods logged, products, workouts, sets, weigh-ins and goal plans), then confirm to replace the data in the app.
  - The whole file is checked before anything changes. A file that isn't a Tracker backup, comes from a newer version, or is damaged is refused with a message that says what is wrong and where.
  - The restore happens in one step: if it fails, the data stays as it was.
- **Restore on a new phone:** the welcome screen of a new install offers "Restore from a backup" instead of setting up.
- **Export for spreadsheets:** any table as CSV, or all tables together in a .zip, for Excel, Google Sheets or Power BI.
  - Dates and times are written so spreadsheets read them as dates, and accented letters show correctly in Excel.
  - Text that a spreadsheet would run as a formula stays text.

### Fixed

- Unit tests on Windows no longer fail at random with "Cannot read properties of undefined (reading 'config')". This happened when the terminal's folder had a lower-case drive letter (`d:\…`), which made Vitest load itself twice. `npm test` now starts Vitest through `scripts/vitest.mjs`.

## [0.8.0] - 2026-12-18

Milestone 8: insights.

### Added

- **Insights tab** with Nutrition and Workouts. The period shown is kept in the link, so Back and reloads keep it.
- **Nutrition by day, week or month**, with arrows, a date picker and a month picker:
  - **Day:** calories and protein against the day's goal, how far off each is, whether the day was on target, and the macro split (the share of energy from protein, carbs and fat).
  - **Week and month:** average calories and protein a day, days on target, days logged, and the highest and lowest days.
  - **Goal adherence calendar:** each day coloured by how close it came to the goal. On target means calories within 10% of the goal and at least 90% of the protein goal; close means within 20% and 75%. Tap a day for its totals and a link to its food diary.
  - **Day-by-day charts** of calories and protein, with the goal as a dashed line.
- **Body weight and calories:** weekly average weight and calories for the last 12 weeks, in two charts on the same weeks, with the weight change and average intake over that time.
- **Workouts by month:** finished workouts, total volume, time trained and working sets; how often each body part was trained; and workouts or volume for the last 12 months.
- **Exercise progress:** every exercise you have trained, with its best result. Each one opens:
  - **Personal records:** heaviest set, best estimated 1RM (Epley: weight × (1 + reps ÷ 30)), most volume in a session and most reps in a set, or the records that fit reps, time or distance exercises.
  - **Charts** of estimated 1RM and heaviest set, volume, reps, time or distance over your sessions.
  - **Every session**, linking to the workout.
  - The exercise screen links to its progress once you have logged it.
- **Charts** are drawn on the phone as SVG, in colours checked for colour-blind readers in both themes. Hover, tap or use the arrow keys to read values; every chart also has a "Show as a table" view.

## [0.7.0] - 2026-12-18

Milestone 7: workout logging.

### Added

- **Start a workout:** pick one or more body parts (for example Chest + Triceps), or a split template.
  - Built-in templates: Push/Pull/Legs, Bro split, Upper/Lower, classic pairs (Chest + Triceps, Back + Biceps + Shoulders, Legs + Abs) and Full body.
  - Save your own combinations as templates, and delete them.
  - Past workouts can be logged by choosing their day.
- **Exercise picker** filtered to the workout's body parts, with equipment and level filters and search.
- **Sets:**
  - Each set has a type (warm-up, working, drop set, failure), with weight and reps (or reps, time, or distance and time, depending on the exercise), and an optional RPE and note.
  - "Copy previous set" fills in the last set; tap a set to edit or delete it.
  - Working sets are numbered 1, 2, 3…; the other types show a letter.
- **Last time:** each exercise shows the sets from your previous session of it, to beat.
- **Volume** (weight × reps) per exercise and per workout, leaving out warm-up sets.
- **Warm-up section:** cardio (activity, time, optional distance and kcal) and mobility drills from the library (time or reps). Warm-up sets for lifts are marked in each exercise.
- **Optional timers** (Settings → Workout):
  - The exercise timer (off by default): Start and Finish each exercise, with a running workout clock.
  - The rest timer: a configurable length, +30 s, Skip, and a beep or vibration when it ends.
  - Timers are worked out from stored timestamps, so they keep time while the screen is locked or the app is in the background.
- **Finish a workout:** a summary (exercises, sets, volume, warm-up), the measured or typed duration, and notes.
- **Workout tab:** workouts in progress, history with each workout's totals, and the exercise library.

### Fixed

- Lists that update live (such as the Workout tab) could briefly keep showing old data after a change. The database's optimistic query cache is now off, so they always re-read the data.

## [0.6.0] - 2026-12-18

Milestone 6: the exercise library.

### Added

- **Built-in exercise library:** 136 exercises, installed on first run and on update.
  - By body part: chest 14, back 15, shoulders 14, biceps 13, triceps 13, forearms 7, legs 26 (quads, hamstrings, glutes and calves), abs and core 13, cardio 10, full body 11 (including warm-up mobility drills).
  - Every major body part has beginner, intermediate and advanced exercises.
  - Each exercise lists its purpose, the main and other muscles worked, equipment, level, type, how sets are logged, form cues and common mistakes.
- **Library screen** (Workout → Browse exercises): search by name or muscle, and filter by body part, equipment and level.
- **Exercise screen:** what it's for, the muscles worked, how to do it step by step, and common mistakes.
- **Custom exercises:** add, edit and delete your own. A name already in the library is pointed out; built-in exercises stay read-only.
- The library works offline.

## [0.5.0] - 2026-12-18

Milestone 5: goal plans.

### Added

- **Daily energy use:** BMR by Mifflin-St Jeor, or Katch-McArdle when your body fat % is known, and TDEE from your activity level (sedentary is assumed, and pointed out, if it isn't set).
- **Six goal plans:** aggressive cut (about 25% below TDEE), moderate cut (−500 kcal), mild cut (−250 kcal), maintenance, lean bulk (+250 kcal) and bulk (+500 kcal).
  - The plan list shows each plan's calorie goal and expected weekly change for you.
  - Each plan has an explanation screen: what it is, who it suits and what to expect.
- **Protein target:** 1.6–2.2 g per kg of body weight on a slider; 2.0 g/kg by default on a cut, 1.8 g/kg on maintenance and bulks.
- **Safety:** a goal below your BMR shows a clear warning and needs "I understand" before it can be used; losing more than 1% of body weight a week is warned about; "general guidance, not medical advice" is shown.
- **Goal updates:** when your weight or profile changes the goals, Today and Settings ask "Update your goals?". Nothing changes until you accept; "Keep current goals" stops asking for that proposal.
- **Goal history:** a plan starts on the day it is chosen, so past days keep the goals they had.
- **Today:** calories and protein against the goal as rings with what is left; a "Set a daily goal" card until a plan is chosen.
- **Settings → Goal:** the current plan, its goals and its start date.

### Fixed

- Switching days on Today no longer flashes the previous day's entries and goal for a moment.

## [0.4.0] - 2026-12-17

Milestone 4: food logging and the Today screen.

### Added

- **Log food:** search your products, or pick a recent or frequent one, then enter how much.
  - Amounts in grams, millilitres or servings, whichever the product's values allow. Switching unit keeps the same portion.
  - Suggests the portion logged last time (else one serving, else 100 g/ml), with quick amounts and a live preview of energy, protein, carbs and fat.
  - Meals: Breakfast, Lunch, Snack, Dinner, Pre-workout and Post-workout, preset by the time of day or by the meal you tapped.
  - Logging for past days; a product's screen has **Log this food**.
- **Today screen:** the day's food grouped by meal, with meal subtotals and a quick add per meal.
  - Totals of calories and protein (plus carbs, fat, fibre and sugars). Once a goal plan exists (milestone 5) they show as rings with what is left.
  - Swipe an entry left to edit or delete it, or tap it to edit. Deleting asks "Are you sure?".
  - Move between days, or pick a date.
- Logged food keeps its own copy of the values, so editing or deleting a product never changes your history.

### Fixed

- The label reader's download is about 5 MB (GitHub Pages compresses it), not 7 MB as the app said.
- The one-off "ready to work offline" notice closes by itself after 8 seconds instead of covering a form's Save button.

## [0.3.0] - 2026-12-17

Milestone 3: products and nutrition-label scanning.

### Added

- **Products:** a database of foods, drinks and supplements, so a label is never scanned twice.
  - Search by name or brand, filter by category, and sort A–Z, Z–A or newest first. Back returns to the same view.
  - Add, edit, duplicate and delete. Deleting asks "Are you sure?".
  - A product with the same name and brand is pointed out while typing and can't be saved twice.
  - Values per 100 g, per 100 ml or per serving, with an optional serving size and description. Energy and protein are required; carbohydrates, sugars, fat, fibre and sodium are optional.
  - Checks for impossible values: ranges that depend on the basis, sugars above carbohydrates, and more than 100 g of protein, carbohydrates and fat per 100 g.
  - A detail screen with values per 100 g/ml and per serving.
- **Label scanning:** take a photo of the nutrition table or choose one, optionally crop it, and the text is read on the phone.
  - Tesseract.js runs on the phone; its files (about 7 MB) come from the app's own site and are cached after first use, so scanning works offline afterwards.
  - The label parser understands Indian, EU, US and Australian layouts, per 100 g / per serving / %RDA columns in either order, kJ and kcal, salt instead of sodium, decimal commas and common OCR slips. It has unit tests built from sample and real OCR text.
  - The values fill the product form. Values that weren't found, or look wrong, are highlighted for checking, and the text the scanner read can be viewed.
  - Photos are never saved or uploaded.
- **Settings → Label reader:** shows whether the label reader is downloaded for offline use, with a button to download it now.

### Changed

- The service worker now controls the app from the first visit, so files used in that visit are cached for offline use.

## [0.2.0] - 2026-12-17

Milestone 2: onboarding, profile and body-weight log.

### Added

- **First-launch setup:** a short guided setup before the app opens.
  - Required: age, sex, height (cm) and weight. Optional: name, body fat %, activity level and target weight.
  - Weight in kilograms or pounds.
  - Each step is checked before moving on, with clear messages such as "Age must be between 13 and 100 years."
  - Finishing saves the profile and logs the first weight together, so a failure never leaves a half-saved profile.
- **Body-weight log:**
  - A Today card with the current weight, the change since the previous entry, the distance to the target weight, and one tap to log today's weight.
  - A history screen with a summary and every entry with its day-to-day change.
  - Log, edit and delete entries, with an "Are you sure?" before deleting.
  - One entry per day: logging a day again replaces its entry (the screen warns first), and moving an entry onto a date that already has one is refused.
  - The profile's weight always follows the newest entry.
- **Settings:**
  - A profile summary, and **Settings → Profile** to edit every field. A changed weight is also logged for today.
  - Weight unit: kilograms or pounds. Weights are stored in kg, so switching never changes your data.
- **Shared UI:** form fields with inline errors, radio cards, a confirmation dialog, and in-app links that make Back return to the previous screen.

### Changed

- The "ready to work offline" notice now waits until setup is finished.
- Body-weight entries also record when they were last changed (`updatedAt`).

## [0.1.0] - 2026-12-17

Milestone 1: setup.

### Added

- **The app:** an installable web app (PWA) built with React 19, TypeScript and Vite.
  - Installs from Chrome or Safari and works offline.
  - Asks before switching to a new version.
  - Asks the browser to protect its storage from automatic cleanup.
- **App shell:**
  - Bottom navigation: Today, Products, Workout, Insights, Settings.
  - Placeholder screens that describe the milestone that fills them in.
  - A recovery screen if a screen crashes.
- **Settings:** theme (system, light, dark), storage status, version and build, and "Check for updates".
- **Database:** IndexedDB through Dexie, covering the full data model for all ten milestones, with a versioned schema and versioned built-in data.
- **Tests:** Vitest unit tests for the database, router, dates and storage helpers.
- **CI:** a GitHub Actions workflow that type-checks, lints, tests and builds on every push, and deploys `main` to GitHub Pages.
- **Documentation:** README, roadmap, database schema, and ADR 0001 (a PWA instead of a Flutter APK).

[Unreleased]: https://github.com/Jaimon-James/Tracker/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Jaimon-James/Tracker/compare/v0.9.0...v1.0.0
[0.9.0]: https://github.com/Jaimon-James/Tracker/compare/v0.8.0...v0.9.0
[0.8.0]: https://github.com/Jaimon-James/Tracker/compare/v0.7.0...v0.8.0
[0.7.0]: https://github.com/Jaimon-James/Tracker/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/Jaimon-James/Tracker/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/Jaimon-James/Tracker/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Jaimon-James/Tracker/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/Jaimon-James/Tracker/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/Jaimon-James/Tracker/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Jaimon-James/Tracker/releases/tag/v0.1.0
