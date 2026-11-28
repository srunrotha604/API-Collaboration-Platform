"use client";

import { useRouter } from "next/navigation";
import { AuthForm, AuthNavigation } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  return (
    <>
      <AuthForm onSubmit={login} />

      <AuthNavigation
        currentPage="login"
        onNavigate={(page) => router.push(`/${page}`)}
      />
    </>
  );
}
