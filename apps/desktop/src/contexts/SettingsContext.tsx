import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import type { AppSettings } from "../settings/settings.types";
import {
  getSettings,
  persistSettings,
  resetToDefaults,
} from "../settings/settings.service";

// ── Types ──────────────────────────────────────────────────────────────────

interface SettingsContextValue {
  settings: AppSettings;
  /** Merge a partial update into the current settings. Nested sections are
   *  merged, so updateSettings({ editor: { fontSize: 16 } }) only changes
   *  fontSize without touching other editor keys. */
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(getSettings);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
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
      };
      persistSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = resetToDefaults();
    setSettings(defaults);
  }, []);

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
