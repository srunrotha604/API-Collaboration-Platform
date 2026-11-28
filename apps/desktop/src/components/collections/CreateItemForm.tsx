import { useState } from "react";

interface Props {
  placeholder: string;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
}

export function CreateItemForm({ placeholder, onSubmit, onCancel }: Props) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    const trimmedName = name.trim();

    if (!trimmedName) return;

    setSaving(true);
    setError(null);

    try {
      await onSubmit(trimmedName);
    } catch {
      setError("Unable to create item. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder={placeholder}
        maxLength={100}
        disabled={saving}
        autoFocus
      />

      {error && <p role="alert">{error}</p>}

      <button type="submit" disabled={saving || !name.trim()}>
        {saving ? "Creating..." : "Create"}
      </button>

      <button type="button" onClick={onCancel} disabled={saving}>
        Cancel
      </button>
    </form>
  );
}
