import { ApiClient, createApiConfig } from "@apihub/api-client";

const config = createApiConfig(
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080"
);

export const api = new ApiClient({
  baseUrl: config.baseUrl,
});
