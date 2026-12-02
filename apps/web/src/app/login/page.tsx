"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthForm, AuthNavigation } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, login } = useAuth();

  const redirectTo = searchParams.get("redirect") ?? "/workspaces";
  // Reject protocol-relative URLs like //evil.com that start with "/" but
  // navigate off-origin when followed by a second slash.
  const safeRedirect = /^\/(?!\/)/.test(redirectTo) ? redirectTo : "/workspaces";
  const sessionExpired = searchParams.get("session") === "expired";

  useEffect(() => {
    if (user) router.replace(safeRedirect);
  }, [user, router, safeRedirect]);

  if (user) return null;

  async function handleLogin(email: string, password: string) {
    await login(email, password);
    router.push(safeRedirect);
  }

  return (
    <>
      {sessionExpired && (
        <div
          role="alert"
          style={{
            position: "fixed",
            top: "16px",
            left: "50%",
            transform: "translateX(-50%)",
            background: "#fef3c7",
            color: "#92400e",
            border: "1px solid #f59e0b",
            borderRadius: "8px",
            padding: "10px 16px",
            fontSize: "14px",
            fontWeight: 500,
            zIndex: 100,
            whiteSpace: "nowrap",
            maxWidth: "calc(100vw - 32px)",
            textAlign: "center",
          }}
        >
          Your session has expired. Please sign in again.
        </div>
      )}

      <AuthForm onSubmit={handleLogin} />

      <AuthNavigation
        currentPage="login"
        onNavigate={(page) => router.push(`/${page}`)}
      />
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
