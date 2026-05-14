"use strict";

// electron/preload.ts
var import_electron = require("electron");
import_electron.contextBridge.exposeInMainWorld("api", {
  openExternal: (url) => import_electron.ipcRenderer.invoke("open-external", url),
  getAppVersion: () => import_electron.ipcRenderer.invoke("get-app-version"),
  isElectron: true,
  serviceUrl: process.env.IS24_SERVICE_URL ?? "http://127.0.0.1:17324"
});
