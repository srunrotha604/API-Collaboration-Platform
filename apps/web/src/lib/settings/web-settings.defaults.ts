import type { WebSettings } from "./web-settings.types";

export const DEFAULT_WEB_SETTINGS: WebSettings = {
  appearance: {
    theme: "system",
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
    responsePreviewLimit: 1_048_576,
  },
  general: {
    confirmBeforeDelete: true,
  },
};
