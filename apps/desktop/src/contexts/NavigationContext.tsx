import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { NavigationDestination } from "../navigation/navigation.types";
import { destinationsEqual } from "../navigation/navigation.config";

interface NavigationContextValue {
  currentDestination: NavigationDestination;
  navigate: (destination: NavigationDestination) => void;
  goBack: () => void;
  canGoBack: boolean;
}

const NavigationContext = createContext<NavigationContextValue | undefined>(undefined);

const INITIAL: NavigationDestination = { type: "workspace-overview" };

interface Props {
  children: ReactNode;
  workspaceId: string | null;
}

export function NavigationProvider({ children, workspaceId }: Props) {
  const [history, setHistory] = useState<NavigationDestination[]>([INITIAL]);

  // Reset to workspace-overview whenever the active workspace changes,
  // but stay on app-settings so Settings remains accessible across workspaces.
  useEffect(() => {
    setHistory((prev) => {
      const current = prev[prev.length - 1];
      if (current.type === "app-settings") return prev;
      return [INITIAL];
    });
  }, [workspaceId]);

  const navigate = useCallback((destination: NavigationDestination) => {
    setHistory((prev) => {
      const current = prev[prev.length - 1];
      if (destinationsEqual(current, destination)) return prev;
      return [...prev, destination];
    });
  }, []);

  const goBack = useCallback(() => {
    setHistory((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);

  const currentDestination = history[history.length - 1];
  const canGoBack = history.length > 1;

  return (
    <NavigationContext.Provider value={{ currentDestination, navigate, goBack, canGoBack }}>
      {children}
    </NavigationContext.Provider>
  );
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error("useNavigation must be used inside NavigationProvider");
  return ctx;
}
