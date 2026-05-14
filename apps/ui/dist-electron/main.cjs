"use strict";

// electron/main.ts
var import_electron = require("electron");
var import_node_path = require("node:path");
var isDev = !!process.env.IS24_DEV;
var VITE_URL = process.env.VITE_DEV_SERVER_URL ?? "http://localhost:5173";
var mainWindow = null;
var tray = null;
var isQuitting = false;
function createWindow() {
  mainWindow = new import_electron.BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#0a0a0a",
    autoHideMenuBar: true,
    webPreferences: {
      preload: (0, import_node_path.join)(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  if (isDev) {
    mainWindow.loadURL(VITE_URL);
    mainWindow.webContents.openDevTools({ mode: "detach" });
  } else {
    const indexPath = (0, import_node_path.join)(__dirname, "..", "dist", "index.html");
    mainWindow.loadFile(indexPath);
  }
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
  const icon = import_electron.nativeImage.createEmpty();
  tray = new import_electron.Tray(icon);
  tray.setToolTip("IS24 Watcher");
  const menu = import_electron.Menu.buildFromTemplate([
    {
      label: "Show window",
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      }
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        isQuitting = true;
        import_electron.app.quit();
      }
    }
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
var gotLock = import_electron.app.requestSingleInstanceLock();
if (!gotLock) {
  import_electron.app.quit();
} else {
  import_electron.app.on("second-instance", () => {
    if (mainWindow) {
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
  import_electron.app.whenReady().then(() => {
    createWindow();
    createTray();
    import_electron.ipcMain.handle("open-external", async (_evt, url) => {
      if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return false;
      await import_electron.shell.openExternal(url);
      return true;
    });
    import_electron.ipcMain.handle("get-app-version", () => import_electron.app.getVersion());
  });
  import_electron.app.on("window-all-closed", () => {
  });
  import_electron.app.on("before-quit", () => {
    isQuitting = true;
  });
}
