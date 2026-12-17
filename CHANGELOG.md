# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/Jaimon-James/Tracker/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Jaimon-James/Tracker/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Jaimon-James/Tracker/releases/tag/v0.1.0
