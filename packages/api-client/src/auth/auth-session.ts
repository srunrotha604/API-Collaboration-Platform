import type { AuthService } from "./auth.service";
import type { LoginRequest, CurrentUser } from "./auth.types";
import { TokenManager } from "./token-manager";

export class AuthSession {
  private currentUser: CurrentUser | null = null;

  constructor(
    private readonly authService: AuthService,
    private readonly tokenManager: TokenManager
  ) {}

  async login(data: LoginRequest): Promise<CurrentUser> {
    const tokens = await this.authService.login(data);

    this.tokenManager.setTokens(tokens);

    const user = await this.authService.getCurrentUser();

    this.currentUser = user;

    return user;
  }

  async getCurrentUser(): Promise<CurrentUser | null> {
    if (!this.tokenManager.isAuthenticated) {
      return null;
    }

    try {
      const user = await this.authService.getCurrentUser();

      this.currentUser = user;

      return user;
    } catch {
      this.clearSession();
      return null;
    }
  }

  async logout(): Promise<void> {
    this.tokenManager.clear();
    this.currentUser = null;
  }

  clearSession(): void {
    this.tokenManager.clear();
    this.currentUser = null;
  }

  get user(): CurrentUser | null {
    return this.currentUser;
  }

  get isAuthenticated(): boolean {
    return this.tokenManager.isAuthenticated;
  }
}
