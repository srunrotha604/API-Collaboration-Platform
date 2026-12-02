import { useEffect, useRef, useState } from "react";
import "./WorkspaceSwitcher.css";

export interface WorkspaceOption {
  id: string;
  name: string;
  slug: string;
}

export interface WorkspaceSwitcherProps {
  workspaces: WorkspaceOption[];
  selectedWorkspaceId: string;
  onChange: (workspaceId: string) => void;
  loading?: boolean;
  onCreateWorkspace?: () => void;
}

export function WorkspaceSwitcher({
  workspaces,
  selectedWorkspaceId,
  onChange,
  loading = false,
  onCreateWorkspace,
}: WorkspaceSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = workspaces.find((w) => w.id === selectedWorkspaceId);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div className="apihub-workspace-switcher" ref={containerRef}>
      <span className="apihub-workspace-switcher__label">Workspace</span>

      <button
        type="button"
        className="apihub-workspace-switcher__trigger"
        disabled={loading}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="apihub-workspace-switcher__trigger-name">
          {loading ? "Loading..." : (selected?.name ?? "Select workspace")}
        </span>
        <span className="apihub-workspace-switcher__chevron">▾</span>
      </button>

      {open && (
        <div className="apihub-workspace-switcher__dropdown" role="menu">
          {workspaces.length === 0 && (
            <div className="apihub-workspace-switcher__empty">
              No workspaces available
            </div>
          )}

          {workspaces.map((workspace) => (
            <button
              key={workspace.id}
              type="button"
              role="menuitem"
              className={`apihub-workspace-switcher__option${
                workspace.id === selectedWorkspaceId
                  ? " apihub-workspace-switcher__option--selected"
                  : ""
              }`}
              onClick={() => {
                onChange(workspace.id);
                setOpen(false);
              }}
            >
              {workspace.name}
            </button>
          ))}

          {onCreateWorkspace && (
            <button
              type="button"
              role="menuitem"
              className="workspace-switcher__create"
              onClick={() => {
                setOpen(false);
                onCreateWorkspace();
              }}
            >
              <span>+</span>
              Create workspace
            </button>
          )}
        </div>
      )}
    </div>
  );
}
