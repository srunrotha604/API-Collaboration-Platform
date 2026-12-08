"use client";

import { useState, type FormEvent } from "react";
import "./ResetPasswordForm.css";

export interface ResetPasswordFormProps {
  email: string;
  token: string;
  onSubmit: (email: string, token: string, newPassword: string) => Promise<void>;
  onSignIn?: () => void;
  onSuccess?: () => void;
}

function LogoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2L2 7l10 5 10-5-10-5z"/>
      <path d="M2 17l10 5 10-5"/>
      <path d="M2 12l10 5 10-5"/>
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
      <polyline points="22,6 12,13 2,6"/>
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  );
}

function LockSmallIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  );
}

function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
    </svg>
  );
}

export function ResetPasswordForm({ email, token, onSubmit, onSignIn, onSuccess }: ResetPasswordFormProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const passwordsMatch = confirmPassword === "" || newPassword === confirmPassword;
  const isInvalidLink = !email || !token;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await onSubmit(email, token, newPassword);
      setSuccess("Password reset successfully. Redirecting to sign in…");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => onSuccess?.(), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password reset failed. The link may have expired — request a new one.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rsp-root">
      {/* ── Left panel ── */}
      <div className="rsp-left">
        <header className="rsp-left__header">
          <div className="rsp-brand">
            <div className="rsp-brand__icon"><LogoIcon /></div>
            APIHub
          </div>
          <span className="rsp-signin-hint">
            Remembered your password?{" "}
            <button type="button" className="rsp-signin-link" onClick={onSignIn}>
              Sign in
            </button>
          </span>
        </header>

        {isInvalidLink ? (
          <div className="rsp-invalid">
            <div className="rsp-invalid__icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <h2 className="rsp-invalid__title">Invalid reset link</h2>
            <p className="rsp-invalid__desc">
              This link is missing required information. Please request a new password reset email.
            </p>
            <a href="/forgot-password" className="rsp-invalid__link">Request new link</a>
          </div>
        ) : (
          <div className="rsp-left__body">
            <h1 className="rsp-heading">Reset your password</h1>
            <p className="rsp-sub">Choose a new password for your account.</p>

            <form className="rsp-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
              {/* Email — read-only */}
              <div className="rsp-field">
                <label>Email</label>
                <div className="rsp-email-display">
                  <MailIcon />
                  <span>{email}</span>
                  <LockSmallIcon />
                </div>
              </div>

              {/* New password */}
              <div className="rsp-field">
                <div className="rsp-label-row">
                  <label htmlFor="rsp-new-password">New password</label>
                  <span className={`rsp-char-count${newPassword.length >= 8 ? " rsp-char-count--ok" : ""}`}>
                    {newPassword.length}/8+ chars
                  </span>
                </div>
                <div className="rsp-input-wrap">
                  <span className="rsp-input-icon"><LockIcon /></span>
                  <input
                    id="rsp-new-password"
                    type={showNew ? "text" : "password"}
                    className="rsp-has-toggle"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="rsp-eye-btn"
                    onClick={() => setShowNew((s) => !s)}
                    aria-label={showNew ? "Hide password" : "Show password"}
                  >
                    <EyeIcon open={showNew} />
                  </button>
                </div>
              </div>

              {/* Confirm password */}
              <div className="rsp-field">
                <label htmlFor="rsp-confirm-password">Confirm new password</label>
                <div className={`rsp-input-wrap${confirmPassword && !passwordsMatch ? " rsp-input-wrap--error" : ""}`}>
                  <span className="rsp-input-icon"><RefreshIcon /></span>
                  <input
                    id="rsp-confirm-password"
                    type={showConfirm ? "text" : "password"}
                    className="rsp-has-toggle"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="rsp-eye-btn"
                    onClick={() => setShowConfirm((s) => !s)}
                    aria-label={showConfirm ? "Hide password" : "Show password"}
                  >
                    <EyeIcon open={showConfirm} />
                  </button>
                </div>
                {confirmPassword && !passwordsMatch && (
                  <span className="rsp-field-error">Passwords do not match</span>
                )}
              </div>

              {success && (
                <p className="rsp-success" role="status">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                    strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12"/>
                  </svg>
                  {success}
                </p>
              )}

              {error && <p role="alert" className="rsp-error">{error}</p>}

              <button
                type="submit"
                className="rsp-submit"
                disabled={loading || !passwordsMatch}
              >
                {loading ? "Resetting…" : "Reset password"}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* ── Right panel ── */}
      <div className="rsp-right">
        <div className="rsp-preview">
          <span className="rsp-preview__eyebrow">Credential Update</span>
          <h2 className="rsp-preview__heading">
            Verify token and<br />rotate password
          </h2>

          <div className="rsp-terminal">
            <div className="rsp-terminal__bar">
              <span className="rsp-terminal__path">
                <span className="rsp-terminal__dot" />
                auth/reset-password
              </span>
              <span className="rsp-terminal__badge">200 OK</span>
            </div>
            <div className="rsp-terminal__tabs">
              <span className="rsp-terminal__tab rsp-terminal__tab--active">auth/reset-password</span>
            </div>
            <pre className="rsp-terminal__code">
              <span className="rsp-code-method">POST</span>
              <span className="rsp-code-url"> /v1/auth/reset-password</span>{"\n"}
              <span className="rsp-code-punct">{"{"}</span>{"\n"}
              {"  "}<span className="rsp-code-key">"email"</span>
              <span className="rsp-code-punct">: </span>
              <span className="rsp-code-str">"alex@acme-api.dev"</span>
              <span className="rsp-code-punct">,</span>{"\n"}
              {"  "}<span className="rsp-code-key">"token"</span>
              <span className="rsp-code-punct">: </span>
              <span className="rsp-code-str">"ahub_rst_9f8e7d6c"</span>
              <span className="rsp-code-punct">,</span>{"\n"}
              {"  "}<span className="rsp-code-key">"minLength"</span>
              <span className="rsp-code-punct">: </span>
              <span className="rsp-code-str">8</span>{"\n"}
              <span className="rsp-code-punct">{"}"}</span>
            </pre>
          </div>

          <ul className="rsp-features">
            <li className="rsp-feature">
              <div className="rsp-feature__icon"><ShieldIcon /></div>
              <div className="rsp-feature__text">
                <h4>Active sessions revoked</h4>
                <p>Older browser sessions are invalidated as soon as your password updates.</p>
              </div>
            </li>
            <li className="rsp-feature">
              <div className="rsp-feature__icon"><KeyIcon /></div>
              <div className="rsp-feature__text">
                <h4>Workspace keys stay active</h4>
                <p>Production API tokens continue serving requests without interruption.</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
