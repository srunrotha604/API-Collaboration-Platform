import "./KeyValueEditor.css";
import { useState } from "react";

export interface KeyValueItem {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

interface KeyValueEditorProps {
  value: KeyValueItem[];
  onChange: (items: KeyValueItem[]) => void;
  keyPlaceholder?: string;
  valuePlaceholder?: string;
  addLabel?: string;
}

export function KeyValueEditor({
  value,
  onChange,
  keyPlaceholder = "Key",
  valuePlaceholder = "Value",
  addLabel = "Add item",
}: KeyValueEditorProps) {
  const [showDisabled, setShowDisabled] = useState(true);

  function updateItem(id: string, changes: Partial<KeyValueItem>) {
    onChange(value.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  function addItem() {
    onChange([...value, { id: crypto.randomUUID(), key: "", value: "", enabled: true }]);
  }

  function removeItem(id: string) {
    onChange(value.filter((item) => item.id !== id));
  }

  const visibleItems = showDisabled ? value : value.filter((item) => item.enabled);

  return (
    <div className="kve">
      <label className="kve__filter">
        <input
          type="checkbox"
          className="kve__filter-check"
          checked={showDisabled}
          onChange={(e) => setShowDisabled(e.target.checked)}
        />
        Show disabled items
      </label>

      <div className="kve__header">
        <span>Enabled</span>
        <span>Key</span>
        <span>Value</span>
        <span />
      </div>

      {visibleItems.map((item) => (
        <div className="kve__row" key={item.id}>
          <input
            type="checkbox"
            className="kve__checkbox"
            checked={item.enabled}
            onChange={(e) => updateItem(item.id, { enabled: e.target.checked })}
          />

          <input
            className={`kve__input${!item.enabled ? " kve__input--disabled" : ""}`}
            value={item.key}
            placeholder={keyPlaceholder}
            onChange={(e) => updateItem(item.id, { key: e.target.value })}
          />

          <input
            className={`kve__input${!item.enabled ? " kve__input--disabled" : ""}`}
            value={item.value}
            placeholder={valuePlaceholder}
            onChange={(e) => updateItem(item.id, { value: e.target.value })}
          />

          <button type="button" className="kve__remove-btn" onClick={() => removeItem(item.id)}>
            Remove
          </button>
        </div>
      ))}

      <button type="button" className="kve__add-btn" onClick={addItem}>
        + {addLabel}
      </button>
    </div>
  );
}
