export type NetworkStatus =
  | "online"
  | "offline"
  | "checking"
  | "server-unavailable";

export type ApplicationConnectivityMode = "online" | "offline-readonly";

/** True when the error is a network-layer failure (not an HTTP error). */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof DOMException && error.name === "AbortError") return true;
  if (error instanceof TypeError && error.message.toLowerCase().includes("fetch")) return true;
  return false;
}

/** True when the request was aborted due to a timeout. */
export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}
