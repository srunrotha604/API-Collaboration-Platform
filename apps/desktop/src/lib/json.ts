export function formatJson(value: string): string {
  return JSON.stringify(JSON.parse(value), null, 2);
}

export function validateJson(value: string): string | null {
  if (!value.trim()) return null;

  try {
    JSON.parse(value);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Invalid JSON";
  }
}
