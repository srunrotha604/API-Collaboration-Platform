import "./states.css";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  full?: boolean;
}

function AlertCircleIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
    </svg>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message = "An error occurred. Please try again.",
  onRetry,
  retryLabel = "Try again",
  compact = false,
  full = false,
}: ErrorStateProps) {
  const cls = [
    "apihub-state",
    compact ? "apihub-state--compact" : "",
    full ? "apihub-state--full" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={cls} role="alert">
      <div className="apihub-state__icon apihub-state__icon--error">
        <AlertCircleIcon />
      </div>
      <h3 className="apihub-state__title">{title}</h3>
      {message && <p className="apihub-state__message">{message}</p>}
      {onRetry && (
        <button type="button" className="apihub-state__action" onClick={onRetry}>
          {retryLabel}
        </button>
      )}
    </div>
  );
}
