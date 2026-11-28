import { useState, type FormEvent } from "react";
import { Button } from "../button/Button";

export interface ResetPasswordFormProps {
  onSubmit: (
    email: string,
    token: string,
    newPassword: string
  ) => Promise<void>;
}

export function ResetPasswordForm({ onSubmit }: ResetPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setMessage("");
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      await onSubmit(email, token, newPassword);
      setMessage("Password reset successfully. You can now sign in.");
      setNewPassword("");
      setConfirmPassword("");
      setToken("");
    } catch {
      setError("Password reset failed. Check your details and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="apihub-auth">
      <form className="apihub-auth__form" onSubmit={handleSubmit}>
        <h1>Reset your password</h1>
        <p>Enter your recovery token and choose a new password.</p>

        <label htmlFor="reset-email">Email</label>
        <input
          id="reset-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <label htmlFor="reset-token">Recovery token</label>
        <input
          id="reset-token"
          value={token}
          onChange={(event) => setToken(event.target.value)}
          required
        />

        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />

        <label htmlFor="confirm-password">Confirm new password</label>
        <input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          minLength={8}
          required
        />

        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}

        <Button type="submit" disabled={loading}>
          {loading ? "Resetting..." : "Reset password"}
        </Button>
      </form>
    </main>
  );
}
