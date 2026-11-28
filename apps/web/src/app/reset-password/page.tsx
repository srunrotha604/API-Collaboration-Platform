"use client";

import { ResetPasswordForm } from "@apihub/ui";
import { api } from "@/lib/api";

export default function ResetPasswordPage() {
  async function handleReset(
    email: string,
    token: string,
    newPassword: string
  ) {
    await api.authService.resetPassword({
      email,
      token,
      newPassword,
    });
  }

  return <ResetPasswordForm onSubmit={handleReset} />;
}
