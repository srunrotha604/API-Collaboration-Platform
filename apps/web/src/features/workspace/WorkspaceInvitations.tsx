"use client";

import "./WorkspaceInvitations.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WorkspaceInvitation } from "@apihub/api-client";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import { workspaceInvitationService } from "@/lib/api";
import { canManageMembers } from "@/lib/workspace-permissions";

function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "Pending" ? "wi-status--pending"
    : status === "Accepted" ? "wi-status--accepted"
    : status === "Revoked" ? "wi-status--revoked"
    : "wi-status--expired";
  return <span className={`wi-status ${cls}`}>{status}</span>;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

export function WorkspaceInvitations() {
  const { selectedWorkspace, currentRole } = useWorkspace();

  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"Admin" | "Member">("Member");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [lastToken, setLastToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const canManage = canManageMembers(currentRole);

  const loadInvitations = useCallback(async () => {
    if (!selectedWorkspace || !canManage) return;
    setListLoading(true);
    setListError(null);
    try {
      const list = await workspaceInvitationService.list(selectedWorkspace.id);
      setInvitations(list);
    } catch {
      setListError("Failed to load invitations.");
    } finally {
      setListLoading(false);
    }
  }, [selectedWorkspace?.id, canManage]);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !selectedWorkspace) return;
    setInviting(true);
    setInviteError(null);
    setLastToken(null);
    try {
      const created = await workspaceInvitationService.create(selectedWorkspace.id, {
        email: trimmed,
        role,
      });
      setEmail("");
      setLastToken(created.invitationToken ?? null);
      void loadInvitations();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send invitation.";
      setInviteError(msg);
    } finally {
      setInviting(false);
    }
  }

  async function handleRevoke(inv: WorkspaceInvitation) {
    if (!selectedWorkspace) return;
    setRevokingId(inv.id);
    setRevokeError(null);
    try {
      await workspaceInvitationService.revoke(selectedWorkspace.id, inv.id);
      void loadInvitations();
    } catch {
      setRevokeError("Failed to cancel invitation.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleCopy(token: string) {
    const baseUrl = window.location.origin;
    const url = `${baseUrl}/accept-invitation?token=${encodeURIComponent(token)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore — clipboard permission denied */
    }
  }

  if (!selectedWorkspace) {
    return <div className="wi-empty">Select a workspace to manage invitations.</div>;
  }

  if (!canManage) {
    return (
      <div className="wi-empty">
        Only workspace owners and admins can manage invitations.
      </div>
    );
  }

  const pending = invitations.filter((i) => i.status === "Pending");
  const past = invitations.filter((i) => i.status !== "Pending");

  return (
    <div className="wi-panel">
      {/* Invite form */}
      <section className="wi-section">
        <h2 className="wi-section-title">Invite a team member</h2>
        <div className="wi-card">
          <form className="wi-form" onSubmit={(e) => void handleInvite(e)}>
            <div className="wi-form__fields">
              <input
                ref={emailRef}
                className="wi-input"
                type="email"
                placeholder="colleague@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={inviting}
                required
                aria-label="Invitee email address"
              />
              <select
                className="wi-role-select"
                value={role}
                onChange={(e) => setRole(e.target.value as "Admin" | "Member")}
                disabled={inviting}
                aria-label="Role for invited member"
              >
                <option value="Member">Member</option>
                {currentRole === "Owner" && <option value="Admin">Admin</option>}
              </select>
              <button
                type="submit"
                className="wi-invite-btn"
                disabled={inviting || !email.trim()}
              >
                {inviting ? "Inviting…" : "Send invite"}
              </button>
            </div>
            {inviteError && <p className="wi-error">{inviteError}</p>}
          </form>

          {lastToken && (
            <div className="wi-token-banner">
              <span className="wi-token-banner__label">
                Email delivery may not be configured. Share this link manually:
              </span>
              <div className="wi-token-banner__row">
                <code className="wi-token-banner__url">
                  {`${typeof window !== "undefined" ? window.location.origin : ""}/accept-invitation?token=${lastToken}`}
                </code>
                <button
                  className="wi-token-banner__copy"
                  onClick={() => void handleCopy(lastToken)}
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Pending invitations */}
      <section className="wi-section">
        <h2 className="wi-section-title">
          Pending invitations
          {pending.length > 0 && (
            <span className="wi-section-count">{pending.length}</span>
          )}
        </h2>

        {listLoading ? (
          <div className="wi-loading">
            <div className="wi-loading__spinner" />
            <span>Loading…</span>
          </div>
        ) : listError ? (
          <p className="wi-error">{listError}</p>
        ) : pending.length === 0 ? (
          <div className="wi-card wi-empty-card">No pending invitations.</div>
        ) : (
          <div className="wi-card wi-card--flush">
            {revokeError && <p className="wi-error wi-error--padded">{revokeError}</p>}
            {pending.map((inv) => (
              <div key={inv.id} className="wi-row">
                <div className="wi-row__info">
                  <span className="wi-row__email">{inv.email}</span>
                  <span className="wi-row__meta">
                    <StatusBadge status={inv.status} />
                    <span className="wi-row__role">{inv.role}</span>
                    <span className="wi-row__date">Invited {formatDate(inv.createdAt)}</span>
                    <span className="wi-row__date">Expires {formatDate(inv.expiresAt)}</span>
                  </span>
                </div>
                <div className="wi-row__actions">
                  {inv.invitationToken && (
                    <button
                      className="wi-copy-btn"
                      onClick={() => void handleCopy(inv.invitationToken!)}
                      title="Copy invite link"
                    >
                      Copy link
                    </button>
                  )}
                  <button
                    className="wi-revoke-btn"
                    disabled={revokingId === inv.id}
                    onClick={() => void handleRevoke(inv)}
                  >
                    {revokingId === inv.id ? "Cancelling…" : "Cancel"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Past invitations */}
      {past.length > 0 && (
        <section className="wi-section">
          <h2 className="wi-section-title">Past invitations</h2>
          <div className="wi-card wi-card--flush">
            {past.map((inv) => (
              <div key={inv.id} className="wi-row wi-row--muted">
                <div className="wi-row__info">
                  <span className="wi-row__email">{inv.email}</span>
                  <span className="wi-row__meta">
                    <StatusBadge status={inv.status} />
                    <span className="wi-row__role">{inv.role}</span>
                    <span className="wi-row__date">{formatDate(inv.createdAt)}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
