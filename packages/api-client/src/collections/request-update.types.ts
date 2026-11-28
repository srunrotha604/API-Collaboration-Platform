export type { ApiRequestFormDataItem } from "@apihub/types";
import type { ApiRequestFormDataItem } from "@apihub/types";

export interface UpdateApiRequestRequest {
  name: string;
  description: string | null;
  method: string;
  url: string;
  headers: Record<string, string> | null;
  queryParams: Record<string, string> | null;
  body: string | null;
  bodyType: string | null;
  formData: ApiRequestFormDataItem[] | null;
  folderId: string | null;
  summary: string | null;
  documentation: string | null;
  isDeprecated: boolean;
  deprecationMessage: string | null;
  expectedVersion: number;
}
