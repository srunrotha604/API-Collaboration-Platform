"use client";

import "./WorkspaceMembers.css";
import { useState } from "react";
import type { WorkspaceMemberListItem } from "@apihub/api-client";
import { ConfirmDialog } from "@apihub/ui";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import { workspaceMemberService } from "@/lib/api";
import { InlineError } from "@/components/ui";
import { extractErrorMessage } from "@/lib/errors";
import {
  canManageMembers,
  canChangeRole,
  canRemoveMember,
  canLeaveWorkspace,
} from "@/lib/workspace-permissions";

type ConfirmAction =
  | { kind: "remove"; member: WorkspaceMemberListItem }
  | { kind: "leave" };

function RoleBadge({ role }: { role: string }) {
  const cls =
    role === "Owner" ? "wm-role--owner"
    : role === "Admin" ? "wm-role--admin"
    : "wm-role--member";
  return <span className={`wm-role ${cls}`}>{role}</span>;
}

function MemberAvatar({ name, email }: { name: string; email: string }) {
  const initials = (name || email).slice(0, 2).toUpperCase();
  return <div className="wm-avatar">{initials}</div>;
}

export function WorkspaceMembers() {
  const {
    selectedWorkspace,
    members,
    membersLoading,
    reloadMembers,
    currentMembership,
    currentRole,
  } = useWorkspace();

  const [pendingAction, setPendingAction] = useState<ConfirmAction | null>(null);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [changingRoleFor, setChangingRoleFor] = useState<string | null>(null);

  if (!selectedWorkspace) {
    return <div className="wm-empty">Select a workspace to view members.</div>;
  }

  if (membersLoading && members.length === 0) {
    return (
      <div className="wm-loading">
        <div className="wm-loading__spinner" />
        <span>Loading members…</span>
      </div>
    );
  }

  async function handleRemove() {
    if (!pendingAction || pendingAction.kind !== "remove" || !selectedWorkspace) return;
    setActing(true);
    setActionError(null);
    try {
      await workspaceMemberService.remove(selectedWorkspace.id, pendingAction.member.userId);
      setPendingAction(null);
      reloadMembers();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to remove member. Please try again."));
    } finally {
      setActing(false);
    }
  }

  async function handleLeave() {
    if (!selectedWorkspace) return;
    setActing(true);
    setActionError(null);
    try {
      await workspaceMemberService.remove(selectedWorkspace.id, currentMembership!.userId);
      setPendingAction(null);
      // Reload workspaces — user has left so it may disappear from the list
      window.location.reload();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to leave workspace. Please try again."));
      setActing(false);
    }
  }

  async function handleRoleChange(member: WorkspaceMemberListItem, newRole: "Admin" | "Member") {
    if (!selectedWorkspace) return;
    setChangingRoleFor(member.userId);
    setActionError(null);
    try {
      await workspaceMemberService.updateRole(selectedWorkspace.id, member.userId, newRole);
      reloadMembers();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update role. Please try again."));
    } finally {
      setChangingRoleFor(null);
    }
  }

  const showLeave = canLeaveWorkspace(currentRole);

  return (
    <div className="wm-panel">
      <div className="wm-header">
        <h2 className="wm-title">Members</h2>
        <span className="wm-count">{members.length}</span>
      </div>

      {actionError && (
        <InlineError message={actionError} onDismiss={() => setActionError(null)} />
      )}

      <div className="wm-list">
        {members.map((m) => {
          const isMe = m.userId === currentMembership?.userId;
          const showRemove = canRemoveMember(currentRole, m.role, isMe);
          const showRoleSelect = canChangeRole(currentRole) && m.role !== "Owner";

          return (
            <div key={m.userId} className="wm-row">
              <MemberAvatar name={m.displayName} email={m.email} />

              <div className="wm-row__info">
                <span className="wm-row__name">
                  {m.displayName || m.email}
                  {isMe && <span className="wm-row__you"> (you)</span>}
                </span>
                {m.displayName && (
                  <span className="wm-row__email">{m.email}</span>
                )}
              </div>

              <div className="wm-row__actions">
                {showRoleSelect ? (
                  <select
                    className="wm-role-select"
                    value={m.role}
                    disabled={changingRoleFor === m.userId}
                    onChange={(e) =>
                      void handleRoleChange(m, e.target.value as "Admin" | "Member")
                    }
                    aria-label={`Change role for ${m.displayName || m.email}`}
                  >
                    <option value="Admin">Admin</option>
                    <option value="Member">Member</option>
                  </select>
                ) : (
                  <RoleBadge role={m.role} />
                )}

                {showRemove && (
                  <button
                    className="wm-remove-btn"
                    onClick={() => setPendingAction({ kind: "remove", member: m })}
                    aria-label={`Remove ${m.displayName || m.email}`}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showLeave && (
        <div className="wm-leave-zone">
          <button
            className="wm-leave-btn"
            onClick={() => setPendingAction({ kind: "leave" })}
          >
            Leave workspace
          </button>
        </div>
      )}

      {pendingAction?.kind === "remove" && (
        <ConfirmDialog
          title={`Remove ${pendingAction.member.displayName || pendingAction.member.email}?`}
          description="They will lose access to this workspace and all its resources."
          confirmLabel="Remove member"
          destructive
          loading={acting}
          onConfirm={() => void handleRemove()}
          onCancel={() => { if (!acting) { setPendingAction(null); setActionError(null); } }}
        />
      )}

      {pendingAction?.kind === "leave" && (
        <ConfirmDialog
          title="Leave this workspace?"
          description="You will lose access to this workspace. The owner can re-invite you later."
          confirmLabel="Leave workspace"
          destructive
          loading={acting}
          onConfirm={() => void handleLeave()}
          onCancel={() => { if (!acting) { setPendingAction(null); setActionError(null); } }}
        />
      )}
    </div>
  );
}
