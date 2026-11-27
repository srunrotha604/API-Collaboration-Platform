import type { CurrentUser, LoginRequest } from "@apihub/api-client";

import { api, authenticatedApi, tokenManager } from "./api";
import {
  saveRefreshToken,
  getRefreshToken,
  deleteRefreshToken,
} from "./secure-storage";

export async function desktopLogin(
  credentials: LoginRequest
): Promise<CurrentUser> {
  const tokens = await api.authService.login(credentials);

  tokenManager.setTokens(tokens);

  await saveRefreshToken(tokens.refreshToken);

  try {
    return await authenticatedApi.get<CurrentUser>(
      "/api/v1/auth/me"
    );
  } catch (error) {
    tokenManager.clear();
    await deleteRefreshToken();
    throw error;
  }
}

export async function restoreDesktopSession(): Promise<CurrentUser | null> {
  const refreshToken = await getRefreshToken();

  if (!refreshToken) {
    return null;
  }

  try {
    const tokens = await api.authService.refresh({ refreshToken });

    tokenManager.setTokens(tokens);

    await saveRefreshToken(tokens.refreshToken);

    return await authenticatedApi.get<CurrentUser>(
      "/api/v1/auth/me"
    );
  } catch {
    tokenManager.clear();
    await deleteRefreshToken();

    return null;
  }
}

export async function desktopLogout(): Promise<void> {
  const refreshToken = await getRefreshToken();

  try {
    if (refreshToken) {
      await api.authService.logout({ refreshToken });
    }
  } finally {
    tokenManager.clear();
    await deleteRefreshToken();
  }
}
