import { createApiClient } from "@apihub/api-client";
import { saveRefreshToken } from "./secure-storage";

let unauthorizedHandler: (() => void) | undefined;

export function setUnauthorizedHandler(handler: () => void) {
  unauthorizedHandler = handler;
}

export const api = createApiClient({
  baseUrl:
    import.meta.env.VITE_API_URL ?? "http://localhost:8080",

  onTokensUpdated: async (tokens) => {
    await saveRefreshToken(tokens.refreshToken);
  },

  onUnauthorized: () => {
    unauthorizedHandler?.();
  },
});

export const publicApi = api.publicClient;
export const authenticatedApi = api.authenticatedClient;
export const authSession = api.authSession;
export const tokenManager = api.tokenManager;
export const workspaceService = api.workspaceService;
export const workspaceMemberService = api.workspaceMemberService;
export const workspaceInvitationService = api.workspaceInvitationService;
export const collectionService = api.collectionService;
export const requestService = api.requestService;
export const requestExecutionService = api.requestExecutionService;
export const requestHistoryService = api.requestHistoryService;
export const collectionAnalyticsService = api.collectionAnalyticsService;
export const environmentService = api.environmentService;
export const environmentVariableService = api.environmentVariableService;
