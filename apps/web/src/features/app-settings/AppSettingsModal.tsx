"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import "./AppSettingsModal.css";
import { useWebSettings } from "@/providers/WebSettingsProvider";
import { useAuth } from "@/providers/AuthProvider";
import { useNotifications } from "@/providers/NotificationProvider";

// ── Icons ─────────────────────────────────────────────────────────────────

function AppearanceIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><path d="M12 2a7 7 0 1 0 10 10"/>
    </svg>
  );
}

function EditorIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/>
      <line x1="12" y1="4" x2="12" y2="20"/>
    </svg>
  );
}

function RequestsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14"/><polyline points="12 5 19 12 12 19"/>
    </svg>
  );
}

function GeneralIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
}

function NotificationsIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  );
}

function AccountIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

// ── Toggle helper ─────────────────────────────────────────────────────────

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={["settings-toggle", checked ? "settings-toggle--on" : ""].filter(Boolean).join(" ")}
      onClick={onChange}
    >
      <span className="settings-toggle__thumb" />
    </button>
  );
}

// ── Section: Appearance ───────────────────────────────────────────────────

type ThemeOption = "light" | "dark" | "system";

const THEME_OPTIONS: { value: ThemeOption; label: string; previewClass: string }[] = [
  { value: "light",  label: "Light",  previewClass: "appearance-section__preview--light" },
  { value: "dark",   label: "Dark",   previewClass: "appearance-section__preview--dark" },
  { value: "system", label: "System", previewClass: "appearance-section__preview--system" },
];

function AppearanceSection() {
  const { settings, updateSettings } = useWebSettings();
  const { theme } = settings.appearance;

  return (
    <div>
      <h2 className="settings-section__title">Appearance</h2>
      <div className="appearance-section__theme-options" role="radiogroup" aria-label="Theme">
        {THEME_OPTIONS.map(({ value, label, previewClass }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            className={[
              "appearance-section__theme-btn",
              theme === value ? "appearance-section__theme-btn--active" : "",
            ].filter(Boolean).join(" ")}
            onClick={() => updateSettings({ appearance: { theme: value } })}
          >
            <div className={`appearance-section__preview ${previewClass}`}>
              <div className="appearance-section__preview-bar" />
              <div className="appearance-section__preview-body">
                <div className="appearance-section__preview-side" />
              </div>
            </div>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Section: Editor ───────────────────────────────────────────────────────

const FONT_SIZE_OPTIONS = [11, 12, 13, 14, 15, 16, 18, 20] as const;
const TAB_SIZE_OPTIONS  = [2, 4, 8] as const;

function EditorSection() {
  const { settings, updateSettings } = useWebSettings();
  const { fontSize, tabSize, wordWrap, minimap } = settings.editor;

  return (
    <div>
      <h2 className="settings-section__title">Editor</h2>
      <div className="settings-section__group">
        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Font Size</span>
            <p className="settings-section__hint">Controls font size in the request and response editors.</p>
          </div>
          <div className="settings-select-wrap">
            <select
              className="settings-select"
              value={fontSize}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) updateSettings({ editor: { fontSize: v } });
              }}
              aria-label="Editor font size"
            >
              {FONT_SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s}px</option>)}
            </select>
          </div>
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Tab Size</span>
            <p className="settings-section__hint">Number of spaces inserted when pressing Tab.</p>
          </div>
          <div className="settings-select-wrap">
            <select
              className="settings-select"
              value={tabSize}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) updateSettings({ editor: { tabSize: v } });
              }}
              aria-label="Editor tab size"
            >
              {TAB_SIZE_OPTIONS.map((s) => <option key={s} value={s}>{s} spaces</option>)}
            </select>
          </div>
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Word Wrap</span>
            <p className="settings-section__hint">Wrap long lines instead of scrolling horizontally.</p>
          </div>
          <Toggle checked={wordWrap} onChange={() => updateSettings({ editor: { wordWrap: !wordWrap } })} label="Word wrap" />
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Minimap</span>
            <p className="settings-section__hint">Show a minimap overview of the editor content.</p>
          </div>
          <Toggle checked={minimap} onChange={() => updateSettings({ editor: { minimap: !minimap } })} label="Minimap" />
        </div>
      </div>
    </div>
  );
}

// ── Section: Requests ─────────────────────────────────────────────────────

const TIMEOUT_OPTIONS = [5, 10, 15, 20, 25, 30] as const;

const PREVIEW_LIMIT_OPTIONS: { label: string; value: number }[] = [
  { label: "256 KB",  value: 262_144 },
  { label: "512 KB",  value: 524_288 },
  { label: "1 MB",    value: 1_048_576 },
  { label: "2 MB",    value: 2_097_152 },
  { label: "5 MB",    value: 5_242_880 },
];

function RequestsSection() {
  const { settings, updateSettings } = useWebSettings();
  const { followRedirects, timeoutMs, responsePreviewLimit } = settings.requests;
  const timeoutSec = Math.round(timeoutMs / 1000);

  return (
    <div>
      <h2 className="settings-section__title">Requests</h2>
      <div className="settings-section__group">
        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Follow Redirects</span>
            <span className="settings-section__badge settings-section__badge--pending">Not applied to execution</span>
            <p className="settings-section__hint">Redirect behavior is enforced by the backend. This preference is stored but does not currently affect execution.</p>
          </div>
          <Toggle
            checked={followRedirects}
            onChange={() => updateSettings({ requests: { followRedirects: !followRedirects } })}
            label="Follow redirects"
          />
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Request Timeout</span>
            <span className="settings-section__badge settings-section__badge--pending">Not applied to execution</span>
            <p className="settings-section__hint">The server enforces its own maximum execution timeout. This preference is stored but does not currently override it.</p>
          </div>
          <div className="settings-select-wrap">
            <select
              className="settings-select"
              value={timeoutSec}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) updateSettings({ requests: { timeoutMs: v * 1000 } });
              }}
              aria-label="Request timeout"
            >
              {TIMEOUT_OPTIONS.map((s) => <option key={s} value={s}>{s}s</option>)}
            </select>
          </div>
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Response Preview Limit</span>
            <p className="settings-section__hint">Controls how much of the response body is shown in the viewer. Large responses are truncated in the preview only.</p>
          </div>
          <div className="settings-select-wrap">
            <select
              className="settings-select"
              value={responsePreviewLimit}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                const valid = PREVIEW_LIMIT_OPTIONS.map((o) => o.value);
                if (valid.includes(v)) updateSettings({ requests: { responsePreviewLimit: v } });
              }}
              aria-label="Response preview limit"
            >
              {PREVIEW_LIMIT_OPTIONS.map(({ label, value }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Section: General ──────────────────────────────────────────────────────

function GeneralSection({ onReset }: { onReset: () => void }) {
  const { settings, updateSettings } = useWebSettings();
  const { confirmBeforeDelete } = settings.general;

  return (
    <div>
      <h2 className="settings-section__title">General</h2>
      <div className="settings-section__group">
        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Confirm before delete</span>
            <p className="settings-section__hint">Show a confirmation dialog before permanently deleting workspaces, collections, and requests.</p>
          </div>
          <Toggle
            checked={confirmBeforeDelete}
            onChange={() => updateSettings({ general: { confirmBeforeDelete: !confirmBeforeDelete } })}
            label="Confirm before delete"
          />
        </div>
      </div>

      <button type="button" className="app-settings__reset-btn" style={{ marginTop: "8px" }} onClick={onReset}>
        Reset all settings to defaults…
      </button>
    </div>
  );
}

// ── Section: Notifications ────────────────────────────────────────────────

function NotificationsSection() {
  const {
    browserPermission,
    browserNotificationsEnabled,
    requestBrowserPermission,
    setBrowserNotificationsEnabled,
  } = useNotifications();

  return (
    <div>
      <h2 className="settings-section__title">Notifications</h2>

      {browserPermission === "default" && (
        <div className="notif-settings__permission-banner">
          <p className="notif-settings__permission-text">
            Enable browser notifications to get alerts for new activity even when the app is in the background.
          </p>
          <button
            type="button"
            className="notif-settings__permission-btn"
            onClick={() => void requestBrowserPermission()}
          >
            Enable
          </button>
        </div>
      )}

      {browserPermission === "denied" && (
        <div className="notif-settings__permission-denied">
          Browser notifications are blocked. To enable them, update the site permissions in your browser settings.
        </div>
      )}

      <div className="settings-section__group">
        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">Browser notifications</span>
            <p className="settings-section__hint">
              {browserPermission === "granted"
                ? "Show browser notifications when you receive new in-app notifications."
                : browserPermission === "denied"
                ? "Cannot be enabled — browser permission is blocked."
                : "Grant permission above to enable browser notifications."}
            </p>
          </div>
          <Toggle
            checked={browserNotificationsEnabled && browserPermission === "granted"}
            onChange={() => {
              if (browserPermission === "granted") {
                setBrowserNotificationsEnabled(!browserNotificationsEnabled);
              }
            }}
            label="Browser notifications enabled"
          />
        </div>

        <div className="settings-section__row">
          <div className="settings-section__meta">
            <span className="settings-section__label">In-app notifications</span>
            <p className="settings-section__hint">In-app notifications from your workspaces are always delivered via the notification bell in the header.</p>
          </div>
          <span style={{ fontSize: "12px", color: "var(--text-muted, #94a3b8)" }}>Always on</span>
        </div>
      </div>
    </div>
  );
}

// ── Section: Account ──────────────────────────────────────────────────────

function AccountSection({ onClose }: { onClose: () => void }) {
  const { user, logout } = useAuth();
  const router = useRouter();

  const initials = user?.email ? user.email.slice(0, 2).toUpperCase() : "?";

  async function handleSignOut() {
    await logout();
    onClose();
    router.push("/login");
  }

  return (
    <div>
      <h2 className="settings-section__title">Account</h2>

      <div className="account-section__avatar">{initials}</div>

      <div className="account-section__info">
        <div className="account-section__info-row">
          <span className="account-section__info-label">Email</span>
          <span className="account-section__info-value">{user?.email ?? "—"}</span>
        </div>
        <div className="account-section__info-row">
          <span className="account-section__info-label">User ID</span>
          <span className="account-section__info-value account-section__info-value--mono">
            {user?.userId ?? "—"}
          </span>
        </div>
      </div>

      <div className="account-section__divider" />

      <button
        type="button"
        className="account-section__signout-btn"
        onClick={() => void handleSignOut()}
      >
        Sign out
      </button>
    </div>
  );
}

// ── Nav definition ────────────────────────────────────────────────────────

type SettingsTab = "appearance" | "editor" | "requests" | "general" | "notifications" | "account";

const NAV_ITEMS: { id: SettingsTab; label: string; icon: () => React.ReactElement }[] = [
  { id: "appearance",    label: "Appearance",    icon: AppearanceIcon },
  { id: "editor",        label: "Editor",        icon: EditorIcon },
  { id: "requests",      label: "Requests",      icon: RequestsIcon },
  { id: "general",       label: "General",       icon: GeneralIcon },
  { id: "notifications", label: "Notifications", icon: NotificationsIcon },
  { id: "account",       label: "Account",       icon: AccountIcon },
];

// ── Reset confirmation dialog ─────────────────────────────────────────────

function ResetConfirmDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <div className="settings-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="reset-confirm-title">
      <div className="settings-confirm-dialog">
        <h3 id="reset-confirm-title">Reset all settings?</h3>
        <p>
          This restores appearance, editor, request, and general settings to their defaults.
          Your workspaces, collections, and authentication are not affected.
        </p>
        <div className="settings-confirm-dialog__actions">
          <button type="button" className="settings-confirm-dialog__confirm-btn" onClick={onConfirm}>
            Reset settings
          </button>
          <button type="button" className="settings-confirm-dialog__cancel-btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────

interface AppSettingsModalProps {
  onClose: () => void;
  initialTab?: SettingsTab;
}

export function AppSettingsModal({ onClose, initialTab = "appearance" }: AppSettingsModalProps) {
  const { resetSettings } = useWebSettings();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !showResetConfirm) {
        e.stopPropagation();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onClose, showResetConfirm]);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === overlayRef.current) onClose();
  }

  function handleReset() {
    resetSettings();
    setShowResetConfirm(false);
  }

  return (
    <>
      <div
        ref={overlayRef}
        className="app-settings-overlay"
        onClick={handleOverlayClick}
        aria-label="Settings"
      >
        <div className="app-settings" role="dialog" aria-modal="true" aria-label="Application settings">
          {/* Sidebar */}
          <aside className="app-settings__sidebar">
            <h1 className="app-settings__sidebar-title">Settings</h1>
            <nav className="app-settings__nav" aria-label="Settings sections">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={[
                    "app-settings__nav-item",
                    activeTab === id ? "app-settings__nav-item--active" : "",
                  ].filter(Boolean).join(" ")}
                  aria-current={activeTab === id ? "page" : undefined}
                  onClick={() => setActiveTab(id)}
                >
                  <span className="app-settings__nav-icon"><Icon /></span>
                  {label}
                </button>
              ))}
            </nav>

            <div className="app-settings__sidebar-footer">
              <button
                type="button"
                className="app-settings__reset-btn"
                onClick={() => setShowResetConfirm(true)}
              >
                Reset all settings…
              </button>
            </div>
          </aside>

          {/* Content */}
          <main className="app-settings__content">
            <button
              type="button"
              className="app-settings__close"
              onClick={onClose}
              aria-label="Close settings"
            >
              <CloseIcon />
            </button>

            {activeTab === "appearance"    && <AppearanceSection />}
            {activeTab === "editor"        && <EditorSection />}
            {activeTab === "requests"      && <RequestsSection />}
            {activeTab === "general"       && <GeneralSection onReset={() => setShowResetConfirm(true)} />}
            {activeTab === "notifications" && <NotificationsSection />}
            {activeTab === "account"       && <AccountSection onClose={onClose} />}
          </main>
        </div>
      </div>

      {showResetConfirm && (
        <ResetConfirmDialog
          onConfirm={handleReset}
          onCancel={() => setShowResetConfirm(false)}
        />
      )}
    </>
  );
}
