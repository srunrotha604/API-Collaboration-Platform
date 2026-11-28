export interface EnvironmentResolutionAuditDto {
  environmentId: string;
  resolvedVariableCount: number;
  resolvedVariableKeys: string[];
  secretVariableKeys: string[];
}

export interface RequestExecutionResponse {
  executionId: string;
  apiRequestId: string;
  method: string;
  url: string;
  statusCode: number | null;
  reasonPhrase: string | null;
  responseHeaders: Record<string, string[]>;
  responseBody: string | null;
  contentType: string | null;
  durationMs: number;
  isSuccessful: boolean;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string;
  responseBodyTruncated: boolean;
  responseSizeBytes: number | null;
  environmentAudit: EnvironmentResolutionAuditDto | null;
}
