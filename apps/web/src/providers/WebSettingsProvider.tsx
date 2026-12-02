"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useTheme } from "@apihub/ui";
import type { WebSettings } from "@/lib/settings/web-settings.types";
import {
  loadSettings,
  saveSettings,
  resetSettings as storageReset,
} from "@/lib/settings/web-settings.storage";

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};

interface WebSettingsContextValue {
  settings: WebSettings;
  updateSettings: (patch: DeepPartial<WebSettings>) => void;
  resetSettings: () => void;
}

const WebSettingsContext = createContext<WebSettingsContextValue | null>(null);

export function WebSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<WebSettings>(() => loadSettings());
  const { setTheme } = useTheme();

  // Sync theme to ThemeProvider on mount and when appearance.theme changes.
  useEffect(() => {
    setTheme(settings.appearance.theme);
  }, [settings.appearance.theme, setTheme]);

  const updateSettings = useCallback((patch: DeepPartial<WebSettings>) => {
    setSettings((prev) => {
      const next: WebSettings = {
        appearance: { ...prev.appearance, ...(patch.appearance ?? {}) },
        editor: { ...prev.editor, ...(patch.editor ?? {}) },
        requests: { ...prev.requests, ...(patch.requests ?? {}) },
        general: { ...prev.general, ...(patch.general ?? {}) },
      };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSettings = useCallback(() => {
    const defaults = storageReset();
    setSettings(defaults);
  }, []);

  return (
    <WebSettingsContext.Provider value={{ settings, updateSettings, resetSettings }}>
      {children}
    </WebSettingsContext.Provider>
  );
}

export function useWebSettings(): WebSettingsContextValue {
  const ctx = useContext(WebSettingsContext);
  if (!ctx) throw new Error("useWebSettings must be used inside WebSettingsProvider");
  return ctx;
}
