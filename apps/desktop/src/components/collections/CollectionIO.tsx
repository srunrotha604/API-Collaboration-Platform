import "./CollectionIO.css";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Download, FileJson, FolderOpen, Upload, X } from "lucide-react";
import type { Collection } from "@apihub/types";
import { exportCollection, importCollectionFromFile, type ImportProgress } from "../../lib/collection-io";

// ── Export ─────────────────────────────────────────────────────────────────

interface ExportProps {
  workspaceId: string;
  collections: Collection[];
  onClose: () => void;
}

export function CollectionExportDialog({ workspaceId, collections, onClose }: ExportProps) {
  const [selectedId, setSelectedId] = useState(collections[0]?.id ?? "");
  const [status, setStatus] = useState("");
  const [exporting, setExporting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleExport() {
    const col = collections.find((c) => c.id === selectedId);
    if (!col) return;
    setExporting(true);
    setDone(false);
    try {
      await exportCollection(workspaceId, col, setStatus);
      setDone(true);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  }

  return createPortal(
    <div className="cio__backdrop" onClick={onClose}>
      <div className="cio__dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cio__header">
          <h2 className="cio__title">Export Collection</h2>
          <button type="button" className="cio__close" onClick={onClose}><X size={16} /></button>
        </div>

        <p className="cio__subtitle">Downloads a Postman Collection v2.1 JSON — works with Postman, Insomnia, Bruno, Thunder Client.</p>

        <label className="cio__label">Collection</label>
        <select
          className="cio__select"
          value={selectedId}
          onChange={(e) => { setSelectedId(e.target.value); setDone(false); setStatus(""); }}
        >
          {collections.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {status && (
          <p className={`cio__status ${done ? "cio__status--ok" : ""}`}>{status}</p>
        )}

        <div className="cio__actions">
          <button type="button" className="cio__btn-cancel" onClick={onClose}>Close</button>
          <button
            type="button"
            className="cio__btn-primary"
            onClick={() => void handleExport()}
            disabled={exporting || !selectedId}
          >
            {exporting ? "Exporting…" : done ? "Export again" : <><Download size={13} /> Export</>}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Import ─────────────────────────────────────────────────────────────────

interface ImportProps {
  workspaceId: string;
  onImported: (collection: Collection) => void;
  onClose: () => void;
}

export function CollectionImportDialog({ workspaceId, onImported, onClose }: ImportProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setError(null);
    setDone(false);
    setProgress(null);
  }

  async function handleImport() {
    if (!file) return;
    setError(null);
    setDone(false);
    setProgress({ total: 0, done: 0, current: "Parsing file…" });
    try {
      const col = await importCollectionFromFile(workspaceId, file, setProgress);
      setDone(true);
      onImported(col);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setProgress(null);
    }
  }

  const pct = progress && progress.total > 0
    ? Math.round((progress.done / progress.total) * 100)
    : null;

  return createPortal(
    <div className="cio__backdrop" onClick={!progress ? onClose : undefined}>
      <div className="cio__dialog" onClick={(e) => e.stopPropagation()}>
        <div className="cio__header">
          <h2 className="cio__title">Import Collection</h2>
          {!progress && <button type="button" className="cio__close" onClick={onClose}><X size={16} /></button>}
        </div>

        <p className="cio__subtitle">Accepts Postman Collection v2.1 JSON. Headers, body, query params, and folder structure are preserved.</p>

        <div
          className={`cio__dropzone ${file ? "cio__dropzone--has-file" : ""}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.files[0];
            if (f) { setFile(f); setError(null); setDone(false); setProgress(null); }
          }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".json"
            style={{ display: "none" }}
            onChange={handleFileChange}
          />
          {file ? (
            <div className="cio__file-info">
              <FileJson size={18} className="cio__file-icon" />
              <span className="cio__file-name">{file.name}</span>
              <span className="cio__file-size">{(file.size / 1024).toFixed(1)} KB</span>
            </div>
          ) : (
            <div className="cio__dropzone-hint">
              <FolderOpen size={28} className="cio__dropzone-icon" />
              <span>Drop a JSON file here or <u>browse</u></span>
            </div>
          )}
        </div>

        {progress && (
          <div className="cio__progress">
            <div className="cio__progress-bar">
              <div
                className="cio__progress-fill"
                style={{ width: pct !== null ? `${pct}%` : "100%" }}
              />
            </div>
            <p className="cio__progress-label">
              {done ? <><Check size={13} /> Import complete</> : progress.current}
              {pct !== null && !done && ` (${progress.done}/${progress.total})`}
            </p>
          </div>
        )}

        {error && <p className="cio__error">{error}</p>}

        <div className="cio__actions">
          <button type="button" className="cio__btn-cancel" onClick={onClose} disabled={!!progress && !done && !error}>
            {done || error ? "Close" : "Cancel"}
          </button>
          {!done && (
            <button
              type="button"
              className="cio__btn-primary"
              onClick={() => void handleImport()}
              disabled={!file || (!!progress && !error)}
            >
              {progress && !error ? "Importing…" : <><Upload size={13} /> Import</>}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
