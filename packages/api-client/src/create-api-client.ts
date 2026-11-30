import { ApiClient } from "./client";
import { AuthService } from "./auth/auth.service";
import { AuthSession } from "./auth/auth-session";
import { TokenManager } from "./auth/token-manager";
import type { TokensUpdatedCallback } from "./auth/token-manager";
import { WorkspaceService, WorkspaceMemberService, WorkspaceInvitationService, WorkspaceNotificationService } from "./workspaces";
import { CollectionService, RequestService, RequestExecutionService, CollectionAnalyticsService } from "./collections";
import { RequestHistoryService } from "./requests/request-history.service";
import { EnvironmentService, EnvironmentVariableService } from "./environments";

export interface CreateApiClientOptions {
  baseUrl: string;
  onTokensUpdated?: TokensUpdatedCallback;
  onUnauthorized?: () => void;
}

export function createApiClient({
  baseUrl,
  onTokensUpdated,
  onUnauthorized,
}: CreateApiClientOptions) {
  const publicClient = new ApiClient({ baseUrl });

  const authService = new AuthService(publicClient);

  const tokenManager = new TokenManager(
    async (refreshToken) =>
      publicClient.post("/api/v1/auth/refresh", { refreshToken }),
    onTokensUpdated
  );

  const authenticatedClient = new ApiClient({
    baseUrl,
    getAccessToken: () => tokenManager.getAccessToken(),
    onUnauthorized,
  });

  const authenticatedAuthService = new AuthService(authenticatedClient);

  const authSession = new AuthSession(
    authenticatedAuthService,
    tokenManager
  );

  const workspaceService = new WorkspaceService(authenticatedClient);
  const workspaceMemberService = new WorkspaceMemberService(authenticatedClient);
  const workspaceInvitationService = new WorkspaceInvitationService(authenticatedClient);
  const workspaceNotificationService = new WorkspaceNotificationService(authenticatedClient);
  const collectionService = new CollectionService(authenticatedClient);
  const requestService = new RequestService(authenticatedClient);
  const requestExecutionService = new RequestExecutionService(authenticatedClient);
  const requestHistoryService = new RequestHistoryService(authenticatedClient);
  const collectionAnalyticsService = new CollectionAnalyticsService(authenticatedClient);
  const environmentService = new EnvironmentService(authenticatedClient);
  const environmentVariableService = new EnvironmentVariableService(authenticatedClient);

  return {
    publicClient,
    authenticatedClient,
    authService,
    authSession,
    tokenManager,
    workspaceService,
    workspaceMemberService,
    workspaceInvitationService,
    workspaceNotificationService,
    collectionService,
    requestService,
    requestExecutionService,
    requestHistoryService,
    collectionAnalyticsService,
    environmentService,
    environmentVariableService,
  };
}
