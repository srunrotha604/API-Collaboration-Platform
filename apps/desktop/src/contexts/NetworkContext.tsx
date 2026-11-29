import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { networkService } from "../network/network.service";
import { notificationConnection } from "../notifications/notification-connection";
import type { NetworkStatus, ApplicationConnectivityMode } from "../network/network.types";

interface NetworkContextValue {
  networkStatus: NetworkStatus;
  connectivityMode: ApplicationConnectivityMode;
}

function deriveMode(status: NetworkStatus, prev: ApplicationConnectivityMode): ApplicationConnectivityMode {
  if (status === "online") return "online";
  if (status === "checking") return prev;
  return "offline-readonly";
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const initialStatus = networkService.getStatus();
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(initialStatus);
  const [connectivityMode, setConnectivityMode] = useState<ApplicationConnectivityMode>(
    deriveMode(initialStatus, "online"),
  );
  const prevStatusRef = useRef<NetworkStatus>(initialStatus);
  const prevModeRef = useRef<ApplicationConnectivityMode>(deriveMode(initialStatus, "online"));

  useEffect(() => {
    networkService.initialize();

    const unsub = networkService.onStatus((status) => {
      const wasOffline = prevStatusRef.current !== "online";
      prevStatusRef.current = status;
      setNetworkStatus(status);

      const newMode = deriveMode(status, prevModeRef.current);
      if (newMode !== prevModeRef.current) {
        prevModeRef.current = newMode;
        setConnectivityMode(newMode);
      }

      // Network recovered — restart SignalR if it gave up
      if (status === "online" && wasOffline) {
        const connStatus = notificationConnection.getStatus();
        if (connStatus === "disconnected") {
          void notificationConnection.restart();
        }
      }
    });

    return () => {
      unsub();
      networkService.destroy();
    };
  }, []);

  return (
    <NetworkContext.Provider value={{ networkStatus, connectivityMode }}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error("useNetwork must be used inside NetworkProvider");
  return ctx;
}
