import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { CurrentUser, LoginRequest } from "@apihub/api-client";
import { setUnauthorizedHandler, tokenManager } from "../../lib/api";
import {
  desktopLogin,
  desktopLogout,
  restoreDesktopSession,
} from "../../lib/desktop-auth";
import { notificationConnection } from "../../notifications/notification-connection";

const HUB_URL = `${import.meta.env.VITE_API_URL ?? "http://localhost:8080"}/hubs/workspaces`;

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  handleAuthenticationFailure: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const currentUser = await restoreDesktopSession();

        if (!cancelled) {
          setUser(currentUser);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenManager.clear();
      setUser(null);
    });

    return () => {
      setUnauthorizedHandler(() => {});
    };
  }, []);

  useEffect(() => {
    if (user) {
      void notificationConnection.start(HUB_URL);
    } else {
      void notificationConnection.stop();
    }
  }, [user]);

  const login = useCallback(async (credentials: LoginRequest) => {
    const currentUser = await desktopLogin(credentials);
    setUser(currentUser);
  }, []);

  const logout = useCallback(async () => {
    try {
      await desktopLogout();
    } finally {
      setUser(null);
    }
  }, []);

  const handleAuthenticationFailure = useCallback(() => {
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: user !== null,
        login,
        logout,
        handleAuthenticationFailure,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }

  return context;
}
