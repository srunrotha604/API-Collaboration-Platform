"use client";

import { useRouter } from "next/navigation";
import { ForgotPasswordForm } from "@apihub/ui";
import { api } from "@/lib/api";
import { extractErrorMessage } from "@/lib/errors";

export default function ForgotPasswordPage() {
  const router = useRouter();

  async function handleForgotPassword(email: string) {
    try {
      await api.authService.forgotPassword({ email });
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  }

  return (
    <ForgotPasswordForm
      onSubmit={handleForgotPassword}
      onSignIn={() => router.push("/login")}
    />
  );
}
