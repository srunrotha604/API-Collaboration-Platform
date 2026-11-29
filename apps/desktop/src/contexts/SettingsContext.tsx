import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { AppSettings } from "../settings/settings.types";
import {
  getSettings,
  persistSettings,
  resetToDefaults,
} from "../settings/settings.service";
import {
  applyTheme,
  applyAccentColor,
  cleanupTheme,
  resolveAccentColor,
} from "../lib/theme-manager";

// ── Types ──────────────────────────────────────────────────────────────────

/** Deeply partial patch — any section or individual field may be omitted. */
type SettingsPatch = {
  appearance?: Partial<AppSettings["appearance"]>;
  editor?:     Partial<AppSettings["editor"]>;
  requests?:   Partial<AppSettings["requests"]>;
  general?:    Partial<AppSettings["general"]>;
  updates?:    Partial<AppSettings["updates"]>;
};

interface SettingsContextValue {
  settings: AppSettings;
  /** Merge a partial update into the current settings. Nested sections are
   *  merged, so updateSettings({ editor: { fontSize: 16 } }) only changes
   *  fontSize without touching other editor keys. */
  updateSettings: (patch: SettingsPatch) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(getSettings);

  const updateSettings = useCallback((patch: SettingsPatch) => {
    setSettings((prev) => {
      const next: AppSettings = {
        appearance: {
          ...prev.appearance,
          ...(patch.appearance ?? {}),
        },
        editor: {
          ...prev.editor,
          ...(patch.editor ?? {}),
        },
        requests: {
          ...prev.requests,
          ...(patch.requests ?? {}),
        },
        general: {
          ...prev.general,
          ...(patch.general ?? {}),
        },
        updates: {
          ...prev.updates,
          ...(patch.updates ?? {}),
        },
      };
      persistSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = resetToDefaults();
    setSettings(defaults);
  }, []);

  // Apply theme and accent whenever appearance changes.
  useEffect(() => {
    applyTheme(settings.appearance.theme);
    applyAccentColor(resolveAccentColor(settings.appearance.accentColor));
    return cleanupTheme;
  }, [settings.appearance.theme, settings.appearance.accentColor]);

  const value = useMemo(
    () => ({ settings, updateSettings, resetSettings }),
    [settings, updateSettings, resetSettings],
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

// ── Hooks ──────────────────────────────────────────────────────────────────

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return ctx;
}
