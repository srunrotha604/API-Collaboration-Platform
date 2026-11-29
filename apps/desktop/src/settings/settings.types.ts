export interface AppSettings {
  appearance: {
    theme: "light" | "dark" | "system";
    accentColor: string;
  };
  editor: {
    fontSize: number;
    tabSize: number;
    wordWrap: boolean;
    minimap: boolean;
  };
  requests: {
    followRedirects: boolean;
    timeoutMs: number;
    responsePreviewLimit: number;
  };
  general: {
    launchAtStartup: boolean;
    confirmBeforeDelete: boolean;
  };
}
