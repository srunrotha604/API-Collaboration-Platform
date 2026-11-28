import { useState, type FormEvent } from "react";
import { workspaceInvitationService } from "../../lib/api";

interface InviteMemberFormProps {
  workspaceId: string;
  onInvited: () => void;
  onCancel: () => void;
}

export function InviteMemberForm({
  workspaceId,
  onInvited,
  onCancel,
}: InviteMemberFormProps) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"Admin" | "Member">("Member");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setLoading(true);
      setError(null);

      await workspaceInvitationService.create(workspaceId, {
        email: email.trim(),
        role,
      });

      onInvited();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to send invitation."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Invite a teammate</h2>

      <label>
        Email address
        <input
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="teammate@example.com"
          required
        />
      </label>

      <label>
        Workspace role
        <select
          value={role}
          onChange={(event) =>
            setRole(event.target.value as "Admin" | "Member")
          }
        >
          <option value="Member">Member</option>
          <option value="Admin">Admin</option>
        </select>
      </label>

      {error && <p role="alert">{error}</p>}

      <button type="button" onClick={onCancel} disabled={loading}>
        Cancel
      </button>

      <button type="submit" disabled={loading}>
        {loading ? "Sending..." : "Send invitation"}
      </button>
    </form>
  );
}
