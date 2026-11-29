import { useState } from "react";
import { ChevronRight, Folder, FolderOpen, Trash2 } from "lucide-react";
import type { CollectionFolder } from "@apihub/types";

interface Props {
  folders: CollectionFolder[];
  onSelect: (folder: CollectionFolder) => void;
  onDelete?: (folder: CollectionFolder) => void;
  selectedFolderId?: string | null;
  level?: number;
}

export function FolderTree({
  folders,
  onSelect,
  onDelete,
  selectedFolderId,
  level = 0,
}: Props) {
  const [expanded, setExpanded] = useState<string[]>([]);

  if (folders.length === 0) return null;

  function toggle(folderId: string) {
    setExpanded((cur) =>
      cur.includes(folderId)
        ? cur.filter((id) => id !== folderId)
        : [...cur, folderId],
    );
  }

  return (
    <div className="ft">
      {folders.map((folder) => {
        const hasChildren = (folder.children?.length ?? 0) > 0;
        const isExpanded = expanded.includes(folder.id);
        const isSelected = selectedFolderId === folder.id;

        return (
          <div key={folder.id} className="ft__node">
            <div
              className={`ft__row${isSelected ? " ft__row--selected" : ""}`}
              style={{ paddingLeft: 8 + level * 16 }}
            >
              <button
                type="button"
                className="ft__expand"
                onClick={() => toggle(folder.id)}
                aria-label={isExpanded ? "Collapse" : "Expand"}
                style={{ visibility: hasChildren ? "visible" : "hidden" }}
              >
                <ChevronRight
                  className="ft__expand-icon"
                  size={12}
                  style={{ transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 150ms" }}
                />
              </button>

              <button
                type="button"
                className="ft__label"
                onClick={() => onSelect(folder)}
                aria-pressed={isSelected}
              >
                <span className="ft__folder-icon">
                  {hasChildren && isExpanded
                    ? <FolderOpen size={14} />
                    : <Folder size={14} />}
                </span>
                <span className="ft__folder-name">{folder.name}</span>
              </button>

              {onDelete && (
                <button
                  type="button"
                  className="ft__delete-btn"
                  title="Delete folder"
                  onClick={(e) => { e.stopPropagation(); onDelete(folder); }}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>

            {hasChildren && isExpanded && (
              <FolderTree
                folders={folder.children!}
                onSelect={onSelect}
                onDelete={onDelete}
                selectedFolderId={selectedFolderId}
                level={level + 1}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
