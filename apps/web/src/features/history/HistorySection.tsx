"use client";

import "./HistorySection.css";
import { useEffect, useState } from "react";
import { collectionService, requestService } from "@/lib/api";
import type { Collection, ApiRequestListItem } from "@apihub/types";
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
}

export function HistorySection({ workspaceId }: Props) {
  const [collections, setCollections] = useState<CollectionItem[]>([]);
  const [collectionId, setCollectionId] = useState<string>("");
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [requestId, setRequestId] = useState<string>("");
  const [loadingCollections, setLoadingCollections] = useState(false);
  const [loadingRequests, setLoadingRequests] = useState(false);

  useEffect(() => {
    if (!workspaceId) return;

    setLoadingCollections(true);
    setCollectionId("");
    setRequests([]);
    setRequestId("");

    collectionService.list(workspaceId).then((data: Collection[]) => {
      setCollections(data.map((c) => ({ id: c.id, name: c.name })));
    }).catch(() => {
      setCollections([]);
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
    setRequests([]);
    setRequestId("");

    requestService.listRoot(workspaceId, collectionId).then((data: ApiRequestListItem[]) => {
      setRequests(
        data.map((r) => ({
          id: r.id,
          name: r.name,
          method: r.method,
        }))
      );
    }).catch(() => {
      setRequests([]);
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
                  [{r.method}] {r.name}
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
