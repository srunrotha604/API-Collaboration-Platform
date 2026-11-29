import type { Collection, CollectionFolder, ApiRequest, ApiRequestListItem } from "@apihub/types";
import type { WorkspaceListItem } from "@apihub/api-client";

export interface CachedWorkspace extends WorkspaceListItem {
  syncedAt: string;
}

export interface CachedCollection extends Collection {
  syncedAt: string;
}

export interface CachedFolder extends CollectionFolder {
  syncedAt: string;
}

export interface CachedRequestListItem extends ApiRequestListItem {
  syncedAt: string;
}

export interface CachedRequest extends ApiRequest {
  workspaceId: string;
  syncedAt: string;
}
