import { useState, type FormEvent } from "react";
import { Button } from "../button/Button";

export interface RegisterFormProps {
  onSubmit: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<void>;
}

export function RegisterForm({ onSubmit }: RegisterFormProps) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await onSubmit(email, password, displayName);
    } catch {
      setError("Unable to create your account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="apihub-auth">
      <form className="apihub-auth__form" onSubmit={handleSubmit}>
        <h1>Create your APIHub account</h1>
        <p>Get started with your team API workspace.</p>

        <label htmlFor="apihub-display-name">Display name</label>
        <input
          id="apihub-display-name"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          autoComplete="name"
          required
        />

        <label htmlFor="apihub-register-email">Email</label>
        <input
          id="apihub-register-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="apihub-register-password">Password</label>
        <input
          id="apihub-register-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />

        {error && <p role="alert">{error}</p>}

        <Button type="submit" disabled={loading}>
          {loading ? "Creating account..." : "Create account"}
        </Button>
      </form>
    </main>
  );
}
