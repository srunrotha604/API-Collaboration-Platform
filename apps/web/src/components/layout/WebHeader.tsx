"use client";

import { useState } from "react";
import "./WebHeader.css";
import { useRouter } from "next/navigation";
import { useTheme } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";
import { useRealtime } from "@/providers/RealtimeProvider";
import { useWebSettings } from "@/providers/WebSettingsProvider";
import { ConnectionStatusDot } from "@/components/sync/ConnectionStatusBar";
import { NotificationBell } from "@/features/notifications/NotificationPanel";
import { AppSettingsModal } from "@/features/app-settings/AppSettingsModal";

function SunIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/>
      <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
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

function SettingsGearIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
}

export function WebHeader() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const { updateSettings } = useWebSettings();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { onlineUsers } = useRealtime();

  const initials = user?.email ? user.email.slice(0, 2).toUpperCase() : "?";

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  // Show up to 4 presence avatars, excluding the current user.
  const others = onlineUsers.filter((u) => u.userId !== user?.userId);
  const visibleOthers = others.slice(0, 4);
  const hiddenCount = others.length - visibleOthers.length;

  return (
    <div className="apihub-header">
      <div className="apihub-header__left">
        <span className="apihub-header__title">API Development Workspace</span>
        <ConnectionStatusDot />
      </div>

      <div className="apihub-header__right">
        {visibleOthers.length > 0 && (
          <div className="apihub-header__presence" aria-label="Online members">
            {visibleOthers.map((u) => (
              <div
                key={u.userId}
                className="apihub-header__presence-avatar"
                title={u.displayName || u.email}
              >
                {(u.displayName || u.email).slice(0, 2).toUpperCase()}
              </div>
            ))}
            {hiddenCount > 0 && (
              <div
                className="apihub-header__presence-avatar apihub-header__presence-avatar--more"
                title={`${hiddenCount} more online`}
              >
                +{hiddenCount}
              </div>
            )}
          </div>
        )}

        <NotificationBell />

        <button
          type="button"
          className="apihub-header__theme-toggle"
          onClick={() => {
            const next = resolvedTheme === "dark" ? "light" : "dark";
            setTheme(next);
            updateSettings({ appearance: { theme: next } });
          }}
          aria-label={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        >
          {resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>

        <button
          type="button"
          className="apihub-header__theme-toggle"
          onClick={() => setSettingsOpen(true)}
          aria-label="Open application settings"
        >
          <SettingsGearIcon />
        </button>

        <div className="apihub-header__user">
          <div className="apihub-header__avatar">{initials}</div>
          <span className="apihub-header__email">{user?.email}</span>
        </div>

        <button type="button" className="apihub-header__signout" onClick={() => void handleLogout()}>
          Sign out
        </button>
      </div>

      {settingsOpen && <AppSettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
