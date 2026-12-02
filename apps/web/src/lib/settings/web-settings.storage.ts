import type { WebSettings } from "./web-settings.types";
import { DEFAULT_WEB_SETTINGS } from "./web-settings.defaults";

const STORAGE_KEY = "apihub:settings";

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function validate(raw: unknown): WebSettings {
  const d = DEFAULT_WEB_SETTINGS;
  if (typeof raw !== "object" || raw === null) return d;
  const r = raw as Record<string, unknown>;

  const app = (typeof r.appearance === "object" && r.appearance !== null)
    ? r.appearance as Record<string, unknown>
    : {};
  const ed = (typeof r.editor === "object" && r.editor !== null)
    ? r.editor as Record<string, unknown>
    : {};
  const req = (typeof r.requests === "object" && r.requests !== null)
    ? r.requests as Record<string, unknown>
    : {};
  const gen = (typeof r.general === "object" && r.general !== null)
    ? r.general as Record<string, unknown>
    : {};

  const validThemes = ["light", "dark", "system"] as const;

  return {
    appearance: {
      theme: validThemes.includes(app.theme as typeof validThemes[number])
        ? (app.theme as WebSettings["appearance"]["theme"])
        : d.appearance.theme,
    },
    editor: {
      fontSize: clampNumber(ed.fontSize, 11, 20, d.editor.fontSize),
      tabSize: clampNumber(ed.tabSize, 2, 8, d.editor.tabSize),
      wordWrap: typeof ed.wordWrap === "boolean" ? ed.wordWrap : d.editor.wordWrap,
      minimap: typeof ed.minimap === "boolean" ? ed.minimap : d.editor.minimap,
    },
    requests: {
      followRedirects: typeof req.followRedirects === "boolean"
        ? req.followRedirects
        : d.requests.followRedirects,
      timeoutMs: clampNumber(req.timeoutMs, 5_000, 120_000, d.requests.timeoutMs),
      responsePreviewLimit: clampNumber(
        req.responsePreviewLimit,
        262_144,
        10_485_760,
        d.requests.responsePreviewLimit,
      ),
    },
    general: {
      confirmBeforeDelete: typeof gen.confirmBeforeDelete === "boolean"
        ? gen.confirmBeforeDelete
        : d.general.confirmBeforeDelete,
    },
  };
}

export function loadSettings(): WebSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WEB_SETTINGS };
    return validate(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_WEB_SETTINGS };
  }
}

export function saveSettings(settings: WebSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // localStorage unavailable — ignore silently
  }
}

export function resetSettings(): WebSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_WEB_SETTINGS };
}
