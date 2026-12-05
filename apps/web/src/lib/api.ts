import { createApiClient, type LoginResponse } from "@apihub/api-client";

// ── API client singleton ───────────────────────────────────────────────────

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

export const api = createApiClient({
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5072",

  // The refresh token is stored in an HttpOnly cookie set by the server.
  // Nothing to persist client-side — this callback is intentionally a no-op.
  onTokensUpdated: async (_tokens) => {
    // No-op: the server manages the refresh-token cookie.
  },

  onUnauthorized: () => {
    unauthorizedHandler?.();
  },
});

// ── Session persistence helpers ────────────────────────────────────────────

/**
 * On page load, restore a previous session by calling the refresh endpoint.
 * The browser automatically includes the HttpOnly refresh-token cookie — no
 * token value is read or stored in JavaScript.
 */
export async function initializeWebSession(): Promise<void> {
  try {
    const tokens = await api.publicClient.post<LoginResponse>(
      "/api/v1/auth/refresh",
      {}   // no body — server reads the refresh token from the HttpOnly cookie
    );
    await api.tokenManager.setTokens(tokens);
  } catch {
    // No active session — user will need to log in.
  }
}

/** No-op kept for call-site compatibility. Cookie is cleared by the server logout endpoint. */
export function clearWebSession(): void {
  // The refresh-token cookie is HttpOnly and cannot be cleared from JavaScript.
  // The server clears it via Set-Cookie on the logout endpoint.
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
