import { useState, type FormEvent } from "react";
import { workspaceInvitationService } from "../../lib/api";

interface AcceptInvitationProps {
  token: string;
  onAccepted: (workspaceId: string) => void;
  onDismiss: () => void;
}

export function AcceptInvitation({
  token,
  onAccepted,
  onDismiss,
}: AcceptInvitationProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setLoading(true);
      setError(null);

      const result = await workspaceInvitationService.accept({ token });

      onAccepted(result.workspaceId);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to accept invitation."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h1>Join workspace</h1>
      <p>You've been invited to collaborate on a workspace.</p>

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={loading || !token}>
        {loading ? "Joining..." : "Accept invitation"}
      </button>

      <button type="button" onClick={onDismiss} disabled={loading}>
        Dismiss
      </button>
    </form>
  );
}
