import { useEffect, useRef, useState } from "react";
import "./GeneralSettings.css";
import { useSettings } from "../../contexts/SettingsContext";

// Autostart is a Tauri-only capability; import lazily so a plain browser build
// (dev mode without the Tauri runtime) doesn't crash on import.
async function getAutostartPlugin() {
  try {
    return await import("@tauri-apps/plugin-autostart");
  } catch {
    return null;
  }
}

export function GeneralSettings() {
  const { settings, updateSettings } = useSettings();
  const { launchAtStartup, confirmBeforeDelete } = settings.general;

  // Track whether the autostart plugin is available on this platform.
  const [autostartSupported, setAutostartSupported] = useState<boolean | null>(null);
  const [autostartError, setAutostartError] = useState<string | null>(null);
  const [autostartBusy, setAutostartBusy] = useState(false);
  // Keep the plugin reference alive across renders.
  const pluginRef = useRef<Awaited<ReturnType<typeof getAutostartPlugin>>>(null);

  // On mount, probe the plugin and sync the stored setting with the actual OS state.
  useEffect(() => {
    let alive = true;

    async function probe() {
      const plugin = await getAutostartPlugin();
      if (!alive) return;

      if (!plugin) {
        setAutostartSupported(false);
        return;
      }

      pluginRef.current = plugin;

      try {
        const enabled = await plugin.isEnabled();
        if (!alive) return;

        setAutostartSupported(true);

        // Sync stored setting with the real OS state on first load.
        if (enabled !== launchAtStartup) {
          updateSettings({ general: { launchAtStartup: enabled } });
        }
      } catch {
        if (!alive) return;
        // Plugin loaded but failed to query — treat as unsupported.
        setAutostartSupported(false);
      }
    }

    void probe();
    return () => { alive = false; };
    // Run once on mount only — launchAtStartup intentionally excluded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleAutostartToggle() {
    const plugin = pluginRef.current;
    if (!plugin || autostartBusy) return;

    setAutostartBusy(true);
    setAutostartError(null);

    try {
      if (launchAtStartup) {
        await plugin.disable();
      } else {
        await plugin.enable();
      }
      updateSettings({ general: { launchAtStartup: !launchAtStartup } });
    } catch (err) {
      setAutostartError(
        err instanceof Error ? err.message : "Failed to update startup setting."
      );
    } finally {
      setAutostartBusy(false);
    }
  }

  function handleConfirmDeleteToggle() {
    updateSettings({ general: { confirmBeforeDelete: !confirmBeforeDelete } });
  }

  return (
    <div className="gen-settings">
      <h2 className="gen-settings__title">General</h2>

      {/* Launch at startup */}
      <section className="gen-settings__section">
        <div className="gen-settings__row">
          <div className="gen-settings__meta">
            <span className="gen-settings__label">Launch at startup</span>
            {autostartSupported === null && (
              <p className="gen-settings__hint">Checking availability…</p>
            )}
            {autostartSupported === false && (
              <>
                <span className="gen-settings__badge gen-settings__badge--pending">
                  Not available
                </span>
                <p className="gen-settings__hint">
                  Autostart is not supported on this platform or in development mode.
                  Run the packaged application to enable this feature.
                </p>
              </>
            )}
            {autostartSupported === true && (
              <p className="gen-settings__hint">
                Start APIHub automatically when you log in to your computer.
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={launchAtStartup}
            disabled={autostartSupported !== true || autostartBusy}
            className={[
              "gen-settings__toggle",
              launchAtStartup ? "gen-settings__toggle--on" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => void handleAutostartToggle()}
          >
            <span className="gen-settings__toggle-thumb" />
            <span className="sr-only">{launchAtStartup ? "On" : "Off"}</span>
          </button>
        </div>
        {autostartError && (
          <p className="gen-settings__error" role="alert">{autostartError}</p>
        )}
      </section>

      {/* Confirm before delete */}
      <section className="gen-settings__section">
        <div className="gen-settings__row">
          <div className="gen-settings__meta">
            <span className="gen-settings__label">Confirm before delete</span>
            <p className="gen-settings__hint">
              Show a confirmation dialog before permanently deleting workspaces,
              collections, folders, requests, and history entries.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={confirmBeforeDelete}
            className={[
              "gen-settings__toggle",
              confirmBeforeDelete ? "gen-settings__toggle--on" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={handleConfirmDeleteToggle}
          >
            <span className="gen-settings__toggle-thumb" />
            <span className="sr-only">{confirmBeforeDelete ? "On" : "Off"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
