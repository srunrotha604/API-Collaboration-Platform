import { useState, type FormEvent } from "react";
import { Button } from "../button/Button";

export interface ForgotPasswordFormProps {
  onSubmit: (email: string) => Promise<void>;
}

export function ForgotPasswordForm({
  onSubmit,
}: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      await onSubmit(email);

      setMessage(
        "If an eligible account exists, password recovery instructions will be sent."
      );
    } catch {
      setError("Unable to process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="apihub-auth">
      <form className="apihub-auth__form" onSubmit={handleSubmit}>
        <h1>Forgot your password?</h1>
        <p>Enter your account email to request password recovery.</p>

        <label htmlFor="forgot-password-email">Email</label>
        <input
          id="forgot-password-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}

        <Button type="submit" disabled={loading}>
          {loading ? "Sending..." : "Reset password"}
        </Button>
      </form>
    </main>
  );
}
