const METHODS_WITHOUT_BODY = ["GET", "HEAD", "OPTIONS"];

export function supportsRequestBody(method: string): boolean {
  return !METHODS_WITHOUT_BODY.includes(method.toUpperCase());
}

export function validateRequestConfiguration(
  method: string,
  bodyType: string | null,
  body: string
): string | null {
  if (!supportsRequestBody(method) && bodyType && bodyType !== "none") {
    return `${method.toUpperCase()} requests should not have a configured body.`;
  }

  if (bodyType === "json" && body.trim()) {
    try {
      JSON.parse(body);
    } catch {
      return "Request body contains invalid JSON.";
    }
  }

  return null;
}
