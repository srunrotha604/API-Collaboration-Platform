export type SettingsSection =
  | "appearance"
  | "editor"
  | "requests"
  | "general"
  | "keyboard-shortcuts"
  | "data-recovery"
  | "performance"
  | "updates"
  | "about";

export interface SettingsNavItem {
  section: SettingsSection;
  label: string;
  description: string;
}

export const SETTINGS_NAV: SettingsNavItem[] = [
  {
    section: "appearance",
    label: "Appearance",
    description: "Theme and accent color",
  },
  {
    section: "editor",
    label: "Editor",
    description: "Font size, tab size, word wrap, and minimap",
  },
  {
    section: "requests",
    label: "Requests",
    description: "Timeout, follow redirects, and response preview limit",
  },
  {
    section: "general",
    label: "General",
    description: "Launch at startup and confirm before delete",
  },
  {
    section: "keyboard-shortcuts",
    label: "Keyboard Shortcuts",
    description: "View and toggle keyboard shortcuts",
  },
  {
    section: "data-recovery",
    label: "Data Recovery",
    description: "Database integrity checks, backups, and restore",
  },
  {
    section: "performance",
    label: "Performance",
    description: "Startup timing, cache usage, and sync durations",
  },
  {
    section: "updates",
    label: "Updates",
    description: "Release channel, check for updates, and download",
  },
  {
    section: "about",
    label: "About",
    description: "Version, platform, schema, and local data",
  },
];

/** Flat list of searchable setting entries. */
export interface SettingEntry {
  section: SettingsSection;
  name: string;
  keywords: string[];
}

export const SETTINGS_INDEX: SettingEntry[] = [
  // Appearance
  { section: "appearance", name: "Theme", keywords: ["theme", "dark", "light", "system", "color", "mode"] },
  { section: "appearance", name: "Accent Color", keywords: ["accent", "color", "indigo", "blue", "purple", "green", "orange", "red"] },

  // Editor
  { section: "editor", name: "Font Size", keywords: ["font", "size", "text", "editor", "px"] },
  { section: "editor", name: "Tab Size", keywords: ["tab", "indent", "spaces", "editor"] },
  { section: "editor", name: "Word Wrap", keywords: ["word", "wrap", "line", "scroll", "editor"] },
  { section: "editor", name: "Minimap", keywords: ["minimap", "overview", "scroll", "editor"] },

  // Requests
  { section: "requests", name: "Follow Redirects", keywords: ["redirect", "follow", "http", "request"] },
  { section: "requests", name: "Request Timeout", keywords: ["timeout", "time", "seconds", "request", "execution"] },
  { section: "requests", name: "Response Preview Limit", keywords: ["preview", "limit", "response", "kb", "mb", "truncate", "body"] },

  // General
  { section: "general", name: "Launch at Startup", keywords: ["startup", "launch", "start", "login", "autostart", "boot"] },
  { section: "general", name: "Confirm Before Delete", keywords: ["confirm", "delete", "dialog", "warning", "confirmation"] },

  // Keyboard shortcuts
  { section: "keyboard-shortcuts", name: "Keyboard Shortcuts", keywords: ["keyboard", "shortcut", "keybinding", "hotkey", "ctrl", "cmd"] },

  // Data recovery
  { section: "data-recovery", name: "Database Integrity Check", keywords: ["database", "integrity", "check", "health", "pragma", "corrupt", "repair"] },
  { section: "data-recovery", name: "Create Backup", keywords: ["backup", "export", "save", "database", "recovery"] },
  { section: "data-recovery", name: "Restore Backup", keywords: ["restore", "recovery", "backup", "rollback", "database"] },
  { section: "data-recovery", name: "Cache Size", keywords: ["cache", "size", "storage", "disk", "database", "vacuum"] },

  // Performance
  { section: "performance", name: "Startup Time", keywords: ["startup", "launch", "boot", "performance", "speed", "slow", "timing"] },
  { section: "performance", name: "Cache Usage", keywords: ["cache", "database", "storage", "size", "performance"] },
  { section: "performance", name: "Sync Duration", keywords: ["sync", "synchronization", "duration", "performance", "speed"] },
  { section: "performance", name: "Memory Usage", keywords: ["memory", "heap", "ram", "performance", "diagnostics"] },
  { section: "performance", name: "Screen Load Times", keywords: ["screen", "load", "render", "performance", "slow", "diagnostics"] },

  // Updates
  { section: "updates", name: "Release Channel", keywords: ["channel", "stable", "beta", "development", "update", "release"] },
  { section: "updates", name: "Check for Updates", keywords: ["update", "check", "new version", "upgrade", "download"] },
  { section: "updates", name: "Auto Check", keywords: ["auto", "automatic", "update", "check", "background"] },

  // About
  { section: "about", name: "Version", keywords: ["version", "about", "app", "build", "release"] },
  { section: "about", name: "Platform", keywords: ["platform", "os", "operating system", "macos", "windows", "linux", "architecture", "arm", "intel"] },
  { section: "about", name: "Schema Version", keywords: ["schema", "database", "migration", "version", "db"] },
  { section: "about", name: "Delete Local Data", keywords: ["delete", "clear", "purge", "local", "cache", "data", "wipe", "reset"] },
];

/** Returns sections that have at least one entry matching the query. */
export function searchSettings(query: string): SettingsSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const matched = new Set<SettingsSection>();

  for (const entry of SETTINGS_INDEX) {
    const haystack = [entry.name, ...entry.keywords].join(" ").toLowerCase();
    if (haystack.includes(q)) {
      matched.add(entry.section);
    }
  }

  return SETTINGS_NAV
    .filter((nav) => matched.has(nav.section))
    .map((nav) => nav.section);
}

/** Returns individual setting entries matching the query. */
export function searchSettingEntries(query: string): SettingEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  return SETTINGS_INDEX.filter((entry) => {
    const haystack = [entry.name, ...entry.keywords].join(" ").toLowerCase();
    return haystack.includes(q);
  });
}
