import "./EditorSettings.css";
import { useSettings } from "../../contexts/SettingsContext";

const FONT_SIZE_OPTIONS = [11, 12, 13, 14, 15, 16, 18, 20] as const;
const TAB_SIZE_OPTIONS  = [2, 4, 8] as const;

export function EditorSettings() {
  const { settings, updateSettings } = useSettings();
  const { fontSize, tabSize, wordWrap, minimap } = settings.editor;

  return (
    <div className="editor-settings">
      <h2 className="editor-settings__title">Editor</h2>

      <section className="editor-settings__section">
        <div className="editor-settings__row">
          <div className="editor-settings__meta">
            <span className="editor-settings__label">Font Size</span>
            <p className="editor-settings__hint">Controls the font size in the request and response editors.</p>
          </div>
          <div className="editor-settings__select-wrap">
            <select
              className="editor-settings__select"
              value={fontSize}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) updateSettings({ editor: { fontSize: v } });
              }}
              aria-label="Editor font size"
            >
              {FONT_SIZE_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}px</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="editor-settings__section">
        <div className="editor-settings__row">
          <div className="editor-settings__meta">
            <span className="editor-settings__label">Tab Size</span>
            <p className="editor-settings__hint">Number of spaces inserted when pressing Tab.</p>
          </div>
          <div className="editor-settings__select-wrap">
            <select
              className="editor-settings__select"
              value={tabSize}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) updateSettings({ editor: { tabSize: v } });
              }}
              aria-label="Editor tab size"
            >
              {TAB_SIZE_OPTIONS.map((s) => (
                <option key={s} value={s}>{s} spaces</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <section className="editor-settings__section">
        <div className="editor-settings__row">
          <div className="editor-settings__meta">
            <span className="editor-settings__label">Word Wrap</span>
            <p className="editor-settings__hint">Wrap long lines instead of scrolling horizontally.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={wordWrap}
            className={["editor-settings__toggle", wordWrap ? "editor-settings__toggle--on" : ""].filter(Boolean).join(" ")}
            onClick={() => updateSettings({ editor: { wordWrap: !wordWrap } })}
          >
            <span className="editor-settings__toggle-thumb" />
            <span className="sr-only">{wordWrap ? "On" : "Off"}</span>
          </button>
        </div>
      </section>

      <section className="editor-settings__section">
        <div className="editor-settings__row">
          <div className="editor-settings__meta">
            <span className="editor-settings__label">Minimap</span>
            <p className="editor-settings__hint">Show a minimap overview of the editor content.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={minimap}
            className={["editor-settings__toggle", minimap ? "editor-settings__toggle--on" : ""].filter(Boolean).join(" ")}
            onClick={() => updateSettings({ editor: { minimap: !minimap } })}
          >
            <span className="editor-settings__toggle-thumb" />
            <span className="sr-only">{minimap ? "On" : "Off"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
