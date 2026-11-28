export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export type RefreshTokenCallback = (
  refreshToken: string
) => Promise<AuthTokenResponse>;

export type TokensUpdatedCallback = (
  tokens: AuthTokenResponse
) => Promise<void>;

export class TokenManager {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private expiresAt = 0;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(
    private readonly refreshCallback: RefreshTokenCallback,
    private readonly onTokensUpdated?: TokensUpdatedCallback
  ) {}

  async setTokens(tokens: AuthTokenResponse): Promise<void> {
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    this.expiresAt = Date.now() + tokens.expiresIn * 1000;

    await this.onTokensUpdated?.(tokens);
  }

  async getAccessToken(): Promise<string | null> {
    if (!this.accessToken) return null;

    if (Date.now() < this.expiresAt - 30_000) {
      return this.accessToken;
    }

    if (!this.refreshToken) {
      this.clear();
      return null;
    }

    if (!this.refreshPromise) {
      this.refreshPromise = this.refreshCallback(this.refreshToken)
        .then(async (tokens) => {
          await this.setTokens(tokens);
          return this.accessToken;
        })
        .catch((error) => {
          this.clear();
          throw error;
        })
        .finally(() => {
          this.refreshPromise = null;
        });
    }

    return this.refreshPromise;
  }

  clear(): void {
    this.accessToken = null;
    this.refreshToken = null;
    this.expiresAt = 0;
  }

  get isAuthenticated(): boolean {
    return this.accessToken !== null;
  }
}
