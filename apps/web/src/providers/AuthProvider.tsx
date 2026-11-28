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
import { authSession, setUnauthorizedHandler, tokenManager } from "@/lib/api";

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
      setUser(null);
    });

    return () => {
      setUnauthorizedHandler(() => {});
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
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
    await authSession.logout();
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
