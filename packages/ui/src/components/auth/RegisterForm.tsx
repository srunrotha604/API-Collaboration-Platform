"use client";

import { useState, type FormEvent } from "react";
import "./RegisterForm.css";

export interface RegisterFormProps {
  onSubmit: (email: string, password: string, displayName: string) => Promise<void>;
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

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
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

function CodeBracketsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>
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

function BoxIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="21 16 21 8 12 3 3 8 3 16 12 21 21 16"/>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
      <line x1="12" y1="22.08" x2="12" y2="12"/>
    </svg>
  );
}

function PasswordStrength({ password }: { password: string }) {
  const len = password.length;
  const hasLetters = /[a-zA-Z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);

  let strength = 0;
  if (len >= 8) strength++;
  if (len >= 8 && (hasLetters || hasNumbers)) strength++;
  if (len >= 8 && hasLetters && hasNumbers) strength++;
  if (hasSpecial && strength < 3) strength = Math.min(3, strength + 1);

  const barColor = strength === 1 ? "#ef4444" : strength === 2 ? "#f59e0b" : "#22c55e";
  const label = ["", "Weak", "Fair", "Strong"][strength] ?? "";

  return (
    <div className="reg-strength">
      <div className="reg-strength__bars">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="reg-strength__bar"
            style={{ background: i <= strength ? barColor : "#e2e8f0" }}
          />
        ))}
      </div>
      {password && <span className="reg-strength__label">{label}</span>}
    </div>
  );
}

export function RegisterForm({ onSubmit, onSignIn }: RegisterFormProps) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit(email, password, displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create your account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="reg-root">
      {/* ── Left panel ── */}
      <div className="reg-left">
        <header className="reg-left__header">
          <div className="reg-brand">
            <div className="reg-brand__icon"><LogoIcon /></div>
            APIHub
          </div>
          <span className="reg-signin-hint">
            Already have an account?{" "}
            <button type="button" className="reg-signin-link" onClick={onSignIn}>
              Sign in
            </button>
          </span>
        </header>

        <div className="reg-left__body">
          <h1 className="reg-heading">
            Create your<br />APIHub account
          </h1>
          <p className="reg-sub">Get started with your team API workspace.</p>

          {/* <button type="button" className="reg-google-btn">
            <GoogleIcon />
            Google
          </button>

          <div className="reg-divider"><span>Or continue with email</span></div> */}

          <form className="reg-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="reg-field">
              <label htmlFor="reg-display-name">Display name</label>
              <input
                id="reg-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Rivera"
                autoComplete="name"
                required
              />
              <span className="reg-hint">Used for workspace attribution and commit logs.</span>
            </div>

            <div className="reg-field">
              <label htmlFor="reg-email">Email</label>
              <div className="reg-input-wrap">
                <span className="reg-input-icon"><MailIcon /></span>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@acme-api.dev"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="reg-field">
              <div className="reg-label-row">
                <label htmlFor="reg-password">Password</label>
                <span className="reg-char-count">{password.length}/8+ chars</span>
              </div>
              <div className="reg-input-wrap">
                <span className="reg-input-icon"><LockIcon /></span>
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete="new-password"
                  minLength={8}
                  className="reg-has-toggle"
                  required
                />
                <button
                  type="button"
                  className="reg-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <EyeIcon open={showPassword} />
                </button>
              </div>
              <PasswordStrength password={password} />
              <span className="reg-hint">
                At least 8 characters. Mix letters and numbers for stronger security.
              </span>
            </div>

            {error && <p role="alert" className="reg-error">{error}</p>}

            <button type="submit" className="reg-submit" disabled={loading}>
              {loading ? "Creating account…" : "Create account"}
            </button>
          </form>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="reg-right">
        <div className="reg-preview">
          <span className="reg-preview__eyebrow">Live Workspace Preview</span>
          <h2 className="reg-preview__heading">
            Ready for your team<br />from request one
          </h2>

          <div className="reg-terminal">
            <div className="reg-terminal__bar">
              <span className="reg-terminal__path">
                <span className="reg-terminal__dot" />
                team/acme-api
              </span>
              <span className="reg-terminal__badge">201 Created</span>
            </div>
            <div className="reg-terminal__tabs">
              <span className="reg-terminal__tab reg-terminal__tab--active">register</span>
              <span className="reg-terminal__tab">api-keys</span>
              <span className="reg-terminal__tab">openapi.yaml</span>
            </div>
            <pre className="reg-terminal__code">{
              /* syntax-coloured via spans below */
              null
            }
              <span className="reg-code-method">POST</span>
              <span className="reg-code-url"> /v1/workspaces/register</span>{"\n"}
              <span className="reg-code-punct">{"{"}</span>{"\n"}
              {"  "}<span className="reg-code-key">"displayName"</span>
              <span className="reg-code-punct">: </span>
              <span className="reg-code-str">"Alex Rivera"</span>
              <span className="reg-code-punct">,</span>{"\n"}
              {"  "}<span className="reg-code-key">"email"</span>
              <span className="reg-code-punct">: </span>
              <span className="reg-code-str">"alex@acme-api.dev"</span>
              <span className="reg-code-punct">,</span>{"\n"}
              {"  "}<span className="reg-code-key">"role"</span>
              <span className="reg-code-punct">: </span>
              <span className="reg-code-str">"workspace_owner"</span>
              <span className="reg-code-punct">,</span>{"\n"}
              {"  "}<span className="reg-code-key">"spec"</span>
              <span className="reg-code-punct">: </span>
              <span className="reg-code-str">"openapi-3.1"</span>{"\n"}
              <span className="reg-code-punct">{"}"}</span>
            </pre>
          </div>

          <ul className="reg-features">
            <li className="reg-feature">
              <div className="reg-feature__icon"><CodeBracketsIcon /></div>
              <div className="reg-feature__text">
                <h4>Shared OpenAPI 3.1 contracts</h4>
                <p>Catch breaking schema diffs in pull requests before deploy.</p>
              </div>
            </li>
            <li className="reg-feature">
              <div className="reg-feature__icon"><KeyIcon /></div>
              <div className="reg-feature__text">
                <h4>Scoped team API keys</h4>
                <p>Issue per-environment tokens with instant revocation.</p>
              </div>
            </li>
            <li className="reg-feature">
              <div className="reg-feature__icon"><BoxIcon /></div>
              <div className="reg-feature__text">
                <h4>Instant mock endpoints</h4>
                <p>Every new workspace spins up a live sandbox URL.</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
