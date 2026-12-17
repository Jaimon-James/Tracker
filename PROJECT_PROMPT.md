# Tracker — Nutrition & Workout Tracking App (Build Prompt)

> Paste this whole file into Claude Code in VS Code, or keep it in the repo root and ask Claude Code to "build the project described in PROJECT_PROMPT.md".
> The working folder is **empty**. Start the project from zero.

---

## 1. Role and goal

You are building a **personal mobile app** for one user (me) to track:

1. **Daily food intake:** calories and protein, plus other macros where available.
2. **Gym workouts:** exercises, sets, reps, weight, and time spent.

The app runs **on my own phone**. It installs with a simple install, without an app store, and it works **offline**.

**Hard constraint: everything must be free to use.** No paid APIs, no subscriptions, no cloud services that need billing, and no API keys. All processing, including reading nutrition labels from photos, must happen **on the device**.

---

## 2. Tech stack (use this unless there is a blocking reason; if so, explain and propose an alternative before you change it)

| Concern | Choice | Why |
|---|---|---|
| Framework | **Flutter (Dart), latest stable** | One codebase, builds an installable APK locally for free |
| Target | **Android first** (APK sideload). Keep the code iOS-compatible, but iOS builds are out of scope for now | Simple install with no store |
| Local database | **SQLite** via `sqflite` (with a small repository/DAO layer) | Offline, structured, easy to export |
| OCR (label scanning) | **`google_mlkit_text_recognition`** (on-device, free, offline) | No API key or cost |
| Camera / gallery | `image_picker` (+ optional `image_cropper` to crop to the label) | |
| Charts | `fl_chart` | Daily and monthly insights |
| State management | `riverpod` (or `provider`, kept simple) | |
| Data export | CSV/JSON export of all tables to device storage | Backup and analysis in Excel or Power BI |

Before you write the app, confirm the setup steps I need to do on my Windows PC: install the Flutter SDK, Android Studio / Android SDK, `flutter doctor`, and enable USB debugging on my phone.

---

## 3. First launch: onboarding / profile

Before anything else, collect a basic profile. All fields can be edited later in **Settings → Profile**.

- **Required:** age, sex (for the BMR formula), height (cm), body weight (kg)
- **Optional:** body fat %, activity level (sedentary / light / moderate / active / very active), target weight
- Store a **body-weight log** (date + weight) so weight changes over time can be charted. The latest entry updates the profile.

---

## 4. Module A: Nutrition tracker (calories and protein)

### 4.1 Adding a product by scanning its nutrition label
1. The user taps **Add Product → Scan Label**, then takes a photo or picks one from the gallery. Cropping is optional.
2. Run **on-device OCR** and parse the text to pull out:
   - Energy (kcal; convert from kJ if only kJ is given, 1 kcal = 4.184 kJ)
   - Protein (g), Carbohydrates (g), Sugars (g), Fat (g), Fibre (g), Sodium (mg), where present
   - The **basis** of the values: per 100 g, per 100 ml, or per serving, plus the serving size if printed
3. Show the parsed values in an **editable review form** before saving. OCR will make mistakes, so the user must be able to correct any field. Highlight fields that could not be read.
4. The user enters the **product name** and an optional brand, and saves.
5. The parser must handle common Indian and international label layouts: "Energy (kcal)", "Protein", "per 100g", "per serve", values with commas or decimals, and two-column tables (per 100 g | per serving). Put the parser in its own testable module with **unit tests** built from sample OCR text.

### 4.2 Product database (saved once, reused forever)
- A scanned or entered product is saved to the **Products** table, so a label never needs to be scanned twice.
- A **Products** screen shows the list, with search and A–Z sorting.
- Actions: **Add** (scan, or manual entry with no photo), **Edit**, **Delete** (with a confirmation dialog), **Duplicate**.
- Keep a **"Supplements"** category as well (e.g. whey, creatine), so supplements are tracked like any other product.
- Do not allow duplicate products with the same name and brand. Warn the user if one already exists.

### 4.3 Logging daily food intake
- **Log Food** opens a product search with a dropdown or autocomplete. The user picks a product and enters a quantity in **grams/ml or servings**.
- Assign each entry to a meal: Breakfast / Lunch / Snack / Dinner / Pre-workout / Post-workout.
- Calculate calories, protein and other macros from the product's per-100 g or per-serving values.
- **Today screen:** totals for calories and protein against the daily goal (progress rings or bars), a list of entries grouped by meal, and swipe to edit or delete an entry.
- Quick-add the "recent" and "frequent" products.
- Allow logging for a **past date** (date picker).

### 4.4 Goal plans (calorie deficit, maintenance, surplus)
The app needs built-in knowledge of these plans:

- **BMR:** use **Mifflin-St Jeor** by default. If body fat % is provided, use **Katch-McArdle** instead.
- **TDEE** = BMR × activity multiplier (1.2 / 1.375 / 1.55 / 1.725 / 1.9).
- **Plans** the user can select:
  - Aggressive cut (−20 to −25% of TDEE)
  - Moderate cut (about −500 kcal)
  - Mild cut (about −250 kcal)
  - Maintenance
  - Lean bulk (about +250 kcal)
  - Bulk (about +500 kcal)
- **Protein target:** user-selectable, about 1.6–2.2 g per kg of body weight. Default to 2.0 g/kg on a cut and 1.8 g/kg on a bulk.
- **Safety guardrails:**
  - Never set a calorie goal below the computed BMR without a clear warning.
  - Warn when the projected weight loss exceeds about 1% of body weight per week.
  - Show a short "This is general guidance, not medical advice" note on the plan screen.
- Each plan has a short explanation screen: what it is, who it suits, and the expected rate of change.
- Recalculate goals when the body weight or profile changes. Ask before applying the new goals.
- Show the **daily remaining** values: goal minus consumed, for both calories and protein.

### 4.5 Insights
- **Daily:** totals vs goal, and a macro split.
- **Weekly and monthly:** average daily calories and protein, days on target, the highest and lowest days, a calendar heatmap of goal adherence, and charts of calories and protein over time.
- An overlay of the body-weight trend against average calorie intake.
- Monthly summary cards with a month picker.

---

## 5. Module B: Workout tracker

### 5.1 Exercise library (built in, from basic to advanced)
Ship a **seeded exercise library** as a JSON asset that is loaded into SQLite on first run. Each exercise has:

- `name`
- `primary_muscle`, `secondary_muscles`
- `body_part` (Chest, Back, Shoulders, Biceps, Triceps, Forearms, Legs: Quads/Hamstrings/Glutes/Calves, Abs/Core, Cardio, Full body)
- `equipment` (barbell, dumbbell, machine, cable, bodyweight, kettlebell, band)
- `difficulty` (beginner / intermediate / advanced)
- `type` (compound / isolation / cardio / mobility)
- `purpose`: one or two lines on what it is for (e.g. "Upper-chest emphasis, builds pressing strength")
- `form_cues`: 3–6 bullet cues for correct form
- `common_mistakes`: 2–4 bullets

Include **at least 10–15 exercises per major body part**, spread across the three difficulty levels. The user can **add custom exercises** and edit or delete their own.

An **exercise detail screen** shows the purpose, the muscles worked, the form cues and the common mistakes.

### 5.2 Choosing the day split
- When starting a workout, the user selects **one or more body parts** with multi-select chips. Examples: Chest + Triceps, Back + Biceps + Shoulders, Legs + Abs, or a single part.
- Saved **split templates** cover common combinations: Push/Pull/Legs, Bro split, Upper/Lower, and custom ones the user creates and names.
- The exercise **dropdown/search** is then filtered to the selected body parts. It can also be filtered by equipment and difficulty.

### 5.3 Logging an exercise
For each selected exercise:
- Add sets one by one. Each set has **weight (kg)**, **reps**, and an optional RPE and note.
- "Copy previous set" button to speed up entry.
- Show the **last session's numbers** for this exercise, so the user knows what to beat.
- Mark each set type: **Warm-up / Working / Drop set / Failure**.
- Calculate the session **volume** (sets × reps × weight). Exclude warm-up sets from working volume.

### 5.4 Optional per-exercise timer
- A **Settings toggle** turns "Exercise timer" on or off. It is **off by default**, because I may enter everything after the workout is finished.
- When it is on: selecting an exercise shows a **Start** button. Once started, the timer runs until the user taps **Finish exercise**, which saves that exercise's duration.
- An optional **rest timer** between sets, with a configurable default (e.g. 90 s), plus vibration or sound when it ends.
- The timer must keep running if the screen locks or the app goes to the background. Use timestamps, not a ticking counter.
- Show the total workout duration as well: from the first exercise start to the session end.

### 5.5 Warm-up tracking
- A **Warm-up section** at the start of each session can log:
  - **Cardio warm-up:** activity (treadmill, cycle, rower, skipping…), duration, and optional distance or estimated kcal
  - **Mobility / dynamic stretches:** pick from a mobility list in the library and record the duration or reps
  - **Warm-up sets** for lifts (see 5.3)
- Warm-up time and activities appear in the session summary, kept separate from working sets.

### 5.6 Workout history and insights
- Session list by date, showing the body parts, total duration, total volume and the number of exercises.
- Per exercise: a progress chart (best set, estimated 1RM using Epley, volume over time) and **personal records** (PRs).
- Monthly view: sessions per month, how often each body part was trained, and total volume.

---

## 6. General app requirements

- **Bottom navigation:** Today (food) · Products · Workout · Insights · Settings
- **Settings:** profile, goal plan, units (kg/lb), exercise timer toggle, default rest time, theme (light/dark), and **Export / Import backup** (JSON for a full restore, CSV per table for analysis)
- Validate inputs (no negative numbers, sensible ranges) and use clear error messages
- Show "Are you sure?" confirmations for every delete
- Clean, readable UI with large tap targets. Logging must be quick (about 3 taps for common actions)
- Never lose data: write to SQLite immediately and use DB migrations (versioned schema) for future changes

### Suggested data model (adjust if needed, and document the final schema in `docs/schema.md`)
`profile`, `body_weight_log`, `goal_plan`, `products`, `food_log`, `exercises`, `split_templates`, `split_template_parts`, `workout_sessions`, `session_exercises`, `sets`, `warmup_entries`, `settings`

---

## 7. Git workflow and change tracking

- **Repository:** https://github.com/Jaimon-James/Tracker.git
- Initialise git, add a Flutter-appropriate `.gitignore`, set `origin` to the repo above, and push to `main`.
- **Branching:** one branch per feature, e.g. `feature/onboarding`, `feature/products-ocr`, `feature/food-log`, `feature/goal-plans`, `feature/exercise-library`, `feature/workout-logging`, `feature/insights`, `feature/backup`. Merge into `main` when the feature works.
- **Commits:** small and focused, using **Conventional Commits** (`feat:`, `fix:`, `refactor:`, `docs:`, `test:`, `chore:`), e.g. `feat(products): parse kcal and protein from OCR text`.
- Commit after each working step, and push after each completed feature. **Ask me before any force-push or history rewrite.**
- Maintain **`CHANGELOG.md`** (Keep a Changelog format) and tag releases (`v0.1.0`, `v0.2.0`, …) when a milestone is finished.
- Maintain **`README.md`**: what the app does, the setup steps, how to run it on my phone, how to build and install the APK, and screenshots once available.
- Keep a **`docs/ROADMAP.md`** checklist of the milestones below and tick items off as they are done.
- Never commit secrets, keystores or build outputs (`build/`, `*.jks`, `key.properties`).

---

## 8. Milestones (build in this order and stop for my review after each one)

1. **Setup:** Flutter project scaffold, folder structure, DB layer + migrations, git + first push, README skeleton
2. **Onboarding + profile + body-weight log**
3. **Products:** manual add/edit/delete, then **OCR label scan + parser + unit tests**
4. **Food logging + Today screen**
5. **Goal plans** (BMR/TDEE, plan selection, protein target, guardrails)
6. **Exercise library seed** + exercise detail screen + custom exercises
7. **Workout logging:** split selection, sets/reps/weight, warm-up section, optional timers
8. **Insights:** daily, weekly and monthly nutrition; workout progress and PRs
9. **Backup:** export/import (JSON + CSV)
10. **Release:** build a release APK, add install instructions, tag `v1.0.0`

After each milestone:
- Run `flutter analyze` and the tests
- Commit and push
- Update `CHANGELOG.md` and `ROADMAP.md`
- Give me a short summary of what was done and how to test it on my phone

---

## 9. Installing on my phone (document this in the README)

- **During development:** `flutter run` with the phone connected over USB (USB debugging on)
- **Final install:** `flutter build apk --release`, then copy `build/app/outputs/flutter-apk/app-release.apk` to the phone and install it (allow "Install unknown apps")
- Explain how to keep the same signing key, so future updates install over the old version **without losing data**

---

## 10. Working rules for Claude Code

- Ask clarifying questions **only** when a requirement is truly ambiguous. Otherwise choose a sensible default and note it in the milestone summary.
- Prefer simple, well-structured code over clever code, and add short comments where the logic isn't obvious (especially the OCR parser and the BMR/TDEE maths).
- Do not add any paid service, analytics, ads, sign-in or network dependency.
