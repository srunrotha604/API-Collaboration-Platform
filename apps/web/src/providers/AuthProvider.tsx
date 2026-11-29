"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type { CurrentUser } from "@apihub/api-client";
import { AuthLoading } from "@apihub/ui";
import {
  api,
  authSession,
  setUnauthorizedHandler,
  tokenManager,
  initializeWebSession,
  clearWebSession,
  getStoredRefreshToken,
} from "@/lib/api";

interface AuthContextValue {
  user: CurrentUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      tokenManager.clear();
      clearWebSession();
      setUser(null);
      // Full navigation clears all in-memory state and signals why the user
      // was redirected. Using replace avoids a back-button loop to the expired session.
      window.location.replace("/login?session=expired");
    });

    return () => {
      setUnauthorizedHandler(() => {});
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        // Restore tokens from localStorage before checking session.
        // Without this, the in-memory TokenManager has no tokens after a
        // page refresh and getCurrentUser() returns null immediately.
        await initializeWebSession();

        const currentUser = await authSession.getCurrentUser();

        if (!cancelled) {
          setUser(currentUser);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      cancelled = true;
    };
  }, []);

  async function login(email: string, password: string) {
    const currentUser = await authSession.login({ email, password });
    setUser(currentUser);
  }

  async function logout() {
    // Revoke the server session before clearing local state.
    const refreshToken = getStoredRefreshToken();
    if (refreshToken) {
      try {
        await api.authService.logout({ refreshToken });
      } catch {
        // Always clear local state even if the server call fails.
      }
    }

    authSession.clearSession();
    clearWebSession();
    setUser(null);
  }

  if (loading) {
    return <AuthLoading />;
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
