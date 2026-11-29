/**
 * Postman Collection v2.1 and Environment format utilities.
 * Supports round-trip with Postman, Insomnia, Bruno, Thunder Client.
 */

import type { ApiRequest, CollectionFolder, HttpMethod, RequestBodyType } from "@apihub/types";

// ── Postman Collection v2.1 types ─────────────────────────────────────────

export interface PostmanInfo {
  name: string;
  description?: string;
  schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json";
}

export interface PostmanHeader {
  key: string;
  value: string;
  disabled?: boolean;
  description?: string;
}

export interface PostmanQueryParam {
  key: string;
  value: string;
  disabled?: boolean;
}

export interface PostmanUrl {
  raw: string;
  protocol?: string;
  host?: string[];
  path?: string[];
  query?: PostmanQueryParam[];
}

export interface PostmanBody {
  mode: "raw" | "formdata" | "urlencoded" | "none";
  raw?: string;
  formdata?: Array<{ key: string; value: string; type: "text" | "file" }>;
  urlencoded?: Array<{ key: string; value: string }>;
  options?: { raw?: { language?: "json" | "text" | "html" | "xml" } };
}

export interface PostmanRequest {
  method: string;
  header: PostmanHeader[];
  body?: PostmanBody;
  url: PostmanUrl | string;
  description?: string;
}

export interface PostmanItem {
  name: string;
  description?: string;
  request?: PostmanRequest;
  item?: PostmanItem[];
}

export interface PostmanCollection {
  info: PostmanInfo;
  item: PostmanItem[];
  variable?: Array<{ key: string; value: string }>;
}

// ── Postman Environment types ──────────────────────────────────────────────

export interface PostmanEnvValue {
  key: string;
  value: string;
  enabled: boolean;
  type: "default" | "secret";
}

export interface PostmanEnvironment {
  id?: string;
  name: string;
  values: PostmanEnvValue[];
  _postman_variable_scope: "environment";
  _exporter_id?: string;
  exportedAt?: string;
}

// ── URL helpers ────────────────────────────────────────────────────────────

function buildPostmanUrl(rawUrl: string, queryParams: Record<string, string>): PostmanUrl {
  const qs = Object.entries(queryParams).map(([key, value]) => ({ key, value }));

  try {
    // Replace {{vars}} temporarily for parsing
    const safe = rawUrl.replace(/\{\{[^}]+\}\}/g, (m) => encodeURIComponent(m));
    const u = new URL(safe.startsWith("http") ? safe : `https://${safe}`);

    const protocol = rawUrl.startsWith("https") ? "https" : rawUrl.startsWith("http") ? "http" : undefined;
    const host = u.hostname.split(".");
    const path = u.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));

    // Add URL query params that aren't already in queryParams
    u.searchParams.forEach((v, k) => {
      if (!queryParams[k]) qs.push({ key: k, value: decodeURIComponent(v) });
    });

    return { raw: rawUrl, protocol, host, path, ...(qs.length ? { query: qs } : {}) };
  } catch {
    return { raw: rawUrl, ...(qs.length ? { query: qs } : {}) };
  }
}

function parsePostmanUrl(url: PostmanUrl | string): { rawUrl: string; queryParams: Record<string, string> } {
  const rawUrl = typeof url === "string" ? url : url.raw;
  const queryParams: Record<string, string> = {};
  if (typeof url !== "string" && url.query) {
    for (const q of url.query) {
      if (!q.disabled && q.key) queryParams[q.key] = q.value ?? "";
    }
  }
  return { rawUrl, queryParams };
}

// ── Body helpers ───────────────────────────────────────────────────────────

function buildPostmanBody(body: string | null, bodyType: RequestBodyType | null, formData: ApiRequest["formData"]): PostmanBody | undefined {
  if (!bodyType || bodyType === "none" || bodyType === "binary") return undefined;

  if (bodyType === "json") {
    return { mode: "raw", raw: body ?? "", options: { raw: { language: "json" } } };
  }
  if (bodyType === "raw") {
    return { mode: "raw", raw: body ?? "" };
  }
  if (bodyType === "form-data") {
    return {
      mode: "formdata",
      formdata: formData.map((f) => ({ key: f.key, value: f.value ?? "", type: "text" as const })),
    };
  }
  if (bodyType === "x-www-form-urlencoded") {
    // Parse body as key=value pairs
    const pairs = (body ?? "").split("&").map((p) => {
      const [k, ...rest] = p.split("=");
      return { key: decodeURIComponent(k ?? ""), value: decodeURIComponent(rest.join("=") ?? "") };
    }).filter((p) => p.key);
    return { mode: "urlencoded", urlencoded: pairs };
  }
  return undefined;
}

function parsePostmanBody(body?: PostmanBody): {
  bodyType: RequestBodyType | null;
  body: string | null;
  formData: ApiRequest["formData"];
} {
  if (!body || body.mode === "none") return { bodyType: "none", body: null, formData: [] };

  if (body.mode === "raw") {
    const lang = body.options?.raw?.language;
    return {
      bodyType: lang === "json" ? "json" : "raw",
      body: body.raw ?? null,
      formData: [],
    };
  }
  if (body.mode === "formdata") {
    return {
      bodyType: "form-data",
      body: null,
      formData: (body.formdata ?? []).map((f) => ({
        key: f.key,
        value: f.value,
        type: "text",
        fileId: null,
        fileName: null,
        contentType: null,
      })),
    };
  }
  if (body.mode === "urlencoded") {
    const encoded = (body.urlencoded ?? [])
      .map((p) => `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`)
      .join("&");
    return { bodyType: "x-www-form-urlencoded", body: encoded, formData: [] };
  }
  return { bodyType: null, body: null, formData: [] };
}

// ── Collection export ──────────────────────────────────────────────────────

export function requestToPostmanItem(req: ApiRequest): PostmanItem {
  const headers: PostmanHeader[] = Object.entries(req.headers ?? {}).map(([key, value]) => ({ key, value }));

  return {
    name: req.name,
    ...(req.description ? { description: req.description } : {}),
    request: {
      method: req.method,
      header: headers,
      body: buildPostmanBody(req.body, req.bodyType, req.formData),
      url: buildPostmanUrl(req.url, req.queryParams ?? {}),
      ...(req.description ? { description: req.description } : {}),
    },
  };
}

export function buildPostmanCollection(
  collectionName: string,
  description: string | null,
  rootRequests: ApiRequest[],
  folders: CollectionFolder[],
  folderRequests: Map<string, ApiRequest[]>,
): PostmanCollection {
  function folderToItem(folder: CollectionFolder): PostmanItem {
    const reqs = folderRequests.get(folder.id) ?? [];
    const children = (folder.children ?? []).map(folderToItem);
    return {
      name: folder.name,
      ...(folder.description ? { description: folder.description } : {}),
      item: [...reqs.map(requestToPostmanItem), ...children],
    };
  }

  return {
    info: {
      name: collectionName,
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
      ...(description ? { description } : {}),
    },
    item: [
      ...rootRequests.map(requestToPostmanItem),
      ...folders.map(folderToItem),
    ],
  };
}

// ── Collection import ──────────────────────────────────────────────────────

export interface ParsedRequest {
  name: string;
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  bodyType: RequestBodyType | null;
  body: string | null;
  formData: ApiRequest["formData"];
  description: string | null;
  folderPath: string[];
}

export interface ParsedCollection {
  name: string;
  description: string | null;
  requests: ParsedRequest[];
}

function parseItems(items: PostmanItem[], folderPath: string[] = []): ParsedRequest[] {
  const result: ParsedRequest[] = [];
  for (const item of items) {
    if (item.item) {
      result.push(...parseItems(item.item, [...folderPath, item.name]));
    } else if (item.request) {
      const { rawUrl, queryParams } = parsePostmanUrl(item.request.url);
      const headers: Record<string, string> = {};
      for (const h of item.request.header ?? []) {
        if (!h.disabled && h.key) headers[h.key] = h.value ?? "";
      }
      const { bodyType, body, formData } = parsePostmanBody(item.request.body);
      const method = (item.request.method?.toUpperCase() ?? "GET") as HttpMethod;
      result.push({
        name: item.name,
        method,
        url: rawUrl,
        headers,
        queryParams,
        bodyType,
        body,
        formData,
        description: item.description ?? item.request.description ?? null,
        folderPath,
      });
    }
  }
  return result;
}

export function parsePostmanCollection(json: unknown): ParsedCollection {
  const col = json as PostmanCollection;
  if (!col?.info?.name) throw new Error("Not a valid Postman collection");
  return {
    name: col.info.name,
    description: col.info.description ?? null,
    requests: parseItems(col.item ?? []),
  };
}

// ── Environment format ─────────────────────────────────────────────────────

export interface BackendEnvExport {
  name: string;
  description?: string | null;
  exportedAt: string;
  variables: Array<{ key: string; value?: string | null; isSecret: boolean }>;
}

export function backendExportToPostmanEnv(data: BackendEnvExport): PostmanEnvironment {
  return {
    name: data.name,
    values: data.variables.map((v) => ({
      key: v.key,
      value: v.value ?? "",
      enabled: true,
      type: v.isSecret ? "secret" : "default",
    })),
    _postman_variable_scope: "environment",
    exportedAt: data.exportedAt,
  };
}

export function postmanEnvToBackendImport(env: PostmanEnvironment): BackendEnvExport {
  return {
    name: env.name,
    exportedAt: env.exportedAt ?? new Date().toISOString(),
    variables: env.values.map((v) => ({
      key: v.key,
      value: v.value,
      isSecret: v.type === "secret",
    })),
  };
}

export function isPostmanEnvironment(json: unknown): json is PostmanEnvironment {
  const e = json as PostmanEnvironment;
  return e?._postman_variable_scope === "environment" && Array.isArray(e?.values);
}

export function isPostmanCollection(json: unknown): boolean {
  const c = json as PostmanCollection;
  return typeof c?.info?.schema === "string" && c.info.schema.includes("collection");
}

// ── File helpers ───────────────────────────────────────────────────────────

export async function downloadJson(data: unknown, filename: string): Promise<string> {
  const content = JSON.stringify(data, null, 2);
  // Use Tauri's save_file command (writes to ~/Downloads)
  const { invoke } = await import("@tauri-apps/api/core");
  const savedPath = await invoke<string>("save_file", { filename, content });
  return savedPath;
}

export function readJsonFile(file: File): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try { resolve(JSON.parse(e.target?.result as string)); }
      catch { reject(new Error("Invalid JSON file")); }
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsText(file);
  });
}
