export interface WebSettings {
  appearance: {
    theme: "light" | "dark" | "system";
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
    confirmBeforeDelete: boolean;
  };
}
