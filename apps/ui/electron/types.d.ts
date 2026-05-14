declare global {
  interface Window {
    api?: {
      openExternal: (url: string) => Promise<boolean>;
      getAppVersion: () => Promise<string>;
      isElectron: true;
      serviceUrl: string;
    };
  }
}
export {};
