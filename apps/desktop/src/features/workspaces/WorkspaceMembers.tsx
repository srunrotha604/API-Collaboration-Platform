import "./WorkspaceMembers.css";
import { useEffect, useState } from "react";
import type { WorkspaceMemberListItem } from "@apihub/api-client";
import { workspaceMemberService } from "../../lib/api";

interface WorkspaceMembersProps {
  workspaceId: string;
}

export function WorkspaceMembers({
  workspaceId,
}: WorkspaceMembersProps) {
  const [members, setMembers] = useState<WorkspaceMemberListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadMembers() {
      setLoading(true);
      setError(null);

      try {
        const result = await workspaceMemberService.list(workspaceId);

        if (!cancelled) {
          setMembers(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load workspace members."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadMembers();

    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  if (loading) {
    return (
      <section className="workspace-members">
        <h2 className="workspace-members__heading">Team members</h2>
        <p className="workspace-members__empty">Loading…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="workspace-members">
        <h2 className="workspace-members__heading">Team members</h2>
        <p className="workspace-members__error">Failed to load members: {error}</p>
      </section>
    );
  }

  return (
    <section className="workspace-members">
      <h2 className="workspace-members__heading">
        Team members
        <span className="workspace-members__count">{members.length}</span>
      </h2>

      {members.length === 0 ? (
        <p className="workspace-members__empty">No members yet.</p>
      ) : (
        <div className="workspace-members__list">
          {members.map((member) => {
            const initials = member.displayName
              ? member.displayName.slice(0, 2).toUpperCase()
              : member.email.slice(0, 2).toUpperCase();
            return (
              <div key={member.userId} className="workspace-members__item">
                <div className="workspace-members__avatar">{initials}</div>
                <div className="workspace-members__info">
                  <strong>{member.displayName ?? member.email}</strong>
                  <p>{member.email}</p>
                </div>
                <span className={`workspace-members__role workspace-members__role--${member.role.toLowerCase()}`}>
                  {member.role}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
