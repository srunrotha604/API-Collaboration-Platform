"use client";

import { useRouter } from "next/navigation";
import { AuthForm, AuthNavigation } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  async function handleLogin(email: string, password: string) {
    await login(email, password);
    router.push("/workspaces");
  }

  return (
    <>
      <AuthForm onSubmit={handleLogin} />

      <AuthNavigation
        currentPage="login"
        onNavigate={(page) => router.push(`/${page}`)}
      />
    </>
  );
}
