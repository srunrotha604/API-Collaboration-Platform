import type { AppSettings, ReleaseChannel } from "./settings.types";
import { DEFAULT_SETTINGS } from "./settings.defaults";

const STORAGE_KEY = "apihub:settings";

// ── Validation ─────────────────────────────────────────────────────────────

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : fallback;
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
}

function validateAppearance(raw: unknown): AppSettings["appearance"] {
  const d = DEFAULT_SETTINGS.appearance;
  if (typeof raw !== "object" || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    theme: r["theme"] === "light" || r["theme"] === "dark" || r["theme"] === "system"
      ? r["theme"]
      : d.theme,
    accentColor: typeof r["accentColor"] === "string" ? r["accentColor"] : d.accentColor,
  };
}

function validateEditor(raw: unknown): AppSettings["editor"] {
  const d = DEFAULT_SETTINGS.editor;
  if (typeof raw !== "object" || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    fontSize: clampNumber(r["fontSize"], 8, 32, d.fontSize),
    tabSize: clampNumber(r["tabSize"], 1, 8, d.tabSize),
    wordWrap: typeof r["wordWrap"] === "boolean" ? r["wordWrap"] : d.wordWrap,
    minimap: typeof r["minimap"] === "boolean" ? r["minimap"] : d.minimap,
  };
}

function validateRequests(raw: unknown): AppSettings["requests"] {
  const d = DEFAULT_SETTINGS.requests;
  if (typeof raw !== "object" || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    followRedirects:
      typeof r["followRedirects"] === "boolean" ? r["followRedirects"] : d.followRedirects,
    timeoutMs: clampNumber(r["timeoutMs"], 1_000, 300_000, d.timeoutMs),
    responsePreviewLimit: clampNumber(
      r["responsePreviewLimit"],
      1_024,
      10_485_760, // 10 MiB max
      d.responsePreviewLimit,
    ),
  };
}

function validateGeneral(raw: unknown): AppSettings["general"] {
  const d = DEFAULT_SETTINGS.general;
  if (typeof raw !== "object" || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  return {
    launchAtStartup:
      typeof r["launchAtStartup"] === "boolean" ? r["launchAtStartup"] : d.launchAtStartup,
    confirmBeforeDelete:
      typeof r["confirmBeforeDelete"] === "boolean"
        ? r["confirmBeforeDelete"]
        : d.confirmBeforeDelete,
  };
}

function validateUpdates(raw: unknown): AppSettings["updates"] {
  const d = DEFAULT_SETTINGS.updates;
  if (typeof raw !== "object" || raw === null) return { ...d };
  const r = raw as Record<string, unknown>;
  const validChannels: ReleaseChannel[] = ["stable", "beta", "development"];
  return {
    releaseChannel: validChannels.includes(r["releaseChannel"] as ReleaseChannel)
      ? (r["releaseChannel"] as ReleaseChannel)
      : d.releaseChannel,
    autoCheck:
      typeof r["autoCheck"] === "boolean" ? r["autoCheck"] : d.autoCheck,
  };
}

function validate(raw: unknown): AppSettings {
  if (typeof raw !== "object" || raw === null) return { ...DEFAULT_SETTINGS };
  const r = raw as Record<string, unknown>;
  return {
    appearance: validateAppearance(r["appearance"]),
    editor: validateEditor(r["editor"]),
    requests: validateRequests(r["requests"]),
    general: validateGeneral(r["general"]),
    updates: validateUpdates(r["updates"]),
  };
}

// ── Public API ─────────────────────────────────────────────────────────────

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return validate(JSON.parse(raw) as unknown);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage quota exceeded or private mode — silently ignore.
  }
}

export function resetSettings(): AppSettings {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return { ...DEFAULT_SETTINGS };
}
