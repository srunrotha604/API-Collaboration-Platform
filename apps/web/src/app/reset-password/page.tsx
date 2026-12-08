"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ResetPasswordForm } from "@apihub/ui";
import { api } from "@/lib/api";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";

  async function handleReset(
    emailArg: string,
    tokenArg: string,
    newPassword: string
  ) {
    await api.authService.resetPassword({
      email: emailArg,
      token: tokenArg,
      newPassword,
    });
  }

  return (
    <ResetPasswordForm
      email={email}
      token={token}
      onSubmit={handleReset}
      onSuccess={() => router.push("/login")}
    />
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordContent />
    </Suspense>
  );
}
