import type { KeyboardShortcut } from "./keyboard-shortcuts.types";

export const isMac =
  typeof navigator !== "undefined" &&
  /mac/i.test(navigator.platform);

export function eventToCombo(e: KeyboardEvent): string {
  const parts: string[] = [];
  const modPressed = isMac ? e.metaKey : e.ctrlKey;
  if (modPressed) parts.push("mod");
  if (e.altKey) parts.push("alt");
  if (e.shiftKey) parts.push("shift");
  const key = e.key === " " ? "space" : e.key.toLowerCase();
  parts.push(key);
  return parts.join("+");
}

export function getActiveCombos(shortcut: KeyboardShortcut): string[] {
  return isMac && shortcut.macKeys?.length ? shortcut.macKeys : shortcut.keys;
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el = target as HTMLElement;
  const tag = el.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (el.isContentEditable) return true;
  return false;
}

export function detectConflicts(
  shortcuts: KeyboardShortcut[],
): Map<string, string[]> {
  const comboToIds = new Map<string, string[]>();
  for (const s of shortcuts) {
    if (s.enabled === false) continue;
    for (const combo of getActiveCombos(s)) {
      const bucket = comboToIds.get(combo) ?? [];
      bucket.push(s.id);
      comboToIds.set(combo, bucket);
    }
  }
  const conflicts = new Map<string, string[]>();
  for (const [combo, ids] of comboToIds) {
    if (ids.length > 1) conflicts.set(combo, ids);
  }
  return conflicts;
}

export function formatComboForDisplay(combo: string): string {
  return combo
    .split("+")
    .map((part) => {
      switch (part) {
        case "mod": return isMac ? "⌘" : "Ctrl";
        case "shift": return isMac ? "⇧" : "Shift";
        case "alt": return isMac ? "⌥" : "Alt";
        case "enter": return "↵";
        case "escape": return "Esc";
        default: return part.toUpperCase();
      }
    })
    .join(isMac ? "" : "+");
}
