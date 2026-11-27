"use client";

import { AuthForm } from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";

export default function LoginPage() {
  const { login } = useAuth();

  return <AuthForm onSubmit={login} />;
}
