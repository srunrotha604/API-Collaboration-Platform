import "./BodyEditor.css";
import { useState } from "react";
import type { ApiRequestFormDataItem } from "@apihub/api-client";
import { formatJson, validateJson } from "../../lib/json";

type BodyType = "none" | "json" | "raw" | "form-data";

interface BodyEditorProps {
  bodyType: string | null;
  body: string;
  formData: ApiRequestFormDataItem[];
  onBodyTypeChange: (type: BodyType) => void;
  onBodyChange: (body: string) => void;
  onFormDataChange: (items: ApiRequestFormDataItem[]) => void;
}

export function BodyEditor({
  bodyType,
  body,
  formData,
  onBodyTypeChange,
  onBodyChange,
  onFormDataChange,
}: BodyEditorProps) {
  const selectedType = (bodyType ?? "none") as BodyType;

  const [jsonError, setJsonError] = useState<string | null>(null);

  function handleJsonChange(value: string) {
    onBodyChange(value);
    setJsonError(validateJson(value));
  }

  function handleFormatJson() {
    try {
      onBodyChange(formatJson(body));
      setJsonError(null);
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : "Invalid JSON");
    }
  }

  function addFormDataItem() {
    onFormDataChange([
      ...formData,
      { key: "", value: "", type: "text", fileId: null, fileName: null, contentType: null },
    ]);
  }

  function updateFormDataItem(index: number, changes: Partial<ApiRequestFormDataItem>) {
    onFormDataChange(formData.map((item, i) => (i === index ? { ...item, ...changes } : item)));
  }

  function removeFormDataItem(index: number) {
    onFormDataChange(formData.filter((_, i) => i !== index));
  }

  return (
    <section className="be">
      <div className="be__type-row">
        <label className="be__type-label" htmlFor="body-type">Body type</label>
        <select
          id="body-type"
          className="be__type-select"
          value={selectedType}
          onChange={(e) => onBodyTypeChange(e.target.value as BodyType)}
        >
          <option value="none">None</option>
          <option value="json">JSON</option>
          <option value="raw">Raw</option>
          <option value="form-data">Form Data</option>
        </select>
      </div>

      {selectedType === "json" && (
        <div className="be__json-editor">
          <div className="be__json-toolbar">
            <button type="button" className="be__json-format-btn" onClick={handleFormatJson}>
              Format JSON
            </button>
          </div>
          <textarea
            className={`be__textarea${jsonError ? " be__textarea--error" : ""}`}
            value={body}
            onChange={(e) => handleJsonChange(e.target.value)}
            placeholder={'{\n  "key": "value"\n}'}
            rows={12}
            spellCheck={false}
          />
          {jsonError && (
            <div className="be__json-error" role="alert">{jsonError}</div>
          )}
        </div>
      )}

      {selectedType === "raw" && (
        <textarea
          className="be__textarea"
          value={body}
          onChange={(e) => onBodyChange(e.target.value)}
          placeholder="Enter request body…"
          rows={12}
          spellCheck={false}
        />
      )}

      {selectedType === "form-data" && (
        <div className="be__form-data">
          <div className="be__form-data-header">
            <span>Key</span>
            <span>Type</span>
            <span>Value</span>
            <span />
          </div>

          {formData.map((item, index) => (
            <div className="be__form-data-row" key={index}>
              <input
                className="be__fd-input"
                value={item.key}
                placeholder="Key"
                onChange={(e) => updateFormDataItem(index, { key: e.target.value })}
              />

              <select
                className="be__fd-type-select"
                value={item.type}
                onChange={(e) => updateFormDataItem(index, { type: e.target.value })}
              >
                <option value="text">Text</option>
                <option value="file">File</option>
              </select>

              {item.type === "text" ? (
                <input
                  className="be__fd-input"
                  value={item.value ?? ""}
                  placeholder="Value"
                  onChange={(e) => updateFormDataItem(index, { value: e.target.value })}
                />
              ) : (
                <span className="be__fd-file-placeholder">
                  {item.fileName ?? "File upload not connected yet"}
                </span>
              )}

              <button
                type="button"
                className="be__fd-remove-btn"
                onClick={() => removeFormDataItem(index)}
              >
                Remove
              </button>
            </div>
          ))}

          <button type="button" className="be__fd-add-btn" onClick={addFormDataItem}>
            + Add form field
          </button>
        </div>
      )}

      {selectedType === "none" && (
        <p className="be__none-hint">No body will be sent with this request.</p>
      )}
    </section>
  );
}
