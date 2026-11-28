"use client";

import { ForgotPasswordForm } from "@apihub/ui";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  async function handleForgotPassword(email: string) {
    await api.authService.forgotPassword({ email });
  }

  return <ForgotPasswordForm onSubmit={handleForgotPassword} />;
}
