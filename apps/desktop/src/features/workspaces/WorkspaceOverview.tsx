import "./WorkspaceOverview.css";
import { useEffect, useState } from "react";
import { useWorkspace } from "../../contexts/WorkspaceContext";
import { useNavigation } from "../../contexts/NavigationContext";
import { WorkspaceMembers } from "./WorkspaceMembers";
import { CreateWorkspaceForm } from "./CreateWorkspaceForm";
import { collectionService, environmentService, collectionAnalyticsService } from "../../lib/api";

function EmptyState({
  onCreateWorkspace,
}: {
  onCreateWorkspace: () => void;
}) {
  return (
    <div className="workspace-empty">
      <div className="workspace-empty__icon">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z"/>
          <path d="M2 17l10 5 10-5"/>
          <path d="M2 12l10 5 10-5"/>
        </svg>
      </div>
      <h2 className="workspace-empty__title">Create your first workspace</h2>
      <p className="workspace-empty__desc">
        Workspaces keep your API collections, environments, and team
        all in one place.
      </p>
      <button className="workspace-empty__cta" onClick={onCreateWorkspace}>
        Create workspace
      </button>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  accent,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  accent: string;
}) {
  return (
    <div className="workspace-stat">
      <div className="workspace-stat__icon" style={{ background: accent }}>
        {icon}
      </div>
      <div className="workspace-stat__body">
        <span className="workspace-stat__value">{value}</span>
        <span className="workspace-stat__label">{label}</span>
      </div>
    </div>
  );
}

export function WorkspaceOverview() {
  const {
    selectedWorkspace,
    loading,
    error,
    reloadWorkspaces,
    setSelectedWorkspaceId,
    members,
  } = useWorkspace();
  const { navigate } = useNavigation();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [collectionCount, setCollectionCount] = useState<number | null>(null);
  const [envCount, setEnvCount] = useState<number | null>(null);
  const [requestsToday, setRequestsToday] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedWorkspace) return;

    const workspaceId = selectedWorkspace.id;
    let cancelled = false;

    // Reset stats immediately when workspace changes
    setCollectionCount(null);
    setEnvCount(null);
    setRequestsToday(null);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const from = todayStart.toISOString();
    const to = new Date().toISOString();

    // Load collections count independently
    collectionService.list(workspaceId).then((collections) => {
      if (cancelled) return;
      setCollectionCount(collections.length);

      // Load requests-today only after we have the collection list
      Promise.allSettled(
        collections.map((c) =>
          collectionAnalyticsService.getExecutionStatistics(workspaceId, c.id, { from, to })
        )
      ).then((results) => {
        if (cancelled) return;
        let total = 0;
        for (const r of results) {
          if (r.status === "fulfilled") total += r.value.totalExecutions;
        }
        setRequestsToday(total);
      }).catch(() => setRequestsToday(0));
    }).catch(() => {
      if (!cancelled) setCollectionCount(0);
    });

    // Load environment count independently
    environmentService.list(workspaceId).then((result) => {
      if (!cancelled) setEnvCount(result.environments.length);
    }).catch(() => {
      if (!cancelled) setEnvCount(0);
    });

    return () => { cancelled = true; };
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
      <>
        <EmptyState onCreateWorkspace={() => setShowCreateForm(true)} />
        {showCreateForm && (
          <CreateWorkspaceForm
            onCreated={async (workspace) => {
              setShowCreateForm(false);
              await reloadWorkspaces();
              setSelectedWorkspaceId(workspace.id);
            }}
            onCancel={() => setShowCreateForm(false)}
          />
        )}
      </>
    );
  }

  const createdDate = selectedWorkspace.createdAt
    ? new Date(selectedWorkspace.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "—";

  return (
    <div className="workspace-overview">
      <header className="workspace-overview__header">
        <div>
          <h1 className="workspace-overview__title">{selectedWorkspace.name}</h1>
          <div className="workspace-overview__meta">
            <span className="workspace-overview__slug">/{selectedWorkspace.slug}</span>
            <span className="workspace-overview__sep">·</span>
            <span className="workspace-overview__date">Created {createdDate}</span>
          </div>
        </div>
      </header>

      <div className="workspace-overview__stats">
        <StatCard
          label="Team members"
          value={String(members.length)}
          accent="rgba(99,102,241,0.12)"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          }
        />
        <StatCard
          label="Collections"
          value={collectionCount !== null ? String(collectionCount) : "—"}
          accent="rgba(16,185,129,0.12)"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
            </svg>
          }
        />
        <StatCard
          label="Environments"
          value={envCount !== null ? String(envCount) : "—"}
          accent="rgba(245,158,11,0.12)"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3"/>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
            </svg>
          }
        />
        <StatCard
          label="Requests today"
          value={requestsToday !== null ? String(requestsToday) : "—"}
          accent="rgba(59,130,246,0.12)"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
            </svg>
          }
        />
      </div>

      <div className="workspace-overview__quick-actions">
        <h2 className="workspace-overview__section-title">Quick actions</h2>
        <div className="workspace-overview__actions-grid">
          <button className="workspace-action" onClick={() => navigate({ type: "collection-explorer" })}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                <line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
              </svg>
            </div>
            <div>
              <strong>New Collection</strong>
              <span>Organise your API requests</span>
            </div>
          </button>

          <button className="workspace-action" onClick={() => navigate({ type: "workspace-invitations" })}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
            </div>
            <div>
              <strong>Invite Member</strong>
              <span>Collaborate with your team</span>
            </div>
          </button>

          <button className="workspace-action" onClick={() => navigate({ type: "workspace-environments" })}>
            <div className="workspace-action__icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 4.93a10 10 0 0 0 0 14.14"/>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07M8.46 8.46a5 5 0 0 0 0 7.07"/>
              </svg>
            </div>
            <div>
              <strong>Add Environment</strong>
              <span>Manage variables &amp; configs</span>
            </div>
          </button>
        </div>
      </div>

      <div className="workspace-overview__members-section">
        <WorkspaceMembers workspaceId={selectedWorkspace.id} />
      </div>
    </div>
  );
}
