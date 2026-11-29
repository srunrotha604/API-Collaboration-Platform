/**
 * Collection import/export orchestration.
 * Handles fetching all data, converting to/from Postman v2.1, and driving API calls.
 */

import type { Collection, CollectionFolder, ApiRequest } from "@apihub/types";
import { collectionService, requestService } from "./api";
import {
  buildPostmanCollection,
  parsePostmanCollection,
  downloadJson,
  readJsonFile,
  isPostmanCollection,
} from "./postman";

// ── Export ─────────────────────────────────────────────────────────────────

export async function exportCollection(
  workspaceId: string,
  collection: Collection,
  onProgress?: (msg: string) => void
): Promise<void> {
  onProgress?.("Loading folder structure…");
  const folders = await collectionService.getFolders(workspaceId, collection.id);

  onProgress?.("Loading root requests…");
  const rootListItems = await requestService.listRoot(workspaceId, collection.id);

  // Collect all folder IDs (flattened)
  const allFolders: CollectionFolder[] = [];
  function flattenFolders(list: CollectionFolder[]) {
    for (const f of list) {
      allFolders.push(f);
      if (f.children) flattenFolders(f.children);
    }
  }
  flattenFolders(folders);

  onProgress?.(`Loading ${allFolders.length} folder(s) of requests…`);

  // Fetch full request details for root requests
  const rootRequests: ApiRequest[] = await Promise.all(
    rootListItems.map((r) => requestService.getById(workspaceId, collection.id, r.id))
  );

  // Fetch requests per folder
  const folderRequests = new Map<string, ApiRequest[]>();
  await Promise.all(
    allFolders.map(async (folder) => {
      const listItems = await requestService.listByFolder(workspaceId, collection.id, folder.id);
      const full = await Promise.all(
        listItems.map((r) => requestService.getById(workspaceId, collection.id, r.id))
      );
      folderRequests.set(folder.id, full);
    })
  );

  onProgress?.("Building Postman collection…");
  const postmanCol = buildPostmanCollection(
    collection.name,
    collection.description,
    rootRequests,
    folders,
    folderRequests
  );

  const filename = `${collection.name.replace(/[^a-z0-9_-]/gi, "_")}.postman_collection.json`;
  const savedPath = await downloadJson(postmanCol, filename);
  onProgress?.(`Saved to ${savedPath}`);
}

// ── Import ─────────────────────────────────────────────────────────────────

export interface ImportProgress {
  total: number;
  done: number;
  current: string;
}

export async function importCollectionFromFile(
  workspaceId: string,
  file: File,
  onProgress?: (p: ImportProgress) => void
): Promise<Collection> {
  const json = await readJsonFile(file);
  if (!isPostmanCollection(json)) throw new Error("File is not a Postman Collection v2.1");
  return importParsedCollection(workspaceId, json, onProgress);
}

export async function importParsedCollection(
  workspaceId: string,
  json: unknown,
  onProgress?: (p: ImportProgress) => void
): Promise<Collection> {
  const parsed = parsePostmanCollection(json);

  // Create the collection
  const collection = await collectionService.create(workspaceId, {
    name: parsed.name,
    description: parsed.description ?? undefined,
  });

  const requests = parsed.requests;
  const total = requests.length;
  let done = 0;

  // Build folder path → folder ID map (create folders on demand)
  const folderCache = new Map<string, string>(); // "path/to/folder" → folderId

  async function getOrCreateFolder(pathParts: string[]): Promise<string | null> {
    if (pathParts.length === 0) return null;
    const key = pathParts.join("/");
    if (folderCache.has(key)) return folderCache.get(key)!;

    const parentId = pathParts.length > 1
      ? await getOrCreateFolder(pathParts.slice(0, -1))
      : null;

    const folder = await collectionService.createFolder(workspaceId, collection.id, {
      name: pathParts[pathParts.length - 1],
      parentFolderId: parentId,
    });
    folderCache.set(key, folder.id);
    return folder.id;
  }

  // Create requests in order (folders created on demand)
  for (const req of requests) {
    const name = req.name || "Untitled";
    onProgress?.({ total, done, current: name });

    const folderId = req.folderPath.length > 0
      ? await getOrCreateFolder(req.folderPath)
      : null;

    const created = await requestService.create(workspaceId, collection.id, {
      name,
      method: req.method,
      url: req.url,
      folderId,
      isDeprecated: false,
    });

    // Push full details (headers, body, etc.) via update
    const hasHeaders = Object.keys(req.headers).length > 0;
    const hasQuery = Object.keys(req.queryParams).length > 0;
    if (hasHeaders || hasQuery || req.body || req.bodyType || req.description || req.formData.length) {
      await requestService.update(workspaceId, collection.id, created.id, {
        name,
        description: req.description,
        method: req.method,
        url: req.url,
        headers: hasHeaders ? req.headers : null,
        queryParams: hasQuery ? req.queryParams : null,
        body: req.body,
        bodyType: req.bodyType,
        formData: req.formData.length ? req.formData : null,
        folderId,
        summary: null,
        documentation: null,
        isDeprecated: false,
        deprecationMessage: null,
        expectedVersion: 1,
      });
    }

    done++;
    onProgress?.({ total, done, current: name });
  }

  return collection;
}
