export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

export type RequestBodyType =
  | "none"
  | "json"
  | "raw"
  | "form-data"
  | "x-www-form-urlencoded"
  | "binary";

export interface ApiRequestListItem {
  id: string;
  collectionId: string;
  folderId: string | null;
  name: string;
  method: HttpMethod;
  url: string;
  updatedAt: string;
}

export interface ApiRequestFormDataItem {
  key: string;
  value: string | null;
  type: string;
  fileId: string | null;
  fileName: string | null;
  contentType: string | null;
}

export interface ApiRequest {
  id: string;
  collectionId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  body: string | null;
  bodyType: RequestBodyType | null;
  formData: ApiRequestFormDataItem[];
  summary: string | null;
  documentation: string | null;
  isDeprecated: boolean;
  deprecationMessage: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}
