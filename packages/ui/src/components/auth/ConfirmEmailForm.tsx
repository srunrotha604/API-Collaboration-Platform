"use client";

import { useState, type FormEvent } from "react";
import "./ConfirmEmailForm.css";

export interface ConfirmEmailFormProps {
  onSubmit: (email: string, token: string) => Promise<void>;
  initialEmail?: string;
  initialToken?: string;
  onSignIn?: () => void;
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

function KeyIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>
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

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function ShieldCheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      <polyline points="9 12 11 14 15 10"/>
    </svg>
  );
}

function GitCommitIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4"/>
      <line x1="1.05" y1="12" x2="7" y2="12"/>
      <line x1="17.01" y1="12" x2="22.96" y2="12"/>
    </svg>
  );
}

export function ConfirmEmailForm({
  onSubmit,
  initialEmail = "",
  initialToken = "",
  onSignIn,
}: ConfirmEmailFormProps) {
  const [email, setEmail] = useState(initialEmail);
  const [token, setToken] = useState(initialToken);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const emailLocked = initialEmail !== "";
  const tokenLocked = initialToken !== "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit(email, token);
      setSuccess(true);
      setTimeout(() => onSignIn?.(), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Email confirmation failed. Check your details and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="cnf-root">
      {/* ── Left panel ── */}
      <div className="cnf-left">
        <header className="cnf-left__header">
          <div className="cnf-brand">
            <div className="cnf-brand__icon"><LogoIcon /></div>
            APIHub
          </div>
          <span className="cnf-signin-hint">
            Already confirmed?{" "}
            <button type="button" className="cnf-signin-link" onClick={onSignIn}>
              Sign in
            </button>
          </span>
        </header>

        <div className="cnf-left__body">
          <h1 className="cnf-heading">Confirm your email</h1>
          <p className="cnf-sub">Enter the confirmation details from your email.</p>

          <form className="cnf-form" onSubmit={(e) => void handleSubmit(e)} noValidate>
            {/* Email */}
            <div className="cnf-field">
              <label>Email</label>
              {emailLocked ? (
                <div className="cnf-locked-row">
                  <MailIcon />
                  <span>{email}</span>
                  <LockSmallIcon />
                </div>
              ) : (
                <div className="cnf-input-wrap">
                  <span className="cnf-input-icon"><MailIcon /></span>
                  <input
                    id="cnf-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@acme-api.dev"
                    autoComplete="email"
                    required
                  />
                </div>
              )}
            </div>

            {/* Token */}
            <div className="cnf-field">
              <label>Confirmation token</label>
              {tokenLocked ? (
                <div className="cnf-locked-row">
                  <KeyIcon />
                  <span>{token}</span>
                  <LockSmallIcon />
                </div>
              ) : (
                <div className="cnf-input-wrap">
                  <span className="cnf-input-icon"><KeyIcon /></span>
                  <input
                    id="cnf-token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Paste token from your email"
                    required
                  />
                </div>
              )}
            </div>

            {success && (
              <div className="cnf-success" role="status">
                <div className="cnf-success__row">
                  <CheckIcon />
                  <span>Your email has been confirmed. Redirecting to sign in…</span>
                </div>
                <button type="button" className="cnf-success__signin" onClick={onSignIn}>
                  Go to sign in
                </button>
              </div>
            )}

            {error && <p role="alert" className="cnf-error">{error}</p>}

            {!success && (
              <button type="submit" className="cnf-submit" disabled={loading}>
                {loading ? "Confirming…" : "Confirm email"}
              </button>
            )}
          </form>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="cnf-right">
        <div className="cnf-preview">
          <span className="cnf-preview__eyebrow">Email Verification</span>
          <h2 className="cnf-preview__heading">
            Activate your team<br />API workspace
          </h2>

          <div className="cnf-terminal">
            <div className="cnf-terminal__bar">
              <span className="cnf-terminal__path">
                <span className="cnf-terminal__dot" />
                auth/confirm-email
              </span>
              <span className="cnf-terminal__badge">200 OK</span>
            </div>
            <div className="cnf-terminal__tabs">
              <span className="cnf-terminal__tab cnf-terminal__tab--active">auth/confirm-email</span>
            </div>
            <pre className="cnf-terminal__code">
              <span className="cnf-code-method">POST</span>
              <span className="cnf-code-url"> /v1/auth/confirm-email</span>{"\n"}
              <span className="cnf-code-punct">{"{"}</span>{"\n"}
              {"  "}<span className="cnf-code-key">"email"</span>
              <span className="cnf-code-punct">: </span>
              <span className="cnf-code-str">"alex@acme-api.dev"</span>
              <span className="cnf-code-punct">,</span>{"\n"}
              {"  "}<span className="cnf-code-key">"token"</span>
              <span className="cnf-code-punct">: </span>
              <span className="cnf-code-str">"ahub_cnf_4a2c8e1f"</span>
              <span className="cnf-code-punct">,</span>{"\n"}
              {"  "}<span className="cnf-code-key">"verified"</span>
              <span className="cnf-code-punct">: </span>
              <span className="cnf-code-bool">true</span>{"\n"}
              <span className="cnf-code-punct">{"}"}</span>
            </pre>
          </div>

          <ul className="cnf-features">
            <li className="cnf-feature">
              <div className="cnf-feature__icon"><ShieldCheckIcon /></div>
              <div className="cnf-feature__text">
                <h4>One-step account activation</h4>
                <p>Unlocks workspace creation, team invites, and API key provisioning.</p>
              </div>
            </li>
            <li className="cnf-feature">
              <div className="cnf-feature__icon"><GitCommitIcon /></div>
              <div className="cnf-feature__text">
                <h4>Verified commit attribution</h4>
                <p>Ensures schema changes and audit logs tie to confirmed team emails.</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
