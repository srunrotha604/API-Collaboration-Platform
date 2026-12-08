"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ConfirmEmailForm } from "@apihub/ui";
import { api } from "@/lib/api";
import { extractErrorMessage } from "@/lib/errors";

function ConfirmEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";

  async function handleConfirm(emailVal: string, tokenVal: string) {
    try {
      await api.authService.confirmEmail({ email: emailVal, token: tokenVal });
    } catch (err) {
      throw new Error(extractErrorMessage(err));
    }
  }

  return (
    <ConfirmEmailForm
      initialEmail={email}
      initialToken={token}
      onSubmit={handleConfirm}
      onSignIn={() => router.push("/login")}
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
