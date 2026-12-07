"use client";

import { useRouter } from "next/navigation";
import { ForgotPasswordForm } from "@apihub/ui";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const router = useRouter();

  async function handleForgotPassword(email: string) {
    await api.authService.forgotPassword({ email });
  }

  return (
    <ForgotPasswordForm
      onSubmit={handleForgotPassword}
      onSignIn={() => router.push("/login")}
    />
  );
}
