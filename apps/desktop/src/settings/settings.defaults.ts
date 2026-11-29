import type { AppSettings } from "./settings.types";

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: {
    theme: "system",
    accentColor: "default",
  },
  editor: {
    fontSize: 14,
    tabSize: 2,
    wordWrap: true,
    minimap: false,
  },
  requests: {
    followRedirects: false,
    timeoutMs: 30_000,
    responsePreviewLimit: 1_048_576, // 1 MiB
  },
  general: {
    launchAtStartup: false,
    confirmBeforeDelete: true,
  },
  updates: {
    releaseChannel: "stable",
    autoCheck: true,
  },
};
