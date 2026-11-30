"use client";

import "./NotificationPanel.css";
import { useEffect, useRef, useState } from "react";
import { useNotifications } from "@/providers/NotificationProvider";
import type { WorkspaceNotificationItem } from "@apihub/api-client";

// ── Icons ──────────────────────────────────────────────────────────────────

function BellIcon({ hasUnread }: { hasUnread: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={hasUnread ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

// ── Relative time ──────────────────────────────────────────────────────────

function relativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(isoString).toLocaleDateString();
}

// ── Notification row ───────────────────────────────────────────────────────

function NotificationRow({ item, onMarkRead }: { item: WorkspaceNotificationItem; onMarkRead: (id: string) => void }) {
  return (
    <div
      className={`notif-row${item.isRead ? " notif-row--read" : ""}`}
      onClick={() => { if (!item.isRead) onMarkRead(item.id); }}
      role={item.isRead ? undefined : "button"}
      tabIndex={item.isRead ? undefined : 0}
      onKeyDown={(e) => { if (!item.isRead && (e.key === "Enter" || e.key === " ")) onMarkRead(item.id); }}
      title={item.isRead ? undefined : "Click to mark as read"}
    >
      {!item.isRead && <span className="notif-row__dot" aria-hidden="true" />}
      <div className="notif-row__body">
        <p className="notif-row__message">{item.message}</p>
        <div className="notif-row__meta">
          {item.resourceType && (
            <span className="notif-row__resource">{item.resourceType}</span>
          )}
          <span className="notif-row__time">{relativeTime(item.createdAt)}</span>
        </div>
      </div>
    </div>
  );
}

// ── Browser permission banner ──────────────────────────────────────────────

function BrowserPermissionBanner() {
  const {
    browserPermission,
    browserNotificationsEnabled,
    requestBrowserPermission,
    setBrowserNotificationsEnabled,
  } = useNotifications();

  if (browserPermission === "unsupported") return null;
  if (browserPermission === "denied") return null;

  if (browserPermission === "default") {
    return (
      <div className="notif-banner notif-banner--prompt">
        <span>Get browser notifications?</span>
        <button className="notif-banner__btn" onClick={() => void requestBrowserPermission()}>
          Enable
        </button>
      </div>
    );
  }

  // permission === "granted"
  return (
    <div className="notif-banner">
      <span>Browser notifications</span>
      <button
        className={`notif-banner__toggle${browserNotificationsEnabled ? " notif-banner__toggle--on" : ""}`}
        onClick={() => setBrowserNotificationsEnabled(!browserNotificationsEnabled)}
        aria-pressed={browserNotificationsEnabled}
      >
        {browserNotificationsEnabled ? "On" : "Off"}
      </button>
    </div>
  );
}

// ── Main bell + panel ──────────────────────────────────────────────────────

export function NotificationBell() {
  const {
    notifications,
    unreadCount,
    loading,
    error,
    markAsRead,
    markAllAsRead,
    reload,
  } = useNotifications();

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close panel on outside click.
  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="notif-bell-container" ref={containerRef}>
      <button
        className={`notif-bell-btn${open ? " notif-bell-btn--active" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <BellIcon hasUnread={unreadCount > 0} />
        {unreadCount > 0 && (
          <span className="notif-bell-badge" aria-hidden="true">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="notif-panel"
          role="dialog"
          aria-label="Notifications"
        >
          {/* Header */}
          <div className="notif-panel__header">
            <span className="notif-panel__title">Notifications</span>
            <div className="notif-panel__header-actions">
              {unreadCount > 0 && (
                <button
                  className="notif-panel__action-btn"
                  onClick={() => void markAllAsRead()}
                  title="Mark all as read"
                >
                  <CheckIcon />
                  <span>Mark all read</span>
                </button>
              )}
              <button
                className="notif-panel__action-btn"
                onClick={reload}
                title="Reload notifications"
                disabled={loading}
              >
                <RefreshIcon />
              </button>
            </div>
          </div>

          {/* Browser permission banner */}
          <BrowserPermissionBanner />

          {/* Body */}
          <div className="notif-panel__body">
            {loading && (
              <div className="notif-panel__state">Loading…</div>
            )}
            {!loading && error && (
              <div className="notif-panel__state notif-panel__state--error">{error}</div>
            )}
            {!loading && !error && notifications.length === 0 && (
              <div className="notif-panel__state notif-panel__state--empty">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.3 }}>
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span>No notifications</span>
              </div>
            )}
            {!loading && notifications.length > 0 && (
              <div className="notif-list">
                {notifications.map((n) => (
                  <NotificationRow
                    key={n.id}
                    item={n}
                    onMarkRead={(id) => void markAsRead(id)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
