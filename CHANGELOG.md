# Changelog

All notable changes to IS24 Watcher are documented here.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [0.1.0] — 2026-05-17

First public release.

### Added
- **Service** (Node + Express + Scheduler + Playwright fetcher) with 59 unit/integration tests.
  - Per-profile scheduler with jitter, 5-min minimum interval.
  - Diff engine that classifies fresh listings as New / Updated / Unchanged.
  - Discord notifier with token-bucket rate limiting, retry-after honoring, 30-second cap, and per-listing "only mark seen after Discord accepts" semantics.
  - Playwright fetcher with auto-recovery on Chromium close/crash, in-page `fetch()` to bypass AWS WAF TLS-fingerprint binding.
  - SQLite persistence (`profiles`, `seen_listings`, `notifications`, `session`, `app_log`).
  - REST API + WebSocket event bus.
  - Endpoints: `/healthz`, `/status`, `/profiles` (CRUD + `/run-now` + `/preview`), `/history`, `/session/*`, `/webhooks/test`.
- **UI** (Electron + React + Tailwind + shadcn/ui).
  - Dashboard with per-profile tiles, 24h sparklines, recent matches, session-status banner.
  - Profile editor with 7 collapsible sections, live result count, draft autosave, Discord role mention, test webhook button.
  - Berlin location tree (12 boroughs, 96 Ortsteile, indeterminate parents, search, keyboard nav).
  - Sidebar with drag-to-reorder profile cards.
  - History viewer with URL-driven filters.
  - Settings page with reauth button, autostart toggle, app version.
  - System tray with show/quit menu, single-instance lock.
- **Installer** (NSIS via electron-builder).
  - Bundled Playwright Chromium (~412 MB) as `extraResources`.
  - Unpacked `better-sqlite3` native binary from asar.
  - Auto-start registry entry written on install (toggleable from Settings).
  - Windows x64 installer (~215 MB).

### Known limitations
- Windows only; no macOS/Linux installer yet.
- No code signing (Windows shows "Unknown publisher" warning).
- No auto-update mechanism — pull new releases manually.
- Captcha solve required every few hours when AWS WAF expires the session token.
