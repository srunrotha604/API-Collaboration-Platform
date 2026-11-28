import "./AuthNavigation.css";

export type AuthPage =
  | "login"
  | "register"
  | "forgot-password"
  | "confirm-email"
  | "reset-password";

export interface AuthNavigationProps {
  currentPage: AuthPage;
  onNavigate: (page: AuthPage) => void;
}

const navigationItems: {
  page: AuthPage;
  label: string;
}[] = [
  { page: "login", label: "Sign in" },
  { page: "register", label: "Create account" },
  { page: "forgot-password", label: "Forgot password?" },
  { page: "confirm-email", label: "Confirm email" },
  { page: "reset-password", label: "Reset password" },
];

export function AuthNavigation({
  currentPage,
  onNavigate,
}: AuthNavigationProps) {
  return (
    <nav className="apihub-auth-navigation" aria-label="Authentication">
      {navigationItems.map((item) => (
        <button
          key={item.page}
          type="button"
          onClick={() => onNavigate(item.page)}
          aria-current={currentPage === item.page ? "page" : undefined}
          disabled={currentPage === item.page}
        >
          {item.label}
        </button>
      ))}
    </nav>
  );
}
