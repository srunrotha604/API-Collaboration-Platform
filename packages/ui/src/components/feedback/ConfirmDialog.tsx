import "./ConfirmDialog.css";

export interface ConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Renders the confirm button in red and shows a warning icon. */
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <div
      className="cd-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !loading) onCancel(); }}
    >
      <div
        className="cd"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cd-title"
        aria-describedby="cd-description"
      >
        <div className={`cd__icon ${destructive ? "cd__icon--destructive" : "cd__icon--default"}`}>
          {destructive ? "⚠" : "?"}
        </div>

        <h2 id="cd-title" className="cd__title">{title}</h2>
        <p id="cd-description" className="cd__description">{description}</p>

        <div className="cd__actions">
          <button
            type="button"
            className="cd__cancel-btn"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`cd__confirm-btn ${
              destructive ? "cd__confirm-btn--destructive" : "cd__confirm-btn--default"
            }`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
