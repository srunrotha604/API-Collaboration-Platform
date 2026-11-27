export interface ApiConfig {
  baseUrl: string;
}

export function createApiConfig(baseUrl: string): ApiConfig {
  const normalizedUrl = baseUrl.trim().replace(/\/+$/, "");

  if (!normalizedUrl) {
    throw new Error("API base URL is required.");
  }

  return {
    baseUrl: normalizedUrl,
  };
}
