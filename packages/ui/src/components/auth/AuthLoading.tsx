import "./AuthLoading.css";

export interface AuthLoadingProps {
  message?: string;
}

export function AuthLoading({
  message = "Restoring your session...",
}: AuthLoadingProps) {
  return (
    <div className="apihub-auth-loading" role="status">
      <div className="apihub-auth-loading__spinner" />
      <p>{message}</p>
    </div>
  );
}
