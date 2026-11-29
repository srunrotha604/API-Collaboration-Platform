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
import type { NetworkStatus } from "../network/network.types";

interface NetworkContextValue {
  networkStatus: NetworkStatus;
}

const NetworkContext = createContext<NetworkContextValue | null>(null);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>(
    networkService.getStatus(),
  );
  const prevStatusRef = useRef<NetworkStatus>(networkService.getStatus());

  useEffect(() => {
    networkService.initialize();

    const unsub = networkService.onStatus((status) => {
      const wasOffline = prevStatusRef.current !== "online";
      prevStatusRef.current = status;
      setNetworkStatus(status);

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
    <NetworkContext.Provider value={{ networkStatus }}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextValue {
  const ctx = useContext(NetworkContext);
  if (!ctx) throw new Error("useNetwork must be used inside NetworkProvider");
  return ctx;
}
