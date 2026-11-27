import { ApiClient, createApiConfig } from "@apihub/api-client";

const config = createApiConfig(
  import.meta.env.VITE_API_URL ?? "http://localhost:8080"
);

export const api = new ApiClient({
  baseUrl: config.baseUrl,
});
