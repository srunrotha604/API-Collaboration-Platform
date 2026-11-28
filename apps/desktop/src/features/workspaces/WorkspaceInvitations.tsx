import { useCallback, useEffect, useState } from "react";
import type { WorkspaceInvitation } from "@apihub/api-client";

import { useWorkspace } from "../../contexts/WorkspaceContext";
import { workspaceInvitationService } from "../../lib/api";
import { InviteMemberForm } from "./InviteMemberForm";

export function WorkspaceInvitations() {
  const { selectedWorkspace, currentRole } = useWorkspace();

  const [invitations, setInvitations] =
    useState<WorkspaceInvitation[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const canInvite =
    currentRole === "Owner" || currentRole === "Admin";

  const loadInvitations = useCallback(async () => {
    if (!selectedWorkspace) return;

    try {
      setLoading(true);
      setError(null);

      const result = await workspaceInvitationService.list(
        selectedWorkspace.id
      );

      setInvitations(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load invitations."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedWorkspace?.id]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  if (!selectedWorkspace) {
    return <p>Select a workspace first.</p>;
  }

  return (
    <section>
      <h1>Workspace invitations</h1>

      {canInvite && (
        <button onClick={() => setShowForm(true)}>
          Invite teammate
        </button>
      )}

      {showForm && (
        <InviteMemberForm
          workspaceId={selectedWorkspace.id}
          onCancel={() => setShowForm(false)}
          onInvited={async () => {
            setShowForm(false);
            await loadInvitations();
          }}
        />
      )}

      {loading && <p>Loading invitations...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading &&
        invitations.map((invitation) => (
          <div key={invitation.id}>
            <strong>{invitation.email}</strong>
            <span>{invitation.role}</span>
            <span>{invitation.status}</span>

            {canInvite && invitation.status === "Pending" && (
              <button
                onClick={async () => {
                  try {
                    await workspaceInvitationService.revoke(
                      selectedWorkspace.id,
                      invitation.id
                    );
                    await loadInvitations();
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Failed to revoke invitation."
                    );
                  }
                }}
              >
                Revoke
              </button>
            )}
          </div>
        ))}
    </section>
  );
}
