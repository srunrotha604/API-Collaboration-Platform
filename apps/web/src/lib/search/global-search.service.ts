import type { HttpMethod } from "@apihub/types";
import type { WorkspaceListItem } from "@apihub/api-client";
import { collectionService, requestService } from "@/lib/api";

export type SearchResultType = "workspace" | "collection" | "request";

export interface SearchResult {
  type: SearchResultType;
  id: string;
  title: string;
  subtitle: string;
  method?: HttpMethod;
  workspaceId: string;
  workspaceName: string;
  collectionId?: string;
  collectionName?: string;
}

export interface SearchResultGroup {
  type: SearchResultType;
  label: string;
  results: SearchResult[];
}

export interface GlobalSearchOptions {
  workspaces: WorkspaceListItem[];
  selectedWorkspaceId: string | null;
  signal?: AbortSignal;
}

const MAX_RESULTS_PER_GROUP = 8;
const MAX_COLLECTIONS_FOR_REQUEST_SEARCH = 5;

function matchesQuery(text: string, q: string): boolean {
  return text.toLowerCase().includes(q.toLowerCase());
}

export async function runGlobalSearch(
  query: string,
  options: GlobalSearchOptions,
): Promise<SearchResultGroup[]> {
  const q = query.trim();
  if (!q) return [];

  const { workspaces, selectedWorkspaceId, signal } = options;
  const groups: SearchResultGroup[] = [];

  // ── Workspaces (always client-side) ─────────────────────────────────────
  const workspaceResults: SearchResult[] = workspaces
    .filter((w) => matchesQuery(w.name, q))
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((w) => ({
      type: "workspace" as const,
      id: w.id,
      title: w.name,
      subtitle: w.slug ? `/${w.slug}` : "",
      workspaceId: w.id,
      workspaceName: w.name,
    }));

  if (workspaceResults.length > 0) {
    groups.push({ type: "workspace", label: "Workspaces", results: workspaceResults });
  }

  if (!selectedWorkspaceId) return groups;

  // ── Collections for the selected workspace ───────────────────────────────
  let collections: Awaited<ReturnType<typeof collectionService.list>> = [];
  try {
    collections = await collectionService.list(selectedWorkspaceId);
    if (signal?.aborted) return groups;
  } catch {
    // Collection fetch failed — skip collections and requests
    return groups;
  }

  const selectedWorkspace = workspaces.find((w) => w.id === selectedWorkspaceId);
  const workspaceName = selectedWorkspace?.name ?? "";

  const collectionResults: SearchResult[] = collections
    .filter((c) =>
      matchesQuery(c.name, q) || (c.description != null && matchesQuery(c.description, q))
    )
    .slice(0, MAX_RESULTS_PER_GROUP)
    .map((c) => ({
      type: "collection" as const,
      id: c.id,
      title: c.name,
      subtitle: c.description ?? "",
      workspaceId: selectedWorkspaceId,
      workspaceName,
      collectionId: c.id,
      collectionName: c.name,
    }));

  if (collectionResults.length > 0) {
    groups.push({ type: "collection", label: "Collections", results: collectionResults });
  }

  // ── API Requests across top N collections ────────────────────────────────
  const collectionsToSearch = collections.slice(0, MAX_COLLECTIONS_FOR_REQUEST_SEARCH);

  const requestSearches = collectionsToSearch.map((c) =>
    requestService
      .search(selectedWorkspaceId, c.id, { search: q, pageSize: MAX_RESULTS_PER_GROUP })
      .then((result) => ({ collection: c, items: result.items }))
      .catch(() => ({ collection: c, items: [] }))
  );

  const requestResults = await Promise.all(requestSearches);
  if (signal?.aborted) return groups;

  const flatRequests: SearchResult[] = [];
  for (const { collection, items } of requestResults) {
    for (const item of items) {
      flatRequests.push({
        type: "request" as const,
        id: item.id,
        title: item.name,
        subtitle: item.url,
        method: item.method,
        workspaceId: selectedWorkspaceId,
        workspaceName,
        collectionId: collection.id,
        collectionName: collection.name,
      });
    }
    if (flatRequests.length >= MAX_RESULTS_PER_GROUP * 2) break;
  }

  const dedupedRequests = flatRequests.slice(0, MAX_RESULTS_PER_GROUP);
  if (dedupedRequests.length > 0) {
    groups.push({ type: "request", label: "API Requests", results: dedupedRequests });
  }

  return groups;
}
