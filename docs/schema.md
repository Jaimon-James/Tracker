# Database schema

Tracker keeps all data in the browser's IndexedDB, in a database named `tracker`, accessed through [Dexie](https://dexie.org). Nothing is sent to a server.

- Types: [`src/db/types.ts`](../src/db/types.ts)
- Schema and migrations: [`src/db/db.ts`](../src/db/db.ts)
- Built-in data: [`src/db/seed.ts`](../src/db/seed.ts)

## Conventions

- **Weights** are stored in kilograms. The kg/lb setting only changes what is displayed.
- **Dates** (`date`, `startDate`) are local calendar days written as `YYYY-MM-DD`, so food eaten at 11 pm counts for that day.
- **Timestamps** (`createdAt`, `updatedAt`, …) are milliseconds since 1 January 1970 (UTC).
- **Deliberate copies.** Some rows copy values from another table:
  - a food-log entry stores the nutrients it was logged with;
  - a session exercise stores the exercise name;
  - a set stores the exercise id and the session date.

  Editing or deleting the source never rewrites history, and common lookups (such as "last time I did this exercise") need a single index query.

## Tables (schema version 1)

In the "Key and indexes" column:

- `++id` is an auto-incrementing key.
- `&field` is a unique index.
- `[a+b]` is a compound index.

Other fields are stored but not indexed. IndexedDB can't index booleans, so boolean fields are filtered in memory.

| Table | Key and indexes | Holds |
|---|---|---|
| `profile` | `id` (always 1) | The user's profile |
| `bodyWeights` | `++id`, `&date` | Body-weight log, at most one entry per day |
| `goalPlans` | `++id`, `startDate` | Every goal plan applied, with the numbers it produced |
| `products` | `++id`, `&nameKey`, `name`, `category`, `lastUsedAt`, `useCount` | Saved foods, drinks and supplements |
| `foodLog` | `++id`, `date`, `[date+meal]`, `productId` | Logged foods |
| `exercises` | `id`, `name`, `bodyPart`, `difficulty`, `equipment`, `type` | Built-in and custom exercises |
| `splitTemplates` | `++id`, `name` | Named day splits |
| `workoutSessions` | `++id`, `date`, `status` | Workouts |
| `sessionExercises` | `++id`, `sessionId`, `exerciseId` | Exercises done in a workout |
| `sets` | `++id`, `sessionExerciseId`, `sessionId`, `exerciseId`, `date` | Sets of each exercise |
| `warmupEntries` | `++id`, `sessionId` | Cardio and mobility warm-ups |
| `settings` | `id` (always 1) | App settings |
| `meta` | `key` | Internal bookkeeping, e.g. the installed seed-data version |

### Fields

Optional fields are marked with `?`.

**`profile`**: `id`, `name?`, `sex` (`male` | `female`), `age`, `heightCm`, `weightKg`, `bodyFatPct?`, `activityLevel?` (`sedentary` | `light` | `moderate` | `active` | `very_active`), `targetWeightKg?`, `createdAt`, `updatedAt`. `weightKg` follows the latest `bodyWeights` entry.

**`bodyWeights`**: `id`, `date`, `weightKg`, `note?`, `createdAt`, `updatedAt`. Logging a day that already has an entry replaces that entry.

**`goalPlans`**: `id`, `planId` (`aggressive_cut` | `moderate_cut` | `mild_cut` | `maintenance` | `lean_bulk` | `bulk`), `startDate`, `bmrFormula` (`mifflin_st_jeor` | `katch_mcardle`), `bmrKcal`, `tdeeKcal`, `weightKg`, `proteinPerKg`, `calorieGoal`, `proteinGoalG`, `carbsGoalG?`, `fatGoalG?`, `createdAt`. The goals for a given day come from the latest plan whose `startDate` is on or before it.

**`products`**: `id`, `name`, `brand?`, `nameKey`, `category` (`food` | `drink` | `supplement`), `basisAmount`, `basisUnit` (`g` | `ml` | `serving`), nutrients, `servingSize?`, `servingUnit?` (`g` | `ml`), `servingLabel?` (e.g. "1 scoop"), `source` (`manual` | `scan`), `notes?`, `createdAt`, `updatedAt`, `lastUsedAt?`, `useCount`.

- Nutrient values are per `basisAmount` `basisUnit`: per 100 g, per 100 ml or per 1 serving.
- `nameKey` is "name|brand" in lower case without accents or extra spaces, with a unique index, so the same product can't be saved twice ("Whey Protein" by "Acme" → `whey protein|acme`).
- `servingSize` and `servingUnit` are stored together; `servingLabel` can be stored alone, for values per serving such as "per 1 bar".
- `source` stays `scan` when a scanned product's values are corrected by hand.

**Nutrients** (on `products` and `foodLog`): `kcal`, `proteinG`, `carbsG?`, `sugarsG?`, `fatG?`, `fibreG?`, `sodiumMg?`.

**`foodLog`**: `id`, `date`, `meal` (`breakfast` | `lunch` | `snack` | `dinner` | `pre_workout` | `post_workout`), `productId?`, `productName`, `brand?`, `servingLabel?`, `quantity`, `unit` (`g` | `ml` | `serving`), nutrients, `createdAt`, `updatedAt`. The nutrients are the totals for the logged quantity, worked out when the entry is saved. Changing an entry's quantity scales those totals; changing its unit works them out again from the product. Logging a product also raises its `useCount` and sets `lastUsedAt`, which drive the recent and frequent lists.

**`exercises`**: `id`, `name`, `bodyPart`, `legRegion?`, `primaryMuscle`, `secondaryMuscles[]`, `equipment`, `difficulty`, `type`, `tracking`, `purpose`, `formCues[]`, `commonMistakes[]`, `isCustom`, `createdAt`, `updatedAt`. The enumerated fields take these values:

| Field | Values |
|---|---|
| `id` | A slug for built-in exercises (`barbell-bench-press`); `custom-…` for the user's own |
| `bodyPart` | `chest` · `back` · `shoulders` · `biceps` · `triceps` · `forearms` · `legs` · `abs` · `cardio` · `full_body` |
| `legRegion` | `quads` · `hamstrings` · `glutes` · `calves` (leg exercises only) |
| `equipment` | `barbell` · `dumbbell` · `machine` · `cable` · `bodyweight` · `kettlebell` · `band` · `other` |
| `difficulty` | `beginner` · `intermediate` · `advanced` |
| `type` | `compound` · `isolation` · `cardio` · `mobility` |
| `tracking` | `weight_reps` · `reps` · `time` · `distance_time` |

**`splitTemplates`**: `id`, `name`, `bodyParts[]`, `program` (e.g. "Push/Pull/Legs"; "Custom" for the user's own), `isBuiltIn`, `createdAt`.

**`workoutSessions`**: `id`, `date`, `title`, `bodyParts[]`, `templateId?`, `status` (`in_progress` | `completed`), `startedAt?` (when the first exercise timer started), `endedAt?`, `durationSec?` (measured, or typed in when logging afterwards), `restTimerEndsAt?` (when the rest in progress ends), `notes?`, `createdAt`, `updatedAt`. Timers are stored as timestamps, so they keep running while the app is in the background.

- `startedAt` is when the first exercise started.
- `durationSec` is measured, or typed in when the workout is logged afterwards.

**`sessionExercises`**: `id`, `sessionId`, `exerciseId`, `exerciseName`, `position`, `timerStartedAt?`, `timerEndedAt?`, `durationSec?`, `notes?`, `createdAt`.

**`sets`**: `id`, `sessionId`, `sessionExerciseId`, `exerciseId`, `date`, `setNumber`, `setType` (`warmup` | `working` | `drop` | `failure`), `weightKg?`, `reps?`, `durationSec?`, `distanceKm?`, `rpe?` (1–10), `note?`, `createdAt`. Warm-up sets are excluded from working volume.

**`warmupEntries`**: `id`, `sessionId`, `kind` (`cardio` | `mobility`), `exerciseId?`, `name`, `durationMin?`, `distanceKm?`, `reps?`, `kcal?`, `note?`, `createdAt`.

**`settings`**: `id`, `theme` (`system` | `light` | `dark`), `weightUnit` (`kg` | `lb`), `exerciseTimerEnabled` (off by default), `restTimerEnabled`, `restTimerSeconds` (default 90), `restTimerSound`, `restTimerVibrate`, `onboardingComplete`, `dismissedGoalReview?` (a goal update the user chose not to apply, so it isn't offered again), `lastBackupAt?`.

**`meta`**: `key`, `value`.

### Differences from the data model in PROJECT_PROMPT.md

The prompt suggested `profile`, `body_weight_log`, `goal_plan`, `products`, `food_log`, `exercises`, `split_templates`, `split_template_parts`, `workout_sessions`, `session_exercises`, `sets`, `warmup_entries` and `settings`. This schema differs in four ways:

- **No `split_template_parts` table.** A template's parts are an array in `splitTemplates.bodyParts`; IndexedDB stores arrays natively.
- **`goalPlans` keeps history.** Every plan applied is kept with its start date, so past days are judged against the goal they had at the time.
- **`meta` is added** for internal bookkeeping.
- **Names are camelCase**, the JavaScript convention.

## Migrations

Dexie versions the schema. When the app opens, it compares the stored version with the versions declared in `TrackerDB` and runs any missing upgrades in order. Existing data is kept.

Rules for changing the schema:

1. **Never edit a released version** (`this.version(1)…`). Add a new version below it.
2. **List only what changes.** A new version lists only the tables whose key or indexes change; the rest keep their definition. Setting a table to `null` deletes it.
3. **Upgrade existing rows** with `.upgrade(…)` when they need new or changed fields.
4. **Test the migration.** Open a database at the old version, add sample rows, reopen it with the new code, and check the rows.
5. **Keep old backups restorable.** `restoreBackup` writes a backup's rows as they are, so apply the same upgrade to the rows of a backup whose `schemaVersion` is older, and test restoring one (see "Backups").

Example: adding a barcode index to products and filling in a default category.

```ts
this.version(1).stores(SCHEMA_V1);
this.version(2)
  .stores({ products: '++id, &nameKey, name, category, lastUsedAt, useCount, barcode' })
  .upgrade((tx) =>
    tx
      .table('products')
      .toCollection()
      .modify((product) => {
        product.category ??= 'food';
      }),
  );
```

## Seed data

Built-in data is versioned separately from the schema, by `SEED_VERSION` in `src/db/seed.ts`; the installed version is stored in `meta` under `seedVersion`.

- **v1:** the default settings.
- **v2:** the built-in exercise library: 136 exercises in `src/data/exercises/*.json`, one file per body part, checked by `parseExerciseLibrary()` in `src/lib/exercises.ts`. Built-in exercises have slug ids and `isCustom: false`; the user's own have `custom-…` ids, so seeding never touches them.

- **v3:** the built-in split templates: Push/Pull/Legs, Bro split, Upper/Lower, classic pairs (Chest + Triceps, Back + Biceps + Shoulders, Legs + Abs) and Full body. The user's own templates have `isBuiltIn: false` and are kept.

When a release adds built-in data, it bumps `SEED_VERSION` and adds a step. Each step runs once, in order, and never overwrites the user's data.

## Backups

**Settings → Backup and restore** writes a full backup as one JSON file (`src/db/backup.ts`, `src/db/backupFormat.ts`):

```json
{
  "app": "tracker",
  "format": 1,
  "schemaVersion": 1,
  "appVersion": "0.9.0",
  "exportedAt": "2026-12-18T09:30:00.000Z",
  "tables": { "profile": [ … ], "foodLog": [ … ], … }
}
```

- **`tables`** holds every row of every table above, exactly as stored, keys included. `settings` in the file records `lastBackupAt` as the time the backup was made.
- **`format`** is the layout of the file; **`schemaVersion`** is the database version the rows follow. A newer app can read older backups; an older app refuses a backup with a higher `format` or `schemaVersion` and asks for an update.

**Restoring** checks the whole file first and refuses it, saying what is wrong and where, if it isn't a Tracker backup, is from a newer version, or has a damaged row: a missing or duplicate key, a missing required field, an invalid date or number, two rows with the same unique value (`bodyWeights.date`, `products.nameKey`), or no settings (or no profile once setup is done). A table missing from the file counts as empty.

It then clears and refills every table in one transaction, so a failure leaves the data as it was. Auto-increment counters are never lowered, so rows added after a restore get new ids. Finally the seed steps run, adding any built-in data newer than the backup.

Backups made before a schema change hold rows in the old shape, so the release that adds a schema version must also upgrade those rows when restoring them (rule 5 under "Migrations").

**CSV export** writes one file per table except `meta` (`food_log.csv`, `sets.csv`, …; `src/db/backupTables.ts` lists them), alone or together in a .zip:

- UTF-8 with a byte-order mark, comma-separated, CRLF line ends, and fields quoted when they contain a comma, quote or line break (RFC 4180).
- Columns follow the field lists above; fields a row has beyond them come last. Internal fields (`products.nameKey`, `workoutSessions.restTimerEndsAt`, `settings.dismissedGoalReview`) are left out.
- Timestamps are written as local date and time (`2026-12-18 14:05:09`), lists are joined with `; `, and text starting with `=`, `+`, `-` or `@` gets a leading `'` so spreadsheets don't run it as a formula.

CSV is for analysis only; it can't be restored.
