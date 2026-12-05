import type { ApiClient } from "../client";
import type {
  RegisterRequest,
  RegisterResponse,
  LoginRequest,
  LoginResponse,
  RefreshRequest,
  CurrentUser,
  ConfirmEmailRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
} from "./auth.types";

export class AuthService {
  constructor(private readonly api: ApiClient) {}

  register(data: RegisterRequest) {
    return this.api.post<RegisterResponse>(
      "/api/v1/auth/register",
      data
    );
  }

  login(data: LoginRequest) {
    return this.api.post<LoginResponse>(
      "/api/v1/auth/login",
      data
    );
  }

  refresh(data?: RefreshRequest) {
    return this.api.post<LoginResponse>(
      "/api/v1/auth/refresh",
      data ?? {}
    );
  }

  // data is optional for the web client which relies on the HttpOnly cookie.
  // Desktop clients pass { refreshToken } from the OS keychain.
  logout(data?: RefreshRequest) {
    return this.api.post<void>(
      "/api/v1/auth/logout",
      data ?? {}
    );
  }

  getCurrentUser() {
    return this.api.get<CurrentUser>(
      "/api/v1/auth/me"
    );
  }

  confirmEmail(data: ConfirmEmailRequest) {
    return this.api.post<void>(
      "/api/v1/auth/confirm-email",
      data
    );
  }

  forgotPassword(data: ForgotPasswordRequest) {
    return this.api.post<void>(
      "/api/v1/auth/forgot-password",
      data
    );
  }

  resetPassword(data: ResetPasswordRequest) {
    return this.api.post<void>(
      "/api/v1/auth/reset-password",
      data
    );
  }
}
