import "./RequestList.css";
import { Trash2 } from "lucide-react";
import type { ApiRequestListItem } from "@apihub/types";

interface Props {
  requests: ApiRequestListItem[];
  onSelect: (request: ApiRequestListItem) => void;
  onDelete?: (request: ApiRequestListItem) => void;
  selectedRequestId?: string | null;
  loading?: boolean;
}

export function RequestList({ requests, onSelect, onDelete, selectedRequestId, loading }: Props) {
  if (loading) {
    return (
      <div className="rl__loading">
        <span className="rl__spinner" />
        Loading requests…
      </div>
    );
  }

  if (requests.length === 0) {
    return <p className="rl__empty">No requests here yet.</p>;
  }

  return (
    <div className="rl">
      {requests.map((request) => (
        <div
          key={request.id}
          className={`rl__item${selectedRequestId === request.id ? " rl__item--active" : ""}`}
        >
          <button
            type="button"
            className="rl__item-body"
            onClick={() => onSelect(request)}
          >
            <span className={`rl__method rl__method--${request.method.toLowerCase()}`}>
              {request.method}
            </span>
            <span className="rl__name">{request.name}</span>
            <span className="rl__url">{request.url}</span>
          </button>

          {onDelete && (
            <button
              type="button"
              className="rl__delete-btn"
              title="Delete request"
              onClick={(e) => { e.stopPropagation(); onDelete(request); }}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
