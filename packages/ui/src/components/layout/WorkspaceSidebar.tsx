import "./WorkspaceSidebar.css";

export type WorkspaceSection =
  | "overview"
  | "collections"
  | "environments"
  | "history"
  | "members"
  | "invitations"
  | "settings";

export interface WorkspaceSidebarProps {
  activeSection: WorkspaceSection;
  onNavigate: (section: WorkspaceSection) => void;
}

const navigationItems: {
  id: WorkspaceSection;
  label: string;
}[] = [
  { id: "overview", label: "Overview" },
  { id: "collections", label: "Collections" },
  { id: "environments", label: "Environments" },
  { id: "history", label: "History" },
  { id: "members", label: "Members" },
  { id: "invitations", label: "Invitations" },
  { id: "settings", label: "Settings" },
];

export function WorkspaceSidebar({
  activeSection,
  onNavigate,
}: WorkspaceSidebarProps) {
  return (
    <div className="apihub-sidebar">
      <div className="apihub-sidebar__brand">
        APIHub
      </div>

      <nav className="apihub-sidebar__navigation">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`apihub-sidebar__item ${
              activeSection === item.id
                ? "apihub-sidebar__item--active"
                : ""
            }`}
            aria-current={
              activeSection === item.id ? "page" : undefined
            }
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
