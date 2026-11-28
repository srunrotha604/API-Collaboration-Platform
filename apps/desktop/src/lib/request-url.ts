import type { KeyValueItem } from "../components/requests/KeyValueEditor";

export function buildRequestUrl(baseUrl: string, queryParams: KeyValueItem[]): string {
  const enabledParams = queryParams.filter((param) => param.enabled && param.key.trim());

  try {
    const url = new URL(baseUrl);

    for (const param of enabledParams) {
      url.searchParams.set(param.key, param.value);
    }

    return url.toString();
  } catch {
    return baseUrl;
  }
}
