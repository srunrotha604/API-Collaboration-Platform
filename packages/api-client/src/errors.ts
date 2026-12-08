export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "ApiError";
  }
}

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
 * Returns a user-facing error message from any thrown value.
 * Handles ASP.NET Core validation error format: { errors: Record<string, string[]> }
 */
export function extractApiError(
  err: unknown,
  fallback = "An unexpected error occurred. Please try again."
): string {
  if (err instanceof ApiError) {
    if (err.status >= 500) return "A server error occurred. Please try again later.";
    const aspMsg = extractAspNetErrors(err.details);
    if (aspMsg) return aspMsg;
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}
