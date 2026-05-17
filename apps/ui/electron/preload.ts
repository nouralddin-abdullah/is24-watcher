import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("api", {
  openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
  getAppVersion: () => ipcRenderer.invoke("get-app-version"),
  getAutoStart: () => ipcRenderer.invoke("get-autostart") as Promise<boolean>,
  setAutoStart: (enabled: boolean) => ipcRenderer.invoke("set-autostart", enabled) as Promise<boolean>,
  isElectron: true as const,
  serviceUrl: process.env.IS24_SERVICE_URL ?? "http://127.0.0.1:17324",
});
