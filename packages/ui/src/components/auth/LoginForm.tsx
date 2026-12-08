"use client";

import { useState, type FormEvent } from "react";
import "./LoginForm.css";

export interface LoginFormProps {
  onSubmit: (email: string, password: string) => Promise<void>;
  onCreateAccount?: () => void;
  onForgotPassword?: () => void;
  sessionExpired?: boolean;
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

function ClockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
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

function GitBranchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/>
      <circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>
    </svg>
  );
}

export function LoginForm({
  onSubmit,
  onCreateAccount,
  onForgotPassword,
  sessionExpired = false,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Check your credentials and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="lgn-root">
      {/* ── Left panel ── */}
      <div className="lgn-left">
        <header className="lgn-left__header">
          <div className="lgn-brand">
            <div className="lgn-brand__icon"><LogoIcon /></div>
            APIHub
          </div>
          <span className="lgn-register-hint">
            New to APIHub?{" "}
            <button type="button" className="lgn-register-link" onClick={onCreateAccount}>
              Create account
            </button>
          </span>
        </header>

        <div className="lgn-left__body">
          {sessionExpired && !alertDismissed && (
            <div className="lgn-alert" role="alert">
              <span className="lgn-alert__icon"><ClockIcon /></span>
              <span className="lgn-alert__msg">
                Your session has expired. Please sign in again.
              </span>
              <button
                type="button"
                className="lgn-alert__close"
                aria-label="Dismiss"
                onClick={() => setAlertDismissed(true)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          )}

          <h1 className="lgn-heading">Sign in to APIHub</h1>
          <p className="lgn-sub">Access your team API workspace.</p>

          <form className="lgn-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="lgn-field">
              <label htmlFor="lgn-email">Email</label>
              <div className="lgn-input-wrap">
                <span className="lgn-input-icon"><MailIcon /></span>
                <input
                  id="lgn-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@acme-api.dev"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="lgn-field">
              <div className="lgn-label-row">
                <label htmlFor="lgn-password">Password</label>
                <button
                  type="button"
                  className="lgn-forgot-link"
                  onClick={onForgotPassword}
                >
                  Forgot password?
                </button>
              </div>
              <div className="lgn-input-wrap">
                <span className="lgn-input-icon"><LockIcon /></span>
                <input
                  id="lgn-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="lgn-has-toggle"
                  required
                />
                <button
                  type="button"
                  className="lgn-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
            </div>

            {error && <p role="alert" className="lgn-error">{error}</p>}

            <button type="submit" className="lgn-submit" disabled={loading}>
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="lgn-right">
        <div className="lgn-preview">
          <span className="lgn-preview__eyebrow">Workspace Status</span>
          <h2 className="lgn-preview__heading">
            Pick up right where<br />your team left off
          </h2>

          <div className="lgn-terminal">
            <div className="lgn-terminal__bar">
              <span className="lgn-terminal__path">
                <span className="lgn-terminal__dot" />
                /workspaces
              </span>
              <span className="lgn-terminal__badge">200 OK</span>
            </div>
            <div className="lgn-terminal__tabs">
              <span className="lgn-terminal__tab lgn-terminal__tab--active">auth/login</span>
              <span className="lgn-terminal__tab">workspaces</span>
            </div>
            <pre className="lgn-terminal__code">
              <span className="lgn-code-method">POST</span>
              <span className="lgn-code-url"> /v1/auth/login</span>{"\n"}
              <span className="lgn-code-punct">{"{"}</span>{"\n"}
              {"  "}<span className="lgn-code-key">"email"</span>
              <span className="lgn-code-punct">: </span>
              <span className="lgn-code-str">"alex@acme-api.dev"</span>
              <span className="lgn-code-punct">,</span>{"\n"}
              {"  "}<span className="lgn-code-key">"redirect"</span>
              <span className="lgn-code-punct">: </span>
              <span className="lgn-code-str">"/workspaces"</span>
              <span className="lgn-code-punct">,</span>{"\n"}
              {"  "}<span className="lgn-code-key">"mfa"</span>
              <span className="lgn-code-punct">: </span>
              <span className="lgn-code-str">"verified"</span>{"\n"}
              <span className="lgn-code-punct">{"}"}</span>
            </pre>
          </div>

          <ul className="lgn-features">
            <li className="lgn-feature">
              <div className="lgn-feature__icon"><ShieldIcon /></div>
              <div className="lgn-feature__text">
                <h4>Origin-safe session redirects</h4>
                <p>Returns you directly to your active workspace after re-authentication.</p>
              </div>
            </li>
            <li className="lgn-feature">
              <div className="lgn-feature__icon"><GitBranchIcon /></div>
              <div className="lgn-feature__text">
                <h4>Live schema diff stream</h4>
                <p>Review pull-request contract checks the moment you sign in.</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
