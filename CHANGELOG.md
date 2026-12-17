# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/Jaimon-James/Tracker/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Jaimon-James/Tracker/releases/tag/v0.1.0
