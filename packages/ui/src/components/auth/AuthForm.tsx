import { useState, type FormEvent } from "react";
import { Button } from "../button/Button";
import "./AuthForm.css";

export interface AuthFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  title?: string;
  description?: string;
}

export function AuthForm({
  onSubmit,
  title = "Welcome to APIHub",
  description = "Sign in to continue to your workspace.",
}: AuthFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      await onSubmit(email, password);
    } catch {
      setError("Unable to sign in. Check your credentials and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="apihub-auth">
      <form className="apihub-auth__form" onSubmit={handleSubmit}>
        <h1>{title}</h1>
        <p>{description}</p>

        <label htmlFor="apihub-email">Email</label>
        <input
          id="apihub-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="username"
          required
        />

        <label htmlFor="apihub-password">Password</label>
        <input
          id="apihub-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          required
        />

        {error && <p role="alert">{error}</p>}

        <Button type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
