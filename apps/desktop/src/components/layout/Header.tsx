import { useAuth } from "../../app/providers/AuthProvider";

export function Header() {
  const { user, logout } = useAuth();

  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <span>API Development Workspace</span>

      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span>{user?.email}</span>

        <button onClick={() => void logout()}>
          Sign out
        </button>
      </div>
    </div>
  );
}
