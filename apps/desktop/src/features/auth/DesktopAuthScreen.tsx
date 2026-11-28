import { useState } from "react";

import {
  AuthForm,
  RegisterForm,
  ConfirmEmailForm,
  ForgotPasswordForm,
  ResetPasswordForm,
  AuthNavigation,
  type AuthPage,
} from "@apihub/ui";

import { useAuth } from "../../app/providers/AuthProvider";
import { api } from "../../lib/api";

export function DesktopAuthScreen() {
  const [currentPage, setCurrentPage] = useState<AuthPage>("login");
  const { login } = useAuth();

  return (
    <div>
      {currentPage === "login" && (
        <AuthForm
          onSubmit={(email, password) => login({ email, password })}
        />
      )}

      {currentPage === "register" && (
        <RegisterForm
          onSubmit={(email, password, displayName) =>
            api.authService.register({
              email,
              password,
              displayName,
            }).then(() => undefined)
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
        <ResetPasswordForm
          onSubmit={(email, token, newPassword) =>
            api.authService.resetPassword({
              email,
              token,
              newPassword,
            })
          }
        />
      )}

      <AuthNavigation
        currentPage={currentPage}
        onNavigate={setCurrentPage}
      />
    </div>
  );
}
