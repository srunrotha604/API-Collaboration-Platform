export type AppCommand = {
  id: string;
  label: string;
  description?: string;
  category: "navigation" | "workspace" | "collection" | "request" | "application";
  shortcut?: string;
  keywords?: string[];
  disabled?: boolean;
  execute: () => void;
};
