import "./WorkspacePresence.css";
import { usePresence } from "../../contexts/PresenceContext";
import { useAuth } from "../../app/providers/AuthProvider";
import { PresenceAvatar } from "./PresenceAvatar";

const MAX_VISIBLE = 5;

export function WorkspacePresence() {
  const { onlineMembers, isLoading } = usePresence();
  const { user } = useAuth();

  if (isLoading) {
    return <div className="wp-presence wp-presence--loading" aria-busy />;
  }

  // Exclude the current user from the shown list — their presence is implied
  const others = onlineMembers.filter((m) => m.userId !== user?.userId);

  if (others.length === 0) return null;

  const visible = others.slice(0, MAX_VISIBLE);
  const overflow = others.length - MAX_VISIBLE;

  return (
    <div className="wp-presence" aria-label={`${others.length} member${others.length !== 1 ? "s" : ""} online`}>
      <div className="wp-presence__avatars">
        {visible.map((member) => (
          <PresenceAvatar key={member.userId} member={member} />
        ))}
        {overflow > 0 && (
          <div
            className="wp-presence__overflow"
            title={`${overflow} more member${overflow !== 1 ? "s" : ""} online`}
            aria-label={`and ${overflow} more`}
          >
            +{overflow}
          </div>
        )}
      </div>
      <span className="wp-presence__count">
        {others.length} online
      </span>
    </div>
  );
}
