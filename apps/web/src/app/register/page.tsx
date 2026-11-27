"use client";

import { RegisterForm } from "@apihub/ui";
import { api } from "@/lib/api";

export default function RegisterPage() {
  async function handleRegister(
    email: string,
    password: string,
    displayName: string
  ) {
    await api.authService.register({
      email,
      password,
      displayName,
    });
  }

  return <RegisterForm onSubmit={handleRegister} />;
}
