import "./AppearanceSettings.css";
import { useSettings } from "../../contexts/SettingsContext";
import { ACCENT_COLORS, type AccentColorKey } from "../../lib/theme-manager";
import type { AppSettings } from "../../settings/settings.types";

type ThemeOption = AppSettings["appearance"]["theme"];

const THEME_OPTIONS: { value: ThemeOption; label: string; previewClass: string }[] = [
  { value: "light",  label: "Light",  previewClass: "appearance__theme-preview--light" },
  { value: "dark",   label: "Dark",   previewClass: "appearance__theme-preview--dark" },
  { value: "system", label: "System", previewClass: "appearance__theme-preview--system" },
];

const ACCENT_OPTIONS: { key: AccentColorKey; label: string }[] = [
  { key: "default", label: "Indigo (default)" },
  { key: "blue",    label: "Blue" },
  { key: "purple",  label: "Purple" },
  { key: "green",   label: "Green" },
  { key: "orange",  label: "Orange" },
  { key: "red",     label: "Red" },
];

function ThemePreview({ cls }: { cls: string }) {
  return (
    <div className={`appearance__theme-preview ${cls}`} aria-hidden="true">
      <div className="appearance__preview-bar" />
      <div className="appearance__preview-side" />
    </div>
  );
}

export function AppearanceSettings() {
  const { settings, updateSettings } = useSettings();
  const { theme, accentColor } = settings.appearance;

  return (
    <div className="appearance">
      <h2 className="appearance__title">Appearance</h2>

      {/* Theme */}
      <section className="appearance__section">
        <span className="appearance__label">Theme</span>
        <div className="appearance__theme-options" role="radiogroup" aria-label="Theme">
          {THEME_OPTIONS.map(({ value, label, previewClass }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={theme === value}
              className={[
                "appearance__theme-btn",
                theme === value ? "appearance__theme-btn--active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => updateSettings({ appearance: { theme: value } })}
            >
              <ThemePreview cls={previewClass} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Accent color */}
      <section className="appearance__section">
        <span className="appearance__label">Accent Color</span>
        <div className="appearance__accent-options" role="radiogroup" aria-label="Accent color">
          {ACCENT_OPTIONS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={accentColor === key}
              aria-label={label}
              title={label}
              className={[
                "appearance__accent-swatch",
                accentColor === key ? "appearance__accent-swatch--active" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              style={{ background: ACCENT_COLORS[key] }}
              onClick={() => updateSettings({ appearance: { accentColor: key } })}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
