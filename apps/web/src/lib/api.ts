import { createApiClient } from "@apihub/api-client";

export const api = createApiClient(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
);

export const publicApi = api.publicClient;
export const authenticatedApi = api.authenticatedClient;
export const authSession = api.authSession;
export const tokenManager = api.tokenManager;
