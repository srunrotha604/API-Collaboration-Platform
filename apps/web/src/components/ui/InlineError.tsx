import "./states.css";

interface InlineErrorProps {
  message: string;
  onDismiss?: () => void;
  className?: string;
}

export function InlineError({ message, onDismiss, className }: InlineErrorProps) {
  return (
    <div className={["apihub-inline-error", className].filter(Boolean).join(" ")} role="alert">
      <span className="apihub-inline-error__msg">{message}</span>
      {onDismiss && (
        <button
          type="button"
          className="apihub-inline-error__dismiss"
          onClick={onDismiss}
          aria-label="Dismiss error"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      )}
    </div>
  );
}
