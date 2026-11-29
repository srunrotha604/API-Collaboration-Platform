import "./NetworkStatusIndicator.css";
import { useNetwork } from "../../contexts/NetworkContext";
import { networkService } from "../../network/network.service";

export function NetworkStatusIndicator() {
  const { networkStatus } = useNetwork();

  if (networkStatus === "online") return null;

  const label =
    networkStatus === "offline"
      ? "No internet connection"
      : networkStatus === "server-unavailable"
        ? "APIHub server unavailable"
        : "Checking connection…";

  return (
    <div
      className={`network-banner network-banner--${networkStatus}`}
      role="status"
      aria-live="polite"
    >
      <span className="network-banner__dot" />
      <span className="network-banner__label">{label}</span>
      {networkStatus === "server-unavailable" && (
        <button
          type="button"
          className="network-banner__retry"
          onClick={() => void networkService.check()}
        >
          Retry
        </button>
      )}
    </div>
  );
}
