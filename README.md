# IS24 Watcher

> Watch ImmobilienScout24 for new Berlin rental listings and push them to Discord — automatically, every hour, hands-free after setup.

A polished desktop app that polls **immobilienscout24.de** for Berlin apartments matching the filters you care about and posts new matches to a Discord channel via webhook. Built to be installed by people who have never opened a terminal — one `.exe`, double-click, done.

![Status](https://img.shields.io/badge/status-v0.1.0-blue) ![Platform](https://img.shields.io/badge/platform-Windows-lightgrey) ![License](https://img.shields.io/badge/license-MIT-green)

---

## Why

Finding an apartment in Berlin is a brutal race against everyone else watching the same listings. Manually refreshing IS24 every hour is a part-time job. **IS24 Watcher** does the refresh for you and pings your Discord the second a new listing matches your criteria — so you can be the first to write the landlord.

## Features

- **Multiple search profiles** — different filters per profile (e.g. "Studio ≤500€ in Mitte" and "2-room ≥60m² in Friedrichshain" running side by side)
- **Top-tier filter UI** — every IS24 filter exposed, with live result count as you type
- **Berlin location tree** — checkable tree of all 12 boroughs and 96 Ortsteile, multi-select with search
- **Hide Tauschwohnungen** (apartment-swap listings) with one toggle
- **Custom poll interval** per profile (5 min – 6 hours)
- **Configurable scan depth** (1–5 pages of 20 listings each)
- **Discord role @mention** in notifications, with built-in test button
- **Dashboard** with per-profile tiles, 24h sparklines, and recent matches
- **History viewer** with profile / kind / date filters
- **Captcha handling** — solves IS24's WAF challenge in an embedded browser; you click through once per session, then it's hands-free for hours
- **Resilient** — auto-recovers from Chromium crashes, respects Discord rate limits, never silently swallows missed listings
- **Stays in the tray** — closes to system tray; one-click auto-start with Windows
- **All local** — no cloud, no telemetry, no account. SQLite + Chromium profile under `%APPDATA%`

## Screenshots

> Drop screenshots into `docs/screenshots/` and they'll show up here.

| Dashboard | Profile editor | History |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Editor](docs/screenshots/editor.png) | ![History](docs/screenshots/history.png) |

---

## Quick start (for users)

1. Download the latest installer from [**Releases**](https://github.com/<owner>/is24-watcher/releases) — `IS24-Watcher-Setup-x.y.z.exe`.
2. Run it. Windows will warn about "unknown publisher" — click **More info → Run anyway** (the app is unsigned because EV code-signing certs cost ~$200/yr; the source is open for inspection).
3. The app installs to `%LOCALAPPDATA%\Programs\IS24 Watcher\` and creates a Desktop shortcut. Launch it.
4. Click **+ New profile**, pick your location(s) in the tree, set price/room/size ranges, and paste a Discord webhook URL into the field at the bottom.
   - To get a webhook URL: in Discord, **Server Settings → Integrations → Webhooks → New Webhook → Copy URL**.
   - (Optional) paste a Discord role ID to `@mention` for each new listing.
5. Click **Save**, then **Run now**. A Chromium window appears — solve the captcha if shown, then close it. The first run posts up to 20 matches to your Discord channel.
6. The app stays in your system tray and polls automatically from now on. Closing the window minimizes to tray; right-click the tray icon to fully Quit.

That's it. Open it again later from the tray to add more profiles or check the History.

### Troubleshooting

| Symptom | Fix |
|---|---|
| App shows "Reauth needed" pill | Click **Reauth** on the Dashboard banner (or Settings → Reauthenticate). Chromium will open; solve the captcha. |
| No Discord messages | Double-check the webhook URL with the **Test** button in the editor. |
| Want to see logs | `%APPDATA%\IS24 Watcher\main.log` |
| Want DevTools open | Set environment variable `IS24_DEBUG=1` before launching. |

---

## How it works

```
┌───────────────────────────────────────────────────────────────┐
│ Electron main process                                         │
│   ├── React UI (window)                                       │
│   ├── Embedded service (Node + Express + WebSocket)           │
│   │     ├── SQLite (profiles, seen_listings, notifications)   │
│   │     └── Scheduler (per-profile timers with jitter)        │
│   └── Playwright Chromium (bundled, persistent profile)       │
└───────────────────────────────────────────────────────────────┘
                │
                ▼
      https://www.immobilienscout24.de/Suche/...
            (with Accept: application/json)
                │
                ▼
        diff vs. seen_listings
                │
                ▼
        Discord webhook (rich embeds per new listing)
```

**Why Playwright Chromium?** IS24 sits behind AWS WAF, which binds session tokens to the TLS fingerprint of the client that solved the captcha. Plain Node/curl requests get HTTP 401 even with valid cookies. Driving a real Chromium browser is the only reliable way to bypass it without paid third-party captcha solvers.

**Why a persistent Chromium profile?** Solve the captcha once → the AWS WAF cookie persists in the profile on disk → subsequent polls reuse it for hours without further interaction.

**The two URL quirks** we discovered against the live API:
- Including `pagesize=` in the query triggers WAF and returns 401. We omit it.
- Including `pagenumber=1` is also flagged. We only add `pagenumber=N` for pages 2+.

---

## Configuration (per profile)

| Field | What it does |
|---|---|
| **Name** | Display name in the sidebar |
| **Locations** | Tree of Berlin city / boroughs / Ortsteile. Multi-select. |
| **Price range + type** | Min/max in €. Choose Kaltmiete (base rent) or Warmmiete (incl. utilities). |
| **Living space, rooms, floor, construction year** | Optional min/max ranges |
| **Apartment type** | Multi-select chips: Apartment, Loft, Maisonette, … |
| **Equipment** | Balcony / Garden / Parking / Kitchen / Elevator / Cellar / Guest toilet / Barrier-free |
| **Energy class & heating type** | Multi-select chips |
| **Pets, WBS, paywall, new-build, first-activation, min-internet** | Toggles & chip selectors |
| **Hide Tauschwohnungen** | Excludes apartment-swap listings (recommended ON) |
| **Sort** | Default "Aktualität (neueste zuerst)" — keep this for polling to work |
| **Poll interval** | 5 min – 6 h, slider |
| **Scan depth per poll** | 1–5 pages of 20 listings (default 1) |
| **Discord webhook URL** | Where to post matches |
| **Mention role ID** | Optional `@role` ping per notification |
| **Notify on updates** | Also alert when a known listing changes price/modification date |

---

## Development setup

### Prerequisites

- Node.js 20+ (ships with npm 10+)
- Git
- ~3 GB of free disk space (mostly for Playwright Chromium during install)

### First time

```bash
git clone https://github.com/<owner>/is24-watcher.git
cd is24-watcher
npm install
# Downloads the Chromium binary Playwright needs (~415 MB, one-time)
npm --workspace=@is24/ui exec -- playwright install chromium
```

### Run in dev (hot reload)

```bash
# Terminal 1: backend service (Express + Scheduler + Playwright)
npm run service:dev

# Terminal 2: Electron + Vite UI
npm -w @is24/ui run electron:dev
```

The UI is at `http://localhost:5173` in your browser, or wait for the Electron window to pop up.

### Run tests

```bash
npm test                      # all workspaces
npm -w @is24/service test     # service tests only (59 specs)
```

### Build the installer

```bash
npm -w @is24/ui run dist
# Output: apps/ui/release/IS24-Watcher-Setup-<version>.exe (~215 MB)
```

The build copies the Playwright Chromium from your local cache into `apps/ui/playwright-browsers/` and ships it as `extraResources` inside the installer.

---

## Tech stack

| Layer | Tech |
|---|---|
| Service | TypeScript · Node 20 · Express · ws · better-sqlite3 · undici · pino · Vitest |
| Scraper | Playwright (persistent Chromium context) |
| UI | React 18 · Vite · Tailwind · shadcn/ui · TanStack Query · Zustand · React Router · sonner · lucide-react · @dnd-kit |
| Desktop shell | Electron 31 · electron-builder (NSIS) |
| Build | npm workspaces · esbuild (Electron bundles) · tsc (types) |

## Project structure

```
is24-watcher/
├── apps/
│   ├── service/       # Express + scheduler + Playwright fetcher (59 tests)
│   └── ui/            # Electron + React + Vite control panel + installer
├── packages/
│   └── shared-types/  # ProfileFilters, ListingSlim, WSEvent, etc.
└── README.md
```

The service runs both as a standalone Node CLI (`npm run service:dev`) for development, and as an in-process import inside Electron's main process for the packaged app. Same code, two boot paths.

---

## Limitations & honest disclosures

- **Windows only** for v0.1. macOS/Linux are technically supported by the codebase but no installer is published yet.
- **Not affiliated with ImmobilienScout24.** This tool just polls the publicly-accessible search results page using the same HTTP requests your browser would make.
- **Captcha solve required** every few hours when AWS WAF expires the session token. The UI tells you when, and Reauth is one click.
- **Discord webhooks are rate-limited** at ~30 messages/minute. We respect that with token-bucket throttling; very busy filters with high scan depth may see spread-out delivery.
- **Single-machine.** No multi-user, no sharing of seen-listing state across machines. Each install is isolated.

## Disclaimer

This is a personal-use tool. Don't abuse it — keep polling intervals reasonable (the default 60-min cap and the 5-min minimum are deliberate) so we collectively don't cause IS24 to lock down further. Respect their [Terms of Service](https://www.immobilienscout24.de/agb).

## License

MIT — see [LICENSE](LICENSE).
