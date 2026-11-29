import "./RequestSettings.css";
import { useSettings } from "../../contexts/SettingsContext";

const TIMEOUT_OPTIONS = [5, 10, 15, 20, 25, 30] as const;

const PREVIEW_LIMIT_OPTIONS: { label: string; value: number }[] = [
  { label: "256 KB",  value: 262_144 },
  { label: "512 KB",  value: 524_288 },
  { label: "1 MB",    value: 1_048_576 },
  { label: "2 MB",    value: 2_097_152 },
  { label: "5 MB",    value: 5_242_880 },
];

export function RequestSettings() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const { followRedirects, timeoutMs, responsePreviewLimit } = settings.requests;

  const timeoutSec = Math.round(timeoutMs / 1000);

  function handleTimeoutChange(raw: string) {
    const val = parseInt(raw, 10);
    if (!Number.isNaN(val) && val >= 5 && val <= 30) {
      updateSettings({ requests: { timeoutMs: val * 1000 } });
    }
  }

  function handlePreviewLimitChange(raw: string) {
    const val = parseInt(raw, 10);
    const valid = PREVIEW_LIMIT_OPTIONS.map((o) => o.value);
    if (valid.includes(val)) {
      updateSettings({ requests: { responsePreviewLimit: val } });
    }
  }

  return (
    <div className="req-settings">
      <h2 className="req-settings__title">Requests</h2>

      {/* Follow redirects */}
      <section className="req-settings__section">
        <div className="req-settings__row">
          <div className="req-settings__meta">
            <span className="req-settings__label">Follow Redirects</span>
            <span className="req-settings__badge req-settings__badge--pending">
              Not applied to execution
            </span>
            <p className="req-settings__hint">
              Redirect behavior is enforced by the backend. This preference is
              stored but does not currently affect request execution.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={followRedirects}
            className={[
              "req-settings__toggle",
              followRedirects ? "req-settings__toggle--on" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() =>
              updateSettings({ requests: { followRedirects: !followRedirects } })
            }
          >
            <span className="req-settings__toggle-thumb" />
            <span className="sr-only">{followRedirects ? "On" : "Off"}</span>
          </button>
        </div>
      </section>

      {/* Timeout */}
      <section className="req-settings__section">
        <div className="req-settings__row">
          <div className="req-settings__meta">
            <span className="req-settings__label">Request Timeout</span>
            <span className="req-settings__badge req-settings__badge--pending">
              Not applied to execution
            </span>
            <p className="req-settings__hint">
              The server enforces its own maximum execution timeout. This
              preference is stored but does not currently override it.
            </p>
          </div>
          <div className="req-settings__select-wrap">
            <select
              className="req-settings__select"
              value={timeoutSec}
              onChange={(e) => handleTimeoutChange(e.target.value)}
              aria-label="Request timeout in seconds"
            >
              {TIMEOUT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}s
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Response preview limit */}
      <section className="req-settings__section">
        <div className="req-settings__row">
          <div className="req-settings__meta">
            <span className="req-settings__label">Response Preview Limit</span>
            <p className="req-settings__hint">
              Controls how much of the response body is shown in the viewer.
              Large responses are truncated in the preview only — the full
              response is preserved in execution history.
            </p>
          </div>
          <div className="req-settings__select-wrap">
            <select
              className="req-settings__select"
              value={responsePreviewLimit}
              onChange={(e) => handlePreviewLimitChange(e.target.value)}
              aria-label="Response preview limit"
            >
              {PREVIEW_LIMIT_OPTIONS.map(({ label, value }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Reset */}
      <section className="req-settings__section req-settings__section--reset">
        <button
          type="button"
          className="req-settings__reset-btn"
          onClick={resetSettings}
        >
          Reset all settings to defaults
        </button>
      </section>
    </div>
  );
}
