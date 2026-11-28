import "./RequestList.css";
import type { ApiRequestListItem } from "@apihub/types";

interface Props {
  requests: ApiRequestListItem[];
  onSelect: (request: ApiRequestListItem) => void;
  selectedRequestId?: string | null;
  loading?: boolean;
}

export function RequestList({ requests, onSelect, selectedRequestId, loading }: Props) {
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
        <button
          key={request.id}
          type="button"
          className={`rl__item${selectedRequestId === request.id ? " rl__item--active" : ""}`}
          onClick={() => onSelect(request)}
        >
          <span className={`rl__method rl__method--${request.method.toLowerCase()}`}>
            {request.method}
          </span>
          <span className="rl__name">{request.name}</span>
          <span className="rl__url">{request.url}</span>
        </button>
      ))}
    </div>
  );
}
