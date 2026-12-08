"use client";

import { useState, type FormEvent } from "react";
import "./ForgotPasswordForm.css";

export interface ForgotPasswordFormProps {
  onSubmit: (email: string) => Promise<void>;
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

function TimerIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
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

function CheckCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
      <polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  );
}

export function ForgotPasswordForm({ onSubmit, onSignIn }: ForgotPasswordFormProps) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit(email);
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fp-root">
      {/* ── Left panel ── */}
      <div className="fp-left">
        <header className="fp-left__header">
          <div className="fp-brand">
            <div className="fp-brand__icon"><LogoIcon /></div>
            APIHub
          </div>
          <span className="fp-signin-hint">
            Remembered your password?{" "}
            <button type="button" className="fp-signin-link" onClick={onSignIn}>
              Sign in
            </button>
          </span>
        </header>

        <div className="fp-left__body">
          {sent ? (
            <div className="fp-success">
              <div className="fp-success__icon"><CheckCircleIcon /></div>
              <h1 className="fp-heading">Check your inbox</h1>
              <p className="fp-sub">
                If an account exists for <strong>{email}</strong>, recovery
                instructions have been sent. The link expires in 15 minutes.
              </p>
              <button type="button" className="fp-submit" onClick={onSignIn}>
                Back to sign in
              </button>
            </div>
          ) : (
            <>
              <h1 className="fp-heading">Forgot your password?</h1>
              <p className="fp-sub">
                Enter your account email to request password recovery.
              </p>

              <form className="fp-form" onSubmit={(e) => void handleSubmit(e)}>
                <div className="fp-field">
                  <label htmlFor="fp-email">Email</label>
                  <div className="fp-input-wrap">
                    <span className="fp-input-icon"><MailIcon /></span>
                    <input
                      id="fp-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="alex@acme-api.dev"
                      autoComplete="email"
                      required
                    />
                  </div>
                </div>

                {error && <p role="alert" className="fp-error">{error}</p>}

                <button type="submit" className="fp-submit" disabled={loading}>
                  {loading ? "Sending…" : "Reset password"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="fp-right">
        <div className="fp-preview">
          <span className="fp-preview__eyebrow">Account Recovery</span>
          <h2 className="fp-preview__heading">
            Secure token-based<br />password reset
          </h2>

          <div className="fp-terminal">
            <div className="fp-terminal__bar">
              <span className="fp-terminal__path">
                <span className="fp-terminal__dot" />
                auth/forgot-password
              </span>
              <span className="fp-terminal__badge">202 Accepted</span>
            </div>
            <pre className="fp-terminal__code">
              <span className="fp-code-method">POST</span>
              <span className="fp-code-url"> /v1/auth/forgot-password</span>{"\n"}
              <span className="fp-code-punct">{"{"}</span>{"\n"}
              {"  "}<span className="fp-code-key">"email"</span>
              <span className="fp-code-punct">: </span>
              <span className="fp-code-str">"alex@acme-api.dev"</span>
              <span className="fp-code-punct">,</span>{"\n"}
              {"  "}<span className="fp-code-key">"tokenTtl"</span>
              <span className="fp-code-punct">: </span>
              <span className="fp-code-str">"15m"</span>
              <span className="fp-code-punct">,</span>{"\n"}
              {"  "}<span className="fp-code-key">"singleUse"</span>
              <span className="fp-code-punct">: </span>
              <span className="fp-code-bool">true</span>{"\n"}
              <span className="fp-code-punct">{"}"}</span>
            </pre>
          </div>

          <ul className="fp-features">
            <li className="fp-feature">
              <div className="fp-feature__icon"><TimerIcon /></div>
              <div className="fp-feature__text">
                <h4>15-minute single-use links</h4>
                <p>Recovery tokens expire automatically and invalidate after one use.</p>
              </div>
            </li>
            <li className="fp-feature">
              <div className="fp-feature__icon"><ShieldIcon /></div>
              <div className="fp-feature__text">
                <h4>Workspace keys stay intact</h4>
                <p>Resetting your password never disrupts active team API keys.</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
