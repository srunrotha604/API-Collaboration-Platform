"use client";

import { useRealtime, type ConnectionStatus } from "@/providers/RealtimeProvider";
import "./ConnectionStatusBar.css";

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connected: "Live",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  disconnected: "Disconnected",
};

export function ConnectionStatusBar() {
  const { connectionStatus } = useRealtime();

  if (connectionStatus === "connected") return null;

  return (
    <div className={`csb csb--${connectionStatus}`} role="status">
      <span className="csb__dot" />
      <span className="csb__label">{STATUS_LABEL[connectionStatus]}</span>
    </div>
  );
}

export function ConnectionStatusDot() {
  const { connectionStatus } = useRealtime();
  return (
    <span
      className={`csd csd--${connectionStatus}`}
      title={STATUS_LABEL[connectionStatus]}
      aria-label={`Connection: ${STATUS_LABEL[connectionStatus]}`}
    />
  );
}
