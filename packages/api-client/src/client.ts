import { ApiError } from "./errors";

export interface ApiClientOptions {
  baseUrl: string;
  getAccessToken?: () => string | null | Promise<string | null>;
  onUnauthorized?: () => void;
}

export class ApiClient {
  private readonly onUnauthorized?: () => void;

  constructor(private readonly options: ApiClientOptions) {
    this.onUnauthorized = options.onUnauthorized;
  }

  async request<T>(
    path: string,
    init: RequestInit = {}
  ): Promise<T> {
    const token = await this.options.getAccessToken?.();

    const headers = new Headers(init.headers);

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    if (init.body && !(init.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    const response = await fetch(
      `${this.options.baseUrl.replace(/\/$/, "")}${path}`,
      {
        ...init,
        headers,
      }
    );

    if (response.status === 401) {
      this.onUnauthorized?.();

      throw new ApiError(
        "Your session has expired. Please sign in again.",
        401
      );
    }

    if (!response.ok) {
      const details = await response.json().catch(() => null);

      throw new ApiError(
        details?.detail ?? details?.title ?? "API request failed",
        response.status,
        details
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path);
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PUT",
      body: JSON.stringify(body),
    });
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: "PATCH",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, {
      method: "DELETE",
    });
  }

  async getBlob(path: string): Promise<Blob> {
    const token = await this.options.getAccessToken?.();
    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(
      `${this.options.baseUrl.replace(/\/$/, "")}${path}`,
      { headers }
    );
    if (response.status === 401) {
      this.onUnauthorized?.();
      throw new ApiError("Your session has expired. Please sign in again.", 401);
    }
    if (!response.ok) {
      const details = await response.json().catch(() => null);
      throw new ApiError(
        details?.detail ?? details?.title ?? "API request failed",
        response.status,
        details
      );
    }
    return response.blob();
  }
}
