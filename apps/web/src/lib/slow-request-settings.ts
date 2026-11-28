import {
  DEFAULT_SLOW_REQUEST_SETTINGS,
  type SlowRequestSettings,
} from "./slow-request";

const STORAGE_KEY = "apihub:slow-request-settings";

export function loadSlowRequestSettings(): SlowRequestSettings {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return DEFAULT_SLOW_REQUEST_SETTINGS;
    }

    const parsed = JSON.parse(stored) as Partial<SlowRequestSettings>;

    return {
      mode:
        parsed.mode === "fixed" || parsed.mode === "average"
          ? parsed.mode
          : DEFAULT_SLOW_REQUEST_SETTINGS.mode,

      multiplier:
        typeof parsed.multiplier === "number" &&
        [1.5, 2, 3].includes(parsed.multiplier)
          ? parsed.multiplier
          : DEFAULT_SLOW_REQUEST_SETTINGS.multiplier,

      thresholdMs:
        typeof parsed.thresholdMs === "number" &&
        Number.isFinite(parsed.thresholdMs) &&
        parsed.thresholdMs >= 1 &&
        parsed.thresholdMs <= 300000
          ? parsed.thresholdMs
          : DEFAULT_SLOW_REQUEST_SETTINGS.thresholdMs,
    };
  } catch {
    return DEFAULT_SLOW_REQUEST_SETTINGS;
  }
}

export function saveSlowRequestSettings(settings: SlowRequestSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage may be unavailable or full.
  }
}
