declare global {
  interface Window {
    api?: {
      openExternal: (url: string) => Promise<boolean>;
      getAppVersion: () => Promise<string>;
      getAutoStart: () => Promise<boolean>;
      setAutoStart: (enabled: boolean) => Promise<boolean>;
      isElectron: true;
      serviceUrl: string;
    };
  }
}
export {};
