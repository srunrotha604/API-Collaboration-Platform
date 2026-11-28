import { AuthForm } from "@apihub/ui";
import { useAuth } from "../../app/providers/AuthProvider";

export function LoginPage() {
  const { login } = useAuth();

  return (
    <AuthForm
      onSubmit={(email, password) => login({ email, password })}
    />
  );
}
