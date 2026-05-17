import { app, BrowserWindow, Menu, Tray, nativeImage, shell, ipcMain } from "electron";
import { join, dirname } from "node:path";
import { existsSync, readdirSync, appendFileSync, mkdirSync } from "node:fs";

// __dirname is available natively in CJS output (esbuild --format=cjs).

const isDev = !!process.env.IS24_DEV;
const VITE_URL = process.env.VITE_DEV_SERVER_URL ?? "http://localhost:5173";
const SERVICE_PORT = 17324;

// ---------------------------------------------------------------------------
// File logger for the main process — Electron's main console isn't visible
// in packaged apps. We append everything to %APPDATA%/IS24 Watcher/main.log
// so the user (and us) can read it after the fact.
// ---------------------------------------------------------------------------
let logFilePath: string | null = null;
function logToFile(level: string, ...parts: unknown[]) {
  try {
    if (!logFilePath) {
      const dir = app.getPath("userData");
      mkdirSync(dir, { recursive: true });
      logFilePath = join(dir, "main.log");
    }
    const line = `[${new Date().toISOString()}] [${level}] ${parts.map((p) => typeof p === "string" ? p : (() => { try { return JSON.stringify(p); } catch { return String(p); } })()).join(" ")}\n`;
    appendFileSync(logFilePath, line);
  } catch { /* best effort */ }
  // Also echo to stdout in case a terminal is attached.
  if (level === "error" || level === "warn") console.error(...parts);
  else console.log(...parts);
}

// ---------------------------------------------------------------------------
// Playwright Chromium location — must be set BEFORE the service is imported.
// In dev, Playwright finds its own binaries via the default cache. In a
// packaged build, electron-builder copies the browsers into
// `resources/ms-playwright/` and we point Playwright there explicitly.
// ---------------------------------------------------------------------------

function configurePlaywrightBrowsers() {
  if (isDev) return; // dev uses default ~/AppData/Local/ms-playwright path
  const bundled = join(process.resourcesPath, "ms-playwright");
  if (existsSync(bundled)) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = bundled;
    logToFile("info", "PLAYWRIGHT_BROWSERS_PATH =", bundled);
  } else {
    logToFile("warn", "bundled ms-playwright not found at", bundled);
  }
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let serviceHandle: { stop: () => Promise<void> } | null = null;

// ---------------------------------------------------------------------------
// Service boot — embedded in the Electron main process. We compile the
// service to dist/ via tsc and load it via dynamic import (CJS → ESM).
// ---------------------------------------------------------------------------

async function startEmbeddedService(): Promise<{ stop: () => Promise<void> }> {
  // Resolve the bundled service module. esbuild emits a require("./service.cjs")
  // marker (kept external) so __dirname-relative resolution works in asar.
  const servicePath = join(__dirname, "service.cjs");
  logToFile("info", "loading service from", servicePath, "exists?", existsSync(servicePath));
  let serviceModule: { startService: (opts: { config: { port: number; dataDir: string; logLevel: string } }) => Promise<{ stop: () => Promise<void> }> };
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    serviceModule = require("./service.cjs");
  } catch (err) {
    logToFile("error", "require(service.cjs) failed:", (err as Error).stack ?? String(err));
    throw err;
  }
  const dataDir = join(app.getPath("userData"), "data");
  logToFile("info", "starting service, dataDir =", dataDir);
  try {
    const handle = await serviceModule.startService({
      config: { port: SERVICE_PORT, dataDir, logLevel: "info" },
    });
    logToFile("info", "service started ok");
    return handle;
  } catch (err) {
    logToFile("error", "startService() rejected:", (err as Error).stack ?? String(err));
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Window + tray
// ---------------------------------------------------------------------------

function createWindow() {
  const iconPath = join(__dirname, "..", "build", "icon.png");
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0a0a0a",
    autoHideMenuBar: true,
    icon: existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL(VITE_URL);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    const indexPath = join(__dirname, "..", "dist", "index.html");
    mainWindow.loadFile(indexPath);
    // DevTools off by default. Set IS24_DEBUG=1 to open them (useful for
    // bug reports). Logs always go to main.log under userData regardless.
    if (process.env.IS24_DEBUG === "1") {
      mainWindow.webContents.openDevTools({ mode: "detach" });
    }
    // Surface load failures to stderr — visible in `electron-builder` log
    // and any console attached to the .exe.
    mainWindow.webContents.on("did-fail-load", (_e, errCode, errDesc, url) => {
      console.error(`[main] did-fail-load ${errCode} ${errDesc} url=${url}`);
    });
  }

  mainWindow.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on("closed", () => { mainWindow = null; });
}

function findTrayIconPath(): string | null {
  // Look for an icon in build/ (shipped) or resources/ (alt location).
  const candidates = [
    join(__dirname, "..", "build", "icon.png"),
    join(__dirname, "..", "build", "tray.png"),
    join(process.resourcesPath ?? "", "icon.png"),
  ];
  for (const p of candidates) if (p && existsSync(p)) return p;
  return null;
}

function createTray() {
  const iconPath = findTrayIconPath();
  const icon = iconPath ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 }) : nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("IS24 Watcher");
  const menu = Menu.buildFromTemplate([
    { label: "Show window", click: () => { mainWindow?.show(); mainWindow?.focus(); } },
    { type: "separator" },
    { label: "Quit", click: () => { isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
  tray.on("click", () => {
    if (mainWindow?.isVisible()) mainWindow.hide();
    else { mainWindow?.show(); mainWindow?.focus(); }
  });
}

// ---------------------------------------------------------------------------
// Single-instance lock + lifecycle
// ---------------------------------------------------------------------------

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    configurePlaywrightBrowsers();
    logToFile("info", `IS24 Watcher main process starting (isDev=${isDev}, electron=${process.versions.electron}, node=${process.versions.node})`);
    // Boot service first so the UI's first /healthz hit finds it ready.
    // In dev, the service is started by the concurrent npm script (faster HMR).
    // In prod, we run it in-process here.
    if (!isDev) {
      try {
        serviceHandle = await startEmbeddedService();
      } catch (err) {
        logToFile("error", "service boot failed; UI will start anyway:", (err as Error).message);
      }
    }
    createWindow();
    createTray();
    ipcMain.handle("open-external", async (_evt, url: string) => {
      if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return false;
      await shell.openExternal(url);
      return true;
    });
    ipcMain.handle("get-app-version", () => app.getVersion());
    ipcMain.handle("get-autostart", () => app.getLoginItemSettings().openAtLogin);
    ipcMain.handle("set-autostart", (_evt, enabled: boolean) => {
      app.setLoginItemSettings({
        openAtLogin: !!enabled,
        openAsHidden: true,
        // Path is auto-resolved on Windows; explicit on macOS/Linux is overkill for v1.
      });
      return app.getLoginItemSettings().openAtLogin;
    });
  });

  app.on("window-all-closed", () => {
    // Don't quit on close — tray keeps it alive.
  });

  app.on("before-quit", async (e) => {
    if (!serviceHandle) return;
    e.preventDefault();
    try { await serviceHandle.stop(); } catch (err) { console.warn("[main] service stop failed:", err); }
    serviceHandle = null;
    isQuitting = true;
    app.exit(0);
  });
}

// Used by `readdirSync` import to avoid unused warnings in some configs.
void readdirSync; void dirname;
