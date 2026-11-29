"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { RegisterForm, AuthNavigation } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";
import { api } from "@/lib/api";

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
    const response = await api.authService.register({ email, password, displayName });
    const params = new URLSearchParams({ email });
    if (response.confirmationToken) {
      params.set("token", response.confirmationToken);
    }
    router.push(`/confirm-email?${params.toString()}`);
  }

  return (
    <>
      <RegisterForm onSubmit={handleRegister} />

      <AuthNavigation
        currentPage="register"
        onNavigate={(page) => router.push(`/${page}`)}
      />
    </>
  );
}
