import { useAuth } from "./providers/AuthProvider";
import { LoginPage } from "../features/auth/LoginPage";
import { Button } from "@apihub/ui";

function App() {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return <p>Restoring your session...</p>;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <main>
      <h1>Welcome to APIHub</h1>
      <p>Signed in as {user.email}</p>

      <Button variant="secondary" onClick={() => void logout()}>
        Sign out
      </Button>
    </main>
  );
}

export default App;
