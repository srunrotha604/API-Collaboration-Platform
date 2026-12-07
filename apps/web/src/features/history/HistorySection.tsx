"use client";

import "./HistorySection.css";
import { useEffect, useState } from "react";
import { collectionService, requestService } from "@/lib/api";
import type { Collection, CollectionFolder, ApiRequestListItem } from "@apihub/types";
import { InlineError } from "@/components/ui";
import { extractErrorMessage } from "@/lib/errors";
import { RequestHistoryPanel } from "./RequestHistoryPanel";

interface Props {
  workspaceId: string;
}

interface CollectionItem {
  id: string;
  name: string;
}

interface RequestItem {
  id: string;
  name: string;
  method: string;
  folderName?: string;
}

function flattenFolders(folders: CollectionFolder[], map: Map<string, string>) {
  for (const folder of folders) {
    map.set(folder.id, folder.name);
    if (folder.children?.length) {
      flattenFolders(folder.children, map);
    }
  }
}

async function fetchAllRequests(
  workspaceId: string,
  collectionId: string
): Promise<ApiRequestListItem[]> {
  const all: ApiRequestListItem[] = [];
  let page = 1;
  const pageSize = 100;
  while (true) {
    const result = await requestService.search(workspaceId, collectionId, { page, pageSize });
    all.push(...result.items);
    if (all.length >= result.totalCount || result.items.length === 0) break;
    page++;
  }
  return all;
}

export function HistorySection({ workspaceId }: Props) {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [collectionId, setCollectionId] = useState<string>("");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [requestId, setRequestId] = useState<string>("");
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [collectionsError, setCollectionsError] = useState<string | null>(null);
  const [requestsError, setRequestsError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;

    setLoadingCollections(true);
    setCollectionsError(null);
    setCollectionId("");
    setRequests([]);
    setRequestId("");

    collectionService.list(workspaceId).then((data: Collection[]) => {
      setCollections(data.map((c) => ({ id: c.id, name: c.name })));
    }).catch((err) => {
      setCollections([]);
      setCollectionsError(extractErrorMessage(err, "Failed to load collections. Please try again."));
    }).finally(() => {
      setLoadingCollections(false);
    });
  }, [workspaceId]);

  useEffect(() => {
    if (!collectionId) {
      setRequests([]);
      setRequestId("");
      return;
    }

    setLoadingRequests(true);
    setRequestsError(null);
    setRequests([]);
    setRequestId("");

    Promise.all([
      fetchAllRequests(workspaceId, collectionId),
      collectionService.getFolders(workspaceId, collectionId),
    ]).then(([allRequests, folders]) => {
      const folderMap = new Map<string, string>();
      flattenFolders(folders, folderMap);

      setRequests(
        allRequests.map((r: ApiRequestListItem) => ({
          id: r.id,
          name: r.name,
          method: r.method,
          folderName: r.folderId ? (folderMap.get(r.folderId) ?? undefined) : undefined,
        }))
      );
    }).catch((err) => {
      setRequests([]);
      setRequestsError(extractErrorMessage(err, "Failed to load requests. Please try again."));
    }).finally(() => {
      setLoadingRequests(false);
    });
  }, [workspaceId, collectionId]);

  return (
    <div className="history-section">
      <h2 className="history-section__title">Execution History</h2>
      <p className="history-section__subtitle">
        Select a collection and request to view its execution history.
      </p>

      {collectionsError && (
        <InlineError message={collectionsError} onDismiss={() => setCollectionsError(null)} />
      )}

      <div className="history-section__picker">
        <div className="history-section__field">
          <label className="history-section__label" htmlFor="hs-collection">
            Collection
          </label>
          <select
            id="hs-collection"
            className="history-section__select"
            value={collectionId}
            onChange={(e) => setCollectionId(e.target.value)}
            disabled={loadingCollections || collections.length === 0}
          >
            <option value="">
              {loadingCollections
                ? "Loading collections…"
                : collections.length === 0
                  ? "No collections found"
                  : "Select a collection"}
            </option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {collectionId && requestsError && (
          <InlineError message={requestsError} onDismiss={() => setRequestsError(null)} />
        )}

        {collectionId && (
          <div className="history-section__field">
            <label className="history-section__label" htmlFor="hs-request">
              Request
            </label>
            <select
              id="hs-request"
              className="history-section__select"
              value={requestId}
              onChange={(e) => setRequestId(e.target.value)}
              disabled={loadingRequests || requests.length === 0}
            >
              <option value="">
                {loadingRequests
                  ? "Loading requests…"
                  : requests.length === 0
                    ? "No requests in this collection"
                    : "Select a request"}
              </option>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.folderName ? `${r.folderName} / ` : ""}[{r.method}] {r.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {collectionId && requestId && (
        <RequestHistoryPanel
          workspaceId={workspaceId}
          collectionId={collectionId}
          requestId={requestId}
        />
      )}

      {collectionId && !requestId && !loadingRequests && requests.length > 0 && (
        <p className="history-section__hint">Select a request above to view its history.</p>
      )}
    </div>
  );
}
