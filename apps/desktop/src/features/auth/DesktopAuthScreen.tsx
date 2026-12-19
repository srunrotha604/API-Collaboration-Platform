import { useState } from "react";

import {
  LoginForm,
  RegisterForm,
  ConfirmEmailForm,
  ForgotPasswordForm,
  type AuthPage,
} from "@apihub/ui";
import { ApiError, extractApiError } from "@apihub/api-client";

import "./DesktopAuthScreen.css";
import { useAuth } from "../../app/providers/AuthProvider";
import { api } from "../../lib/api";

interface DesktopAuthScreenProps {
  initialPage?: AuthPage;
  onBack?: () => void;
}

/** fetch() rejects with a TypeError when the server can't be reached at all. */
function toMessage(err: unknown): string {
  if (err instanceof TypeError) {
    return "Can't reach the APIHub server. Check your internet connection and try again.";
  }
  return extractApiError(err);
}

/**
 * Renders the same shared auth screens as the web app (apps/web/src/app/login,
 * register, confirm-email, forgot-password), with the same props and flow.
 * Password reset happens in the browser via the emailed link, so a
 * "reset-password" start page falls back to the forgot-password form.
 */
export function DesktopAuthScreen({
  initialPage = "login",
  onBack,
}: DesktopAuthScreenProps) {
  const [page, setPage] = useState<AuthPage>(
    initialPage === "reset-password" ? "forgot-password" : initialPage,
  );
  const [confirm, setConfirm] = useState({ email: "", token: "" });
  const { login } = useAuth();

  async function handleLogin(email: string, password: string) {
    try {
      await login({ email, password });
    } catch (err) {
      throw new Error(
        err instanceof ApiError && err.status === 401
          ? "Invalid email or password."
          : toMessage(err),
      );
    }
  }

  async function handleRegister(email: string, password: string, displayName: string) {
    try {
      const response = await api.authService.register({ email, password, displayName });
      setConfirm({ email, token: response.confirmationToken ?? "" });
      setPage("confirm-email");
    } catch (err) {
      throw new Error(toMessage(err));
    }
  }

  async function handleConfirm(email: string, token: string) {
    try {
      await api.authService.confirmEmail({ email, token });
    } catch (err) {
      throw new Error(toMessage(err));
    }
  }

  async function handleForgotPassword(email: string) {
    try {
      await api.authService.forgotPassword({ email });
    } catch (err) {
      throw new Error(toMessage(err));
    }
  }

  const toLogin = () => setPage("login");

  return (
    <div className="desktop-auth">
      {onBack && (
        <button type="button" className="desktop-auth__back" onClick={onBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
          Back to home
        </button>
      )}

      {page === "login" && (
        <LoginForm
          onSubmit={handleLogin}
          onCreateAccount={() => setPage("register")}
          onForgotPassword={() => setPage("forgot-password")}
        />
      )}

      {page === "register" && (
        <RegisterForm onSubmit={handleRegister} onSignIn={toLogin} />
      )}

      {page === "confirm-email" && (
        <ConfirmEmailForm
          initialEmail={confirm.email}
          initialToken={confirm.token}
          onSubmit={handleConfirm}
          onSignIn={toLogin}
        />
      )}

      {page === "forgot-password" && (
        <ForgotPasswordForm onSubmit={handleForgotPassword} onSignIn={toLogin} />
      )}
    </div>
  );
}
