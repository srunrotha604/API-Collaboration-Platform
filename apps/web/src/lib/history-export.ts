import type { RequestHistoryResponse } from "@apihub/api-client";

function escapeCsv(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function exportHistoryJson(items: RequestHistoryResponse[]): string {
  return JSON.stringify(items, null, 2);
}

export function exportHistoryCsv(items: RequestHistoryResponse[]): string {
  const headers = [
    "Execution ID",
    "Request ID",
    "User ID",
    "Method",
    "URL",
    "Status Code",
    "Successful",
    "Duration (ms)",
    "Error Message",
    "Started At",
    "Completed At",
    "Reason Phrase",
    "Content Type",
    "Response Size (bytes)",
    "Response Body Truncated",
    "Response Headers",
  ];

  const rows = items.map((item) => [
    item.id,
    item.apiRequestId,
    item.userId,
    item.method,
    item.url,
    item.statusCode,
    item.isSuccessful,
    item.durationMs,
    item.errorMessage,
    item.startedAt,
    item.completedAt,
    item.reasonPhrase,
    item.contentType,
    item.responseSizeBytes,
    item.responseBodyTruncated,
    JSON.stringify(item.responseHeaders ?? {}),
  ]);

  return [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\r\n");
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadHistoryFile(
  content: string,
  filename: string,
  mimeType: string
): Promise<string> {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);

  return filename;
}
