export function openExternal(url: string): void {
  if (typeof window !== "undefined" && window.api?.isElectron) {
    void window.api.openExternal(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}
