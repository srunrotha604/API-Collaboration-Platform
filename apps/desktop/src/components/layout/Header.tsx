import "./Header.css";
import { useEffect, useState } from "react";
import { useAuth } from "../../app/providers/AuthProvider";
import { useSettings } from "../../contexts/SettingsContext";
import { useNotifications } from "../../contexts/NotificationContext";
import { useNavigation } from "../../contexts/NavigationContext";
import { useWorkspaceSync } from "../../contexts/WorkspaceSyncContext";
import { WorkspacePresence } from "../collaboration/WorkspacePresence";
import { NetworkStatusIndicator } from "../network/NetworkStatusIndicator";
import { updateService, type UpdateStatus } from "../../services/app/update.service";
import type { SyncStatus } from "../../collaboration/sync.types";

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/>
      <line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/>
      <line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  );
}

function UpdateIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="23 4 23 10 17 10"/>
      <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
    </svg>
  );
}

function ConnectionDot({ status }: { status: SyncStatus }) {
  const label =
    status === "synced"
      ? "In sync"
      : status === "syncing"
        ? "Syncing…"
        : status === "reconnecting"
          ? "Reconnecting…"
          : "Disconnected";

  return (
    <span
      className={`apihub-header__conn-dot apihub-header__conn-dot--${status}`}
      title={label}
      aria-label={label}
    />
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const { settings, updateSettings } = useSettings();
  const { unreadCount } = useNotifications();
  const { syncStatus } = useWorkspaceSync();
  const { navigate } = useNavigation();

  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>(
    updateService.getUpdateStatus(),
  );
  useEffect(() => updateService.onStatusChange(setUpdateStatus), []);

  const showUpdateBadge =
    updateStatus === "available" ||
    updateStatus === "ready" ||
    updateStatus === "error";

  const theme = settings.appearance.theme;
  // For the toggle icon, resolve what the user currently sees.
  const isDark =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  const initials = user?.email
    ? user.email.slice(0, 2).toUpperCase()
    : "?";

  return (
    <div className="apihub-header">
      <NetworkStatusIndicator />
      <div className="apihub-header__row">
      <div className="apihub-header__left">
        <span className="apihub-header__title">API Development Workspace</span>
        <WorkspacePresence />
      </div>

      <div className="apihub-header__right">
        <ConnectionDot status={syncStatus} />

        {unreadCount > 0 && (
          <span className="apihub-header__notif-badge" aria-label={`${unreadCount} unread notifications`}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}

        {showUpdateBadge && (
          <button
            className={`apihub-header__update-badge${updateStatus === "error" ? " apihub-header__update-badge--error" : ""}`}
            onClick={() => navigate({ type: "app-settings", section: "updates" })}
            title={updateStatus === "error" ? "Update check failed — click for details" : updateStatus === "ready" ? "Update ready to install" : "Update available"}
            aria-label={updateStatus === "error" ? "Update check failed" : "App update available"}
          >
            <UpdateIcon />
            {updateStatus === "ready" ? "Restart to update" : updateStatus === "error" ? "Update error" : "Update available"}
          </button>
        )}

        <button
          className="apihub-header__theme-toggle"
          onClick={() =>
            updateSettings({
              appearance: { theme: isDark ? "light" : "dark" },
            })
          }
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>

        <div className="apihub-header__user">
          <div className="apihub-header__avatar">{initials}</div>
          <span className="apihub-header__email">{user?.email}</span>
        </div>

        <button className="apihub-header__signout" onClick={() => void logout()}>
          Sign out
        </button>
      </div>
      </div>
    </div>
  );
}
