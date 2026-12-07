"use client";

import "./WorkspaceOverview.css";
import { useState, useEffect } from "react";
import { useWorkspace } from "@/providers/WorkspaceProvider";
import { collectionService, environmentService } from "@/lib/api";

function StatCard({ label, value, icon, accent }: {
  label: string; value: string; icon: React.ReactNode; accent: string;
}) {
  return (
    <div className="workspace-stat">
      <div className="workspace-stat__icon" style={{ background: accent }}>{icon}</div>
      <div className="workspace-stat__body">
        <span className="workspace-stat__value">{value}</span>
        <span className="workspace-stat__label">{label}</span>
      </div>
    </div>
  );
}

export function WorkspaceOverview({
  onCreateWorkspace,
  onEditWorkspace,
  onNavigate,
}: {
  onCreateWorkspace: () => void;
  onEditWorkspace?: () => void;
  onNavigate?: (section: "collections" | "environments" | "members" | "invitations" | "settings" | "history" | "overview") => void;
}) {
  const { selectedWorkspace, loading, error, members, currentRole } = useWorkspace();
  const [collectionCount, setCollectionCount] = useState<number | null>(null);
  const [environmentCount, setEnvironmentCount] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedWorkspace) {
      setCollectionCount(null);
      setEnvironmentCount(null);
      return;
    }
    const id = selectedWorkspace.id;
    collectionService.list(id).then((cols) => setCollectionCount(cols.length)).catch(() => setCollectionCount(null));
    environmentService.list(id).then((res) => setEnvironmentCount(res.environments.length)).catch(() => setEnvironmentCount(null));
  }, [selectedWorkspace?.id]);

  if (loading) {
    return (
      <div className="workspace-loading">
        <div className="workspace-loading__spinner" />
        <span>Loading workspace…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="workspace-error">
        <strong>Failed to load workspace</strong>
        <p>{error}</p>
      </div>
    );
  }

  if (!selectedWorkspace) {
    return (
      <div className="workspace-empty">
        <div className="workspace-empty__icon">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z"/>
            <path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
          </svg>
        </div>
        <h2 className="workspace-empty__title">Create your first workspace</h2>
        <p className="workspace-empty__desc">
          Workspaces keep your API collections, environments, and team all in one place.
        </p>
        <button className="workspace-empty__cta" onClick={onCreateWorkspace}>
          Create workspace
        </button>
      </div>
    );
  }

  const createdDate = new Date(selectedWorkspace.createdAt).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric",
  });

  return (
    <div className="workspace-overview">
      <header className="workspace-overview__header">
        <div>
          <h1 className="workspace-overview__title">{selectedWorkspace.name}</h1>
          <div className="workspace-overview__meta">
            <span className="workspace-overview__slug">/{selectedWorkspace.slug}</span>
            <span className="workspace-overview__sep">·</span>
            <span>Created {createdDate}</span>
          </div>
        </div>
        {(currentRole === "Owner" || currentRole === "Admin") && onEditWorkspace && (
          <button
            className="workspace-overview__edit-btn"
            onClick={onEditWorkspace}
            aria-label="Edit workspace"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
            Edit workspace
          </button>
        )}
      </header>

      <div className="workspace-overview__stats">
        <button className="workspace-stat workspace-stat--link" onClick={() => onNavigate?.("members")}>
          <div className="workspace-stat__icon" style={{ background: "rgba(99,102,241,0.12)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <div className="workspace-stat__body">
            <span className="workspace-stat__value">{String(members.length)}</span>
            <span className="workspace-stat__label">Team members</span>
          </div>
        </button>
        <button className="workspace-stat workspace-stat--link" onClick={() => onNavigate?.("collections")}>
          <div className="workspace-stat__icon" style={{ background: "rgba(16,185,129,0.12)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
          </div>
          <div className="workspace-stat__body">
            <span className="workspace-stat__value">{collectionCount === null ? "—" : String(collectionCount)}</span>
            <span className="workspace-stat__label">Collections</span>
          </div>
        </button>
        <button className="workspace-stat workspace-stat--link" onClick={() => onNavigate?.("environments")}>
          <div className="workspace-stat__icon" style={{ background: "rgba(245,158,11,0.12)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/></svg>
          </div>
          <div className="workspace-stat__body">
            <span className="workspace-stat__value">{environmentCount === null ? "—" : String(environmentCount)}</span>
            <span className="workspace-stat__label">Environments</span>
          </div>
        </button>
        <button className="workspace-stat workspace-stat--link" onClick={() => onNavigate?.("history")}>
          <div className="workspace-stat__icon" style={{ background: "rgba(59,130,246,0.12)" }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div className="workspace-stat__body">
            <span className="workspace-stat__value">View</span>
            <span className="workspace-stat__label">Request history</span>
          </div>
        </button>
      </div>

      <div>
        <h2 className="workspace-overview__section-title">Quick actions</h2>
        <div className="workspace-overview__actions-grid">
          <button className="workspace-action" onClick={() => onNavigate?.("collections")}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
              </svg>
            </div>
            <div><strong>New Collection</strong><span>Organise your API requests</span></div>
          </button>

          <button className="workspace-action" onClick={() => onNavigate?.("invitations")}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </div>
            <div><strong>Invite Member</strong><span>Collaborate with your team</span></div>
          </button>

          <button className="workspace-action" onClick={() => onNavigate?.("environments")}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/>
              </svg>
            </div>
            <div><strong>Add Environment</strong><span>Manage variables &amp; configs</span></div>
          </button>
        </div>
      </div>

      {members.length > 0 && (
        <div>
          <h2 className="workspace-overview__section-title">Members</h2>
          <div className="workspace-members-list">
            {members.map((m) => (
              <div key={m.userId} className="workspace-member-row">
                <div className="workspace-member-avatar">
                  {m.displayName ? m.displayName.slice(0, 2).toUpperCase() : m.email.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="workspace-member-name">{m.displayName || m.email}</div>
                  {m.displayName && <div className="workspace-member-email">{m.email}</div>}
                </div>
                <span className="workspace-member-role">{m.role}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
