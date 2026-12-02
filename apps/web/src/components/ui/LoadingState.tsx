import "./states.css";

interface LoadingStateProps {
  message?: string;
  compact?: boolean;
  full?: boolean;
  size?: "sm" | "md" | "lg";
}

export function LoadingState({
  message,
  compact = false,
  full = false,
  size = "md",
}: LoadingStateProps) {
  const cls = [
    "apihub-state",
    compact ? "apihub-state--compact" : "",
    full ? "apihub-state--full" : "",
  ].filter(Boolean).join(" ");

  const spinnerCls = [
    "apihub-spinner",
    size === "sm" ? "apihub-spinner--sm" : size === "lg" ? "apihub-spinner--lg" : "",
  ].filter(Boolean).join(" ");

  return (
    <div className={cls} aria-live="polite" aria-label={message ?? "Loading…"}>
      <span className={spinnerCls} aria-hidden="true" />
      {message && <p className="apihub-state__message">{message}</p>}
    </div>
  );
}
