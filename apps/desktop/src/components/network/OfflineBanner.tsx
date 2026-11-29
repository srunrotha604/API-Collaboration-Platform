import "./OfflineBanner.css";
import { WifiOff } from "lucide-react";

interface Props {
  cachedAt: Date | null;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function OfflineBanner({ cachedAt }: Props) {
  return (
    <div className="offline-banner" role="status" aria-live="polite">
      <WifiOff size={14} className="offline-banner__icon" />
      <span className="offline-banner__text">
        <strong>Offline mode</strong>
        {cachedAt
          ? ` · Showing cached data from ${formatTime(cachedAt)}`
          : " · Showing cached data"}
      </span>
      <span className="offline-banner__note">Changes cannot be synchronized right now.</span>
    </div>
  );
}
