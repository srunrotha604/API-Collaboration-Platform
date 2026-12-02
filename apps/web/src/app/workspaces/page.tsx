"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import {
  AppLayout,
  WorkspaceSidebar,
  WorkspaceSwitcher,
  type WorkspaceSection,
} from "@apihub/ui";
import { useAuth } from "@/providers/AuthProvider";
import { WorkspaceProvider, useWorkspace } from "@/providers/WorkspaceProvider";
import { RealtimeProvider } from "@/providers/RealtimeProvider";
import { NotificationProvider } from "@/providers/NotificationProvider";
import { WebSettingsProvider } from "@/providers/WebSettingsProvider";
// WorkspaceOverview is the default section — load it eagerly.
import { WorkspaceOverview } from "@/features/workspace/WorkspaceOverview";
import { WebHeader } from "@/components/layout/WebHeader";
import { workspaceService } from "@/lib/api";

// ── Section loading placeholder ─────────────────────────────
function SectionFallback() {
  return (
    <div style={{
      padding: "clamp(16px, 3vw, 32px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      minHeight: "200px",
    }}>
      <div style={{
        width: 24, height: 24, borderRadius: "50%",
        border: "2.5px solid #e2e8f0", borderTopColor: "#6366f1",
        animation: "spin 0.7s linear infinite",
      }} />
    </div>
  );
}

// ── Heavy sections — split into separate JS chunks ──────────
// Each section is only downloaded when the user first navigates to it.

const CollectionExplorer = dynamic(
  () => import("@/features/collections/CollectionExplorer").then((m) => ({ default: m.CollectionExplorer })),
  { ssr: false, loading: SectionFallback },
);

const EnvironmentManager = dynamic(
  () => import("@/features/environments/EnvironmentManager").then((m) => ({ default: m.EnvironmentManager })),
  { ssr: false, loading: SectionFallback },
);

const HistorySection = dynamic(
  () => import("@/features/history/HistorySection").then((m) => ({ default: m.HistorySection })),
  { ssr: false, loading: SectionFallback },
);

const WorkspaceSettings = dynamic(
  () => import("@/features/workspace/WorkspaceSettings").then((m) => ({ default: m.WorkspaceSettings })),
  { ssr: false, loading: SectionFallback },
);

const WorkspaceMembers = dynamic(
  () => import("@/features/workspace/WorkspaceMembers").then((m) => ({ default: m.WorkspaceMembers })),
  { ssr: false, loading: SectionFallback },
);

const WorkspaceInvitations = dynamic(
  () => import("@/features/workspace/WorkspaceInvitations").then((m) => ({ default: m.WorkspaceInvitations })),
  { ssr: false, loading: SectionFallback },
);

// GlobalSearchDialog is opened only on Cmd+K — always lazy.
const GlobalSearchDialog = dynamic(
  () => import("@/features/global-search/GlobalSearchDialog").then((m) => ({ default: m.GlobalSearchDialog })),
  { ssr: false },
);

// ── Create workspace modal ──────────────────────────────────

function CreateWorkspaceModal({
  onCreated,
  onCancel,
}: {
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    try {
      const created = await workspaceService.create({ name: trimmed });
      onCreated(created.id);
    } catch {
      setError("Failed to create workspace.");
      setSaving(false);
    }
  }

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 500,
      background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "16px",
    }}>
      <div style={{
        background: "var(--modal-bg, #fff)", borderRadius: "16px", padding: "32px",
        width: "100%", maxWidth: "420px", boxShadow: "0 24px 64px rgba(0,0,0,0.25)",
        maxHeight: "calc(100vh - 32px)", overflowY: "auto",
      }}>
        <h2 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: 700 }}>New workspace</h2>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
            placeholder="Workspace name"
            maxLength={100}
            disabled={saving}
            style={{
              width: "100%", padding: "10px 12px", borderRadius: "8px",
              border: "1px solid #e2e8f0", fontSize: "14px", outline: "none",
              background: "transparent", color: "inherit", boxSizing: "border-box",
            }}
          />
          {error && <p style={{ color: "#dc2626", fontSize: "13px", margin: "8px 0 0" }}>{error}</p>}
          <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              style={{
                flex: 1, padding: "10px", background: "#6366f1", color: "#fff",
                border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: 600,
                cursor: saving || !name.trim() ? "not-allowed" : "pointer", opacity: saving || !name.trim() ? 0.6 : 1,
              }}
            >
              {saving ? "Creating…" : "Create"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              style={{
                flex: 1, padding: "10px", background: "transparent", color: "#64748b",
                border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "14px", cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Edit workspace modal ────────────────────────────────────

function EditWorkspaceModal({
  currentName,
  onSaved,
  onCancel,
}: {
  currentName: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { selectedWorkspace, reloadWorkspaces } = useWorkspace();
  const [name, setName] = useState(currentName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !selectedWorkspace) return;
    setSaving(true);
    setError(null);
    try {
      await workspaceService.update(selectedWorkspace.id, { name: trimmed });
      await reloadWorkspaces();
      onSaved();
    } catch {
      setError("Failed to update workspace.");
      setSaving(false);
    }
  }

  return (
    <div style={{
      position: "fixed", inset: 0, zIndex: 500,
      background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      padding: "16px",
    }}>
      <div style={{
        background: "var(--modal-bg, #fff)", borderRadius: "16px", padding: "32px",
        width: "100%", maxWidth: "420px", boxShadow: "0 24px 64px rgba(0,0,0,0.25)",
        maxHeight: "calc(100vh - 32px)", overflowY: "auto",
      }}>
        <h2 style={{ margin: "0 0 20px", fontSize: "18px", fontWeight: 700 }}>Edit workspace</h2>
        <form onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }}
            placeholder="Workspace name"
            maxLength={100}
            disabled={saving}
            style={{
              width: "100%", padding: "10px 12px", borderRadius: "8px",
              border: "1px solid #e2e8f0", fontSize: "14px", outline: "none",
              background: "transparent", color: "inherit", boxSizing: "border-box",
            }}
          />
          {error && <p style={{ color: "#dc2626", fontSize: "13px", margin: "8px 0 0" }}>{error}</p>}
          <div style={{ display: "flex", gap: "10px", marginTop: "20px" }}>
            <button
              type="submit"
              disabled={saving || !name.trim() || name.trim() === currentName}
              style={{
                flex: 1, padding: "10px", background: "#6366f1", color: "#fff",
                border: "none", borderRadius: "8px", fontSize: "14px", fontWeight: 600,
                cursor: (saving || !name.trim() || name.trim() === currentName) ? "not-allowed" : "pointer",
                opacity: (saving || !name.trim() || name.trim() === currentName) ? 0.6 : 1,
              }}
            >
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              style={{
                flex: 1, padding: "10px", background: "transparent", color: "#64748b",
                border: "1px solid #e2e8f0", borderRadius: "8px", fontSize: "14px", cursor: "pointer",
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Workspace content ───────────────────────────────────────

function WorkspaceContent({
  section,
  onCreateWorkspace,
  onEditWorkspace,
  onWorkspaceDeleted,
  onNavigate,
}: {
  section: WorkspaceSection;
  onCreateWorkspace: () => void;
  onEditWorkspace: () => void;
  onWorkspaceDeleted: () => void;
  onNavigate: (section: WorkspaceSection) => void;
}) {
  const { selectedWorkspace } = useWorkspace();

  switch (section) {
    case "overview":
      return (
        <WorkspaceOverview
          onCreateWorkspace={onCreateWorkspace}
          onEditWorkspace={onEditWorkspace}
          onNavigate={onNavigate}
        />
      );
    case "collections":
      return selectedWorkspace
        ? <CollectionExplorer key={selectedWorkspace.id} workspaceId={selectedWorkspace.id} />
        : <div style={{ padding: "32px", color: "#64748b" }}>Select a workspace to view collections.</div>;
    case "environments":
      return selectedWorkspace
        ? <EnvironmentManager key={selectedWorkspace.id} workspaceId={selectedWorkspace.id} />
        : <div style={{ padding: "32px", color: "#64748b" }}>Select a workspace to manage environments.</div>;
    case "history":
      return selectedWorkspace
        ? <HistorySection workspaceId={selectedWorkspace.id} />
        : <div style={{ padding: "32px", color: "#64748b" }}>Select a workspace to view history.</div>;
    case "members":
      return (
        <div style={{ padding: "clamp(16px, 3vw, 32px)" }}>
          <WorkspaceMembers />
        </div>
      );
    case "invitations":
      return (
        <div style={{ padding: "clamp(16px, 3vw, 32px)" }}>
          <WorkspaceInvitations />
        </div>
      );
    case "settings":
      return (
        <div style={{ padding: "clamp(16px, 3vw, 32px)" }}>
          <WorkspaceSettings onDeleted={onWorkspaceDeleted} />
        </div>
      );
    default:
      return (
        <WorkspaceOverview
          onCreateWorkspace={onCreateWorkspace}
          onEditWorkspace={onEditWorkspace}
          onNavigate={onNavigate}
        />
      );
  }
}

// ── Inner shell (uses workspace context) ───────────────────

function AppShell() {
  const { workspaces, selectedWorkspaceId, selectedWorkspace, setSelectedWorkspaceId, loading, reloadWorkspaces } = useWorkspace();
  const [activeSection, setActiveSection] = useState<WorkspaceSection>("overview");
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showSearch, setShowSearch] = useState(false);

  // Cmd+K / Ctrl+K opens global search
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setShowSearch((v) => !v);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleWorkspaceDeleted = useCallback(() => {
    setActiveSection("overview");
  }, []);

  const handleWorkspaceSwitched = useCallback((id: string) => {
    setSelectedWorkspaceId(id);
    setActiveSection("overview");
  }, [setSelectedWorkspaceId]);

  const handleOpenCreate = useCallback(() => setShowCreate(true), []);
  const handleOpenEdit = useCallback(() => setShowEdit(true), []);

  return (
    <>
      <AppLayout
        sidebar={
          <>
            <WorkspaceSwitcher
              workspaces={workspaces.map((w) => ({ id: w.id, name: w.name, slug: w.slug }))}
              selectedWorkspaceId={selectedWorkspaceId ?? ""}
              loading={loading}
              onChange={handleWorkspaceSwitched}
              onCreateWorkspace={handleOpenCreate}
            />
            <WorkspaceSidebar
              activeSection={activeSection}
              onNavigate={setActiveSection}
            />
          </>
        }
        header={<WebHeader />}
      >
        <WorkspaceContent
          section={activeSection}
          onCreateWorkspace={handleOpenCreate}
          onEditWorkspace={handleOpenEdit}
          onWorkspaceDeleted={handleWorkspaceDeleted}
          onNavigate={setActiveSection}
        />
      </AppLayout>

      {showCreate && (
        <CreateWorkspaceModal
          onCreated={async (id) => {
            setShowCreate(false);
            await reloadWorkspaces();
            setSelectedWorkspaceId(id);
          }}
          onCancel={() => setShowCreate(false)}
        />
      )}

      {showEdit && selectedWorkspace && (
        <EditWorkspaceModal
          currentName={selectedWorkspace.name}
          onSaved={() => setShowEdit(false)}
          onCancel={() => setShowEdit(false)}
        />
      )}

      {showSearch && (
        <GlobalSearchDialog
          onClose={() => setShowSearch(false)}
          workspaces={workspaces}
          selectedWorkspaceId={selectedWorkspaceId}
          onSelectWorkspace={(id) => {
            setSelectedWorkspaceId(id);
            setActiveSection("overview");
          }}
          onNavigate={(section) => setActiveSection(section)}
        />
      )}
    </>
  );
}

// ── Page ────────────────────────────────────────────────────

export default function WorkspacesPage() {
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) router.replace("/login");
  }, [user, router]);

  if (!user) return null;

  return (
    <WorkspaceProvider>
      <WebSettingsProvider>
        <RealtimeProvider>
          <NotificationProvider>
            <AppShell />
          </NotificationProvider>
        </RealtimeProvider>
      </WebSettingsProvider>
    </WorkspaceProvider>
  );
}
