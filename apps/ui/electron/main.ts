import { app, BrowserWindow, Menu, Tray, nativeImage, shell, ipcMain } from "electron";
import { join } from "node:path";

// __dirname is available natively in CJS output (esbuild --format=cjs).

const isDev = !!process.env.IS24_DEV;
const VITE_URL = process.env.VITE_DEV_SERVER_URL ?? "http://localhost:5173";

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0a0a0a",
    autoHideMenuBar: true,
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
    // Built React bundle lives at apps/ui/dist/index.html
    const indexPath = join(__dirname, "..", "dist", "index.html");
    mainWindow.loadFile(indexPath);
  }

  // Close hides to tray instead of quitting unless explicit quit
  mainWindow.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function createTray() {
  // Use a tiny placeholder icon (16x16 transparent png) for now; Plan 3 ships a real icon.
  const icon = nativeImage.createEmpty();
  tray = new Tray(icon);
  tray.setToolTip("IS24 Watcher");
  const menu = Menu.buildFromTemplate([
    {
      label: "Show window",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on("click", () => {
    if (mainWindow?.isVisible()) mainWindow.hide();
    else {
      mainWindow?.show();
      mainWindow?.focus();
    }
  });
}

// Single-instance lock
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

  app.whenReady().then(() => {
    createWindow();
    createTray();
    ipcMain.handle("open-external", async (_evt, url: string) => {
      // Only allow http(s) URLs for safety
      if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return false;
      await shell.openExternal(url);
      return true;
    });
    ipcMain.handle("get-app-version", () => app.getVersion());
  });

  app.on("window-all-closed", () => {
    // Don't quit on close — tray keeps it alive on macOS/Linux/Windows alike
  });

  app.on("before-quit", () => {
    isQuitting = true;
  });
}
