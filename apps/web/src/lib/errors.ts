import { ApiError } from "@apihub/api-client";

/** Safe, user-facing messages for well-known HTTP status codes (fallback when no specific message). */
const STATUS_MESSAGES: Record<number, string> = {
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

function extractAspNetErrors(details: unknown): string | null {
  if (
    details !== null &&
    typeof details === "object" &&
    "errors" in details &&
    typeof (details as Record<string, unknown>).errors === "object" &&
    (details as Record<string, unknown>).errors !== null
  ) {
    const errors = (details as { errors: Record<string, string[]> }).errors;
    const messages = Object.values(errors).flat().filter(Boolean);
    if (messages.length > 0) return messages.join(" ");
  }
  return null;
}

/**
 * Returns a safe, user-facing error message.
 * ASP.NET Core validation errors ({ errors: Record<string, string[]> }) are
 * unwrapped and shown directly — they are already user-facing strings.
 */
export function extractErrorMessage(
  err: unknown,
  fallback = "An unexpected error occurred. Please try again.",
): string {
  if (err instanceof ApiError) {
    if (err.status >= 500) return STATUS_MESSAGES[err.status] ?? STATUS_MESSAGES[500];
    // Real validation messages from ASP.NET always win over generic status text
    const aspMsg = extractAspNetErrors(err.details);
    if (aspMsg) return aspMsg;
    if (STATUS_MESSAGES[err.status]) return STATUS_MESSAGES[err.status];
    return err.message || fallback;
  }

  if (err instanceof Error) return err.message || fallback;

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
