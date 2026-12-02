import { createApiClient, type LoginResponse } from "@apihub/api-client";

// ── Singleton storage key ──────────────────────────────────────────────────
const REFRESH_TOKEN_KEY = "apihub:refresh_token";

function readStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(REFRESH_TOKEN_KEY); } catch { return null; }
}

function writeStoredRefreshToken(token: string): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(REFRESH_TOKEN_KEY, token); } catch { /* ignore */ }
}

function removeStoredRefreshToken(): void {
  if (typeof window === "undefined") return;
  try { localStorage.removeItem(REFRESH_TOKEN_KEY); } catch { /* ignore */ }
}

// ── API client singleton ───────────────────────────────────────────────────

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

export const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5072",

  onTokensUpdated: async (tokens) => {
    writeStoredRefreshToken(tokens.refreshToken);
  },

  onUnauthorized: () => {
    unauthorizedHandler?.();
  },
});

// ── Session persistence helpers ────────────────────────────────────────────

/**
 * On page load, restore a previous session by exchanging the stored refresh
 * token for a new access token. Must be called before authSession.getCurrentUser().
 */
export async function initializeWebSession(): Promise<void> {
  const stored = readStoredRefreshToken();
  if (!stored) return;
  try {
    const tokens = await api.publicClient.post<LoginResponse>(
      "/api/v1/auth/refresh",
      { refreshToken: stored }
    );
    await api.tokenManager.setTokens(tokens);
  } catch {
    removeStoredRefreshToken();
  }
}

/** Remove the persisted refresh token on logout. */
export function clearWebSession(): void {
  removeStoredRefreshToken();
}

/** The current stored refresh token — needed to revoke the server session. */
export function getStoredRefreshToken(): string | null {
  return readStoredRefreshToken();
}

// ── Service exports ────────────────────────────────────────────────────────

export const publicApi = api.publicClient;
export const authenticatedApi = api.authenticatedClient;
export const authSession = api.authSession;
export const tokenManager = api.tokenManager;
export const workspaceService = api.workspaceService;
export const workspaceMemberService = api.workspaceMemberService;
export const workspaceInvitationService = api.workspaceInvitationService;
export const workspaceNotificationService = api.workspaceNotificationService;
export const collectionService = api.collectionService;
export const requestService = api.requestService;
export const requestExecutionService = api.requestExecutionService;
export const requestHistoryService = api.requestHistoryService;
export const collectionAnalyticsService = api.collectionAnalyticsService;
export const environmentService = api.environmentService;
export const environmentVariableService = api.environmentVariableService;
