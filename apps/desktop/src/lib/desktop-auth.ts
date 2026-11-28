import type { CurrentUser, LoginRequest } from "@apihub/api-client";

import { api, authenticatedApi, tokenManager } from "./api";
import {
  getRefreshToken,
  deleteRefreshToken,
} from "./secure-storage";

export async function desktopLogin(
  credentials: LoginRequest
): Promise<CurrentUser> {
  try {
    const tokens = await api.authService.login(credentials);

    await tokenManager.setTokens(tokens);

    return await authenticatedApi.get<CurrentUser>(
      "/api/v1/auth/me"
    );
  } catch (error) {
    tokenManager.clear();
    await deleteRefreshToken();
    throw error;
  }
}

let restorationPromise: Promise<CurrentUser | null> | null = null;

export function restoreDesktopSession(): Promise<CurrentUser | null> {
  if (!restorationPromise) {
    restorationPromise = restoreDesktopSessionInternal().finally(() => {
      restorationPromise = null;
    });
  }

  return restorationPromise;
}

async function restoreDesktopSessionInternal(): Promise<CurrentUser | null> {
  try {
    const refreshToken = await getRefreshToken();

    if (!refreshToken) {
      return null;
    }

    const tokens = await api.authService.refresh({ refreshToken });

    // This also saves the newly rotated refresh token to Keychain.
    await tokenManager.setTokens(tokens);

    return await authenticatedApi.get<CurrentUser>(
      "/api/v1/auth/me"
    );
  } catch {
    tokenManager.clear();

    try {
      await deleteRefreshToken();
    } catch {
      // Ignore cleanup errors.
    }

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
