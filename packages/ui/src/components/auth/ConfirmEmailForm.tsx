import { useState, type FormEvent } from "react";
import { Button } from "../button/Button";

export interface ConfirmEmailFormProps {
  onSubmit: (email: string, token: string) => Promise<void>;
  initialEmail?: string;
  initialToken?: string;
}

export function ConfirmEmailForm({ onSubmit, initialEmail = "", initialToken = "" }: ConfirmEmailFormProps) {
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState(initialToken);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      await onSubmit(email, token);
      setMessage("Your email has been confirmed. You can now sign in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email confirmation failed. Check your details and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="apihub-auth">
      <form className="apihub-auth__form" onSubmit={handleSubmit}>
        <h1>Confirm your email</h1>
        <p>Enter the confirmation details from your email.</p>

        <label htmlFor="confirm-email">Email</label>
        <input
          id="confirm-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="confirm-token">Confirmation token</label>
        <input
          id="confirm-token"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          required
        />

        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}

        <Button type="submit" disabled={loading}>
          {loading ? "Confirming..." : "Confirm email"}
        </Button>
      </form>
    </main>
  );
}
