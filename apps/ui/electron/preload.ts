import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("api", {
  openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  isElectron: true as const,
  serviceUrl: process.env.IS24_SERVICE_URL ?? "http://127.0.0.1:17324",
});
