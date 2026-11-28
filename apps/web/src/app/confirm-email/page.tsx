"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ConfirmEmailForm } from "@apihub/ui";
import { api } from "@/lib/api";

function ConfirmEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";

  async function handleConfirm(emailVal: string, tokenVal: string) {
    await api.authService.confirmEmail({ email: emailVal, token: tokenVal });
  }

  return (
    <ConfirmEmailForm
      initialEmail={email}
      initialToken={token}
      onSubmit={handleConfirm}
    />
  );
}

export default function ConfirmEmailPage() {
  return (
    <Suspense>
      <ConfirmEmailContent />
    </Suspense>
  );
}
