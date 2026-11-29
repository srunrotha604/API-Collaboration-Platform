import { useEffect, useState } from "react";
import type { WorkspaceMemberListItem } from "@apihub/api-client";

import { workspaceMemberService } from "../../lib/api";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useSettings } from "../../contexts/SettingsContext";
import { ConfirmDialog } from "../../components/common/ConfirmDialog";

export function WorkspaceMemberManagement() {
  const { selectedWorkspace, currentRole } = useWorkspace();
  const { settings } = useSettings();
  const { confirmBeforeDelete } = settings.general;

  const [members, setMembers] = useState<WorkspaceMemberListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [removePending, setRemovePending] = useState<WorkspaceMemberListItem | null>(null);

  const canManageMembers =
    currentRole === "Owner" || currentRole === "Admin";

  useEffect(() => {
    if (!selectedWorkspace) {
      setMembers([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadMembers() {
      setLoading(true);
      setError(null);

      try {
        const result = await workspaceMemberService.list(
          selectedWorkspace!.id
        );

        if (!cancelled) {
          setMembers(result);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Failed to load members."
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
  }, [selectedWorkspace?.id]);

  async function handleRoleChange(
    userId: string,
    role: "Admin" | "Member"
  ) {
    if (!selectedWorkspace) return;

    try {
      await workspaceMemberService.updateRole(
        selectedWorkspace.id,
        userId,
        role
      );

      const updated = await workspaceMemberService.list(
        selectedWorkspace.id
      );

      setMembers(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to update member role."
      );
    }
  }

  async function executeRemove(userId: string) {
    if (!selectedWorkspace) return;

    setRemovingUserId(userId);
    setError(null);

    try {
      await workspaceMemberService.remove(selectedWorkspace.id, userId);
      const updated = await workspaceMemberService.list(selectedWorkspace.id);
      setMembers(updated);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to remove member."
      );
    } finally {
      setRemovingUserId(null);
      setRemovePending(null);
    }
  }

  function handleRemoveClick(member: WorkspaceMemberListItem) {
    if (!confirmBeforeDelete) {
      void executeRemove(member.userId);
    } else {
      setRemovePending(member);
    }
  }

  if (!selectedWorkspace) {
    return <p>Select a workspace first.</p>;
  }

  if (loading) {
    return <p>Loading members...</p>;
  }

  return (
    <section>
      <h1>Team members</h1>

      {error && <p role="alert">{error}</p>}

      {members.map((member) => (
        <div key={member.userId}>
          <div>
            <strong>{member.displayName}</strong>
            <p>{member.email}</p>
            <span>{member.role}</span>
          </div>

          {canManageMembers && member.role !== "Owner" && (
            <div>
              <select
                value={member.role}
                onChange={(event) =>
                  handleRoleChange(
                    member.userId,
                    event.target.value as "Admin" | "Member"
                  )
                }
                disabled={
                  currentRole === "Admin" && member.role === "Admin"
                }
              >
                <option value="Member">Member</option>
                <option value="Admin">Admin</option>
              </select>

              <button
                onClick={() => handleRemoveClick(member)}
                disabled={removingUserId === member.userId}
              >
                {removingUserId === member.userId ? "Removing…" : "Remove"}
              </button>
            </div>
          )}
        </div>
      ))}

      {removePending && (
        <ConfirmDialog
          title="Remove member?"
          description={`Remove ${removePending.displayName ?? removePending.email} from this workspace? They will lose access immediately.`}
          confirmLabel="Remove member"
          destructive
          loading={removingUserId === removePending.userId}
          onConfirm={() => void executeRemove(removePending.userId)}
          onCancel={() => setRemovePending(null)}
        />
      )}
    </section>
  );
}
