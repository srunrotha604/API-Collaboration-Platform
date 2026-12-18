import { useState } from "react";

import {
  AuthForm,
  RegisterForm,
  ConfirmEmailForm,
  ForgotPasswordForm,
  AuthNavigation,
  type AuthPage,
} from "@apihub/ui";

import "./DesktopAuthScreen.css";
import { useAuth } from "../../app/providers/AuthProvider";
import { api } from "../../lib/api";

interface DesktopAuthScreenProps {
  initialPage?: AuthPage;
  onBack?: () => void;
}

export function DesktopAuthScreen({
  initialPage = "login",
  onBack,
}: DesktopAuthScreenProps) {
  const [currentPage, setCurrentPage] = useState<AuthPage>(initialPage);
  const { login } = useAuth();

  return (
    <div className="auth-screen">
      {/* Left brand panel */}
      <div className="auth-screen__left">
        <div className="auth-screen__left-logo">
          <div className="auth-screen__left-logo-mark">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/>
              <path d="M2 17l10 5 10-5"/>
              <path d="M2 12l10 5 10-5"/>
            </svg>
          </div>
          <span>APIHub</span>
        </div>

        <div className="auth-screen__left-body">
          <h2 className="auth-screen__left-h2">
            Your team's API workspace
          </h2>
          <p className="auth-screen__left-p">
            Design, test, and collaborate on APIs — all in one place.
            Collections, environments, and full request history for every engineer.
          </p>

          <div className="auth-screen__features">
            {[
              "Shared collections & folders",
              "Environment variable management",
              "Team invitations & roles",
              "Full request history & replay",
            ].map((f) => (
              <div key={f} className="auth-screen__feature">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#6366f1"
                  strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                <span>{f}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="auth-screen__left-footer">
          © {new Date().getFullYear()} APIHub
        </p>
      </div>

      {/* Right form panel */}
      <div className="auth-screen__right">
        {onBack && (
          <button className="auth-screen__back" onClick={onBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6"/>
            </svg>
            Back to home
          </button>
        )}

        <div className="auth-screen__form-wrap">
          {currentPage === "login" && (
            <AuthForm
              onSubmit={(email, password) => login({ email, password })}
            />
          )}

          {currentPage === "register" && (
            <RegisterForm
              onSubmit={(email, password, displayName) =>
                api.authService.register({ email, password, displayName })
                  .then(() => undefined)
              }
            />
          )}

          {currentPage === "confirm-email" && (
            <ConfirmEmailForm
              onSubmit={(email, token) =>
                api.authService.confirmEmail({ email, token })
              }
            />
          )}

          {currentPage === "forgot-password" && (
            <ForgotPasswordForm
              onSubmit={(email) =>
                api.authService.forgotPassword({ email })
              }
            />
          )}

          {currentPage === "reset-password" && (
            <div className="auth-screen__reset-notice" role="status">
              <h2 className="auth-screen__reset-title">Reset your password</h2>
              <p className="auth-screen__reset-text">
                Check your email and open the password reset link in your browser
                to set a new password.
              </p>
              <button
                type="button"
                className="auth-screen__reset-link"
                onClick={() => setCurrentPage("login")}
              >
                Back to sign in
              </button>
            </div>
          )}

          <AuthNavigation
            currentPage={currentPage}
            onNavigate={setCurrentPage}
          />
        </div>
      </div>
    </div>
  );
}
