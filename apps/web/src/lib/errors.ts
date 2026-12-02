import { ApiError } from "@apihub/api-client";

/** Safe, user-facing messages for well-known HTTP status codes. */
const STATUS_MESSAGES: Record<number, string> = {
  400: "The request was invalid. Please check your input and try again.",
  401: "Your session has expired. Please sign in again.",
  403: "You don't have permission to perform this action.",
  404: "The requested resource could not be found.",
  409: "This action conflicts with an existing resource.",
  422: "The request could not be processed. Please check your input.",
  429: "Too many requests. Please wait a moment and try again.",
  500: "A server error occurred. Please try again later.",
  502: "The server is temporarily unavailable. Please try again.",
  503: "The service is temporarily unavailable. Please try again.",
};

/**
 * Returns a safe, user-facing error message.
 *
 * - `ApiError` with a known status code → standard safe message
 * - `ApiError` with an unknown status code → `err.message` (already set by ApiClient from backend `detail`/`title`)
 * - `Error` subclass → `err.message`
 * - Anything else → fallback string
 */
export function extractErrorMessage(
  err: unknown,
  fallback = "An unexpected error occurred. Please try again.",
): string {
  if (err instanceof ApiError) {
    // For 5xx errors, always use the generic safe message — never expose server internals
    if (err.status >= 500) return STATUS_MESSAGES[err.status] ?? STATUS_MESSAGES[500];
    // For known 4xx codes, use the mapped message (safe)
    if (STATUS_MESSAGES[err.status]) return STATUS_MESSAGES[err.status];
    // For other API errors (e.g. 400, 422 with specific message), use the message from the backend
    // The ApiClient already sanitizes this from `detail`/`title` fields
    return err.message || fallback;
  }

  if (err instanceof Error) {
    // Generic JS errors — use message directly (network errors, timeout, etc.)
    return err.message || fallback;
  }

  return fallback;
}

/** Returns true if the error is an `ApiError` with the given status. */
export function isApiErrorStatus(err: unknown, status: number): boolean {
  return err instanceof ApiError && err.status === status;
}

/** Returns true if the error is a network/connectivity error (fetch failed). */
export function isNetworkError(err: unknown): boolean {
  if (err instanceof ApiError) return false;
  return err instanceof TypeError && err.message.toLowerCase().includes("fetch");
}
