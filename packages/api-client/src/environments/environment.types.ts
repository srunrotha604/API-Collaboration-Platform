export interface EnvironmentResponse {
  id: string;
  workspaceId: string;
  name: string;
  description?: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface EnvironmentListResponse {
  environments: EnvironmentResponse[];
  activeEnvironmentId?: string | null;
}

export interface CreateEnvironmentRequest {
  name: string;
  description?: string | null;
}

export interface UpdateEnvironmentRequest {
  name: string;
  description?: string | null;
}

export interface DuplicateEnvironmentRequest {
  name: string;
}

export interface SetActiveEnvironmentRequest {
  environmentId: string;
}

export interface ActiveEnvironmentResponse {
  activeEnvironmentId?: string | null;
}

export interface EnvironmentVariableResponse {
  id: string;
  environmentId: string;
  key: string;
  value?: string | null;
  isSecret: boolean;
  hasValue: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEnvironmentVariableRequest {
  key: string;
  value: string;
  isSecret: boolean;
}

export interface UpdateEnvironmentVariableRequest {
  key: string;
  value: string;
  isSecret: boolean;
}

export interface BulkUpdateVariableItem {
  key: string;
  value: string;
  isSecret: boolean;
}

export interface BulkUpdateEnvironmentVariablesRequest {
  variables: BulkUpdateVariableItem[];
}

export interface BulkUpdateEnvironmentVariablesResponse {
  createdCount: number;
  updatedCount: number;
  totalCount: number;
}

export interface BulkDeleteEnvironmentVariablesRequest {
  variableIds: string[];
}

export interface BulkDeleteEnvironmentVariablesResponse {
  deletedCount: number;
}

export interface EnvironmentExportVariable {
  key: string;
  value?: string | null;
  isSecret: boolean;
}

export interface EnvironmentExportResponse {
  name: string;
  description?: string | null;
  exportedAt: string;
  variables: EnvironmentExportVariable[];
}

export interface EnvironmentImportRequest {
  name: string;
  description?: string | null;
  variables: EnvironmentExportVariable[];
  overwriteExisting?: boolean;
}

export interface EnvironmentImportResponse {
  environmentId: string;
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
}
