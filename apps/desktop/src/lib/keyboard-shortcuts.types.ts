export interface KeyboardShortcut {
  id: string;
  label: string;
  description?: string;
  /** Key combos; "mod" = Meta on Mac, Ctrl elsewhere. e.g. ["mod+k"] */
  keys: string[];
  /** macOS-specific overrides; if provided on Mac, used instead of keys */
  macKeys?: string[];
  category: string;
  enabled?: boolean;
  /** Allow this shortcut to fire even when focus is in an input/textarea */
  permitInInput?: boolean;
  /** User can toggle this shortcut on/off in settings */
  optional?: boolean;
  execute: () => void;
}
