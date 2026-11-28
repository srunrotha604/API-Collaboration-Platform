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
    return <p>Loading team members...</p>;
  }

  if (error) {
    return <p>Failed to load members: {error}</p>;
  }

  return (
    <section className="workspace-members">
      <h2>Team members ({members.length})</h2>

      {members.length === 0 ? (
        <p>No members found.</p>
      ) : (
        <div className="workspace-members__list">
          {members.map((member) => (
            <div key={member.userId} className="workspace-members__item">
              <div>
                <strong>{member.displayName}</strong>
                <p>{member.email}</p>
              </div>

              <span>{member.role}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
