import "./states.css";
import type { ReactNode } from "react";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  message?: string;
  action?: string;
  onAction?: () => void;
  secondaryAction?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  full?: boolean;
}

function InboxIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/>
      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>
    </svg>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
  onAction,
  secondaryAction,
  onSecondaryAction,
  compact = false,
  full = false,
}: EmptyStateProps) {
  const cls = [
    "apihub-state",
    compact ? "apihub-state--compact" : "",
    full ? "apihub-state--full" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={cls}>
      <div className="apihub-state__icon apihub-state__icon--empty">
        {icon ?? <InboxIcon />}
      </div>
      <h3 className="apihub-state__title">{title}</h3>
      {message && <p className="apihub-state__message">{message}</p>}
      {action && onAction && (
        <button type="button" className="apihub-state__action" onClick={onAction}>
          {action}
        </button>
      )}
      {secondaryAction && onSecondaryAction && (
        <button type="button" className="apihub-state__action apihub-state__action--secondary" onClick={onSecondaryAction}>
          {secondaryAction}
        </button>
      )}
    </div>
  );
}
