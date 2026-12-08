"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RegisterForm } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";
import { extractErrorMessage } from "@/lib/errors";

export default function RegisterPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (user) router.replace("/workspaces");
  }, [user, router]);

  if (user) return null;

  async function handleRegister(
    email: string,
    password: string,
    displayName: string
  ) {
    try {
      const response = await api.authService.register({ email, password, displayName });
      const params = new URLSearchParams({ email });
      if (response.confirmationToken) {
        params.set("token", response.confirmationToken);
      }
      router.push(`/confirm-email?${params.toString()}`);
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  }

  return (
    <RegisterForm
      onSubmit={handleRegister}
      onSignIn={() => router.push("/login")}
    />
  );
}
