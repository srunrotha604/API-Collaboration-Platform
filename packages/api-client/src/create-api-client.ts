import { ApiClient } from "./client";
import { AuthService } from "./auth/auth.service";
import { AuthSession } from "./auth/auth-session";
import { TokenManager } from "./auth/token-manager";

export function createApiClient(baseUrl: string) {
  const publicClient = new ApiClient({
    baseUrl,
  });

  const authService = new AuthService(publicClient);

  const tokenManager = new TokenManager(async (refreshToken) => {
    return publicClient.post("/api/v1/auth/refresh", {
      refreshToken,
    });
  });

  const authenticatedClient = new ApiClient({
    baseUrl,
    getAccessToken: () => tokenManager.getAccessToken(),
  });

  const authenticatedAuthService = new AuthService(authenticatedClient);

  const authSession = new AuthSession(
    authenticatedAuthService,
    tokenManager
  );

  return {
    publicClient,
    authenticatedClient,
    authService,
    authSession,
    tokenManager,
  };
}
