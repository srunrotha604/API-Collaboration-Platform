"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LoginForm } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";
import { extractErrorMessage, isApiErrorStatus } from "@/lib/errors";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login } = useAuth();

  const redirectTo = searchParams.get("redirect") ?? "/workspaces";
  const safeRedirect = /^\/(?!\/)/.test(redirectTo) ? redirectTo : "/workspaces";
  const sessionExpired = searchParams.get("session") === "expired";

  useEffect(() => {
    if (user) router.replace(safeRedirect);
  }, [user, router, safeRedirect]);

  if (user) return null;

  async function handleLogin(email: string, password: string) {
    try {
      await login(email, password);
      router.push(safeRedirect);
    } catch (err) {
      const msg = isApiErrorStatus(err, 401)
        ? "Invalid email or password."
        : extractErrorMessage(err);
      throw new Error(msg);
    }
  }

  return (
    <LoginForm
      onSubmit={handleLogin}
      onCreateAccount={() => router.push("/register")}
      onForgotPassword={() => router.push("/forgot-password")}
      sessionExpired={sessionExpired}
    />
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
