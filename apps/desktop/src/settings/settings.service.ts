import type { AppSettings } from "./settings.types";
import {
  loadSettings,
  saveSettings,
  resetSettings as storageReset,
} from "./settings.storage";

export type { AppSettings };

export function getSettings(): AppSettings {
  return loadSettings();
}

export function persistSettings(settings: AppSettings): void {
  saveSettings(settings);
}

export function resetToDefaults(): AppSettings {
  return storageReset();
}
