import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { KeyboardShortcut } from "../lib/keyboard-shortcuts.types";
import {
  detectConflicts,
  eventToCombo,
  getActiveCombos,
  isTypingTarget,
} from "../lib/keyboard-shortcuts";

// ── Types ──────────────────────────────────────────────────────────────────

type ShortcutMeta = Omit<KeyboardShortcut, "execute">;

interface KeyboardShortcutsContextValue {
  /** All registered shortcuts (metadata only, no execute fn) */
  shortcuts: ShortcutMeta[];
  /** Register a shortcut. Returns an unregister function. */
  register: (shortcut: KeyboardShortcut) => () => void;
  /** Enable or disable an optional shortcut. */
  setEnabled: (id: string, enabled: boolean) => void;
}

const KeyboardShortcutsContext =
  createContext<KeyboardShortcutsContextValue | null>(null);

// ── Provider ───────────────────────────────────────────────────────────────

export function KeyboardShortcutsProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // Execute functions stored in a ref so they're always current without
  // causing re-renders or stale-closure issues.
  const executeMap = useRef(new Map<string, () => void>());
  const [shortcuts, setShortcuts] = useState<ShortcutMeta[]>([]);

  const register = useCallback((shortcut: KeyboardShortcut): (() => void) => {
    const { execute, ...meta } = shortcut;
    const isNew = !executeMap.current.has(meta.id);

    // Always update the execute fn so callers re-registering with new closures
    // (e.g. via refs) get the latest version without an extra state update.
    executeMap.current.set(meta.id, execute);

    if (isNew) {
      setShortcuts((prev) => {
        const next = [
          ...prev,
          { ...meta, enabled: meta.enabled ?? true },
        ];
        const conflicts = detectConflicts(
          next.map((s) => ({ ...s, execute: () => {} })),
        );
        if (conflicts.size > 0) {
          for (const [combo, ids] of conflicts) {
            console.warn(
              `[KeyboardShortcuts] Conflict on "${combo}" between: ${ids.join(", ")}`,
            );
          }
        }
        return next;
      });
    }

    return () => {
      executeMap.current.delete(meta.id);
      setShortcuts((prev) => prev.filter((s) => s.id !== meta.id));
    };
  }, []);

  const setEnabled = useCallback((id: string, enabled: boolean) => {
    setShortcuts((prev) =>
      prev.map((s) => (s.id === id ? { ...s, enabled } : s)),
    );
  }, []);

  // ── Global keydown handler ───────────────────────────────────────────────

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      const inTyping = isTypingTarget(e.target);

      for (const shortcut of shortcuts) {
        if (shortcut.enabled === false) continue;
        if (inTyping && !shortcut.permitInInput) continue;

        const combo = eventToCombo(e);
        const combos = getActiveCombos({
          ...shortcut,
          execute: () => {},
        });

        if (combos.includes(combo)) {
          e.preventDefault();
          executeMap.current.get(shortcut.id)?.();
          // Stop after first match to prevent multiple actions per keypress.
          break;
        }
      }
    }

    // Use capture so we fire before component-local handlers, then each
    // overlay's onKeyDown can still stopPropagation for things like Escape.
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [shortcuts]);

  return (
    <KeyboardShortcutsContext.Provider value={{ shortcuts, register, setEnabled }}>
      {children}
    </KeyboardShortcutsContext.Provider>
  );
}

// ── Hooks ──────────────────────────────────────────────────────────────────

export function useKeyboardShortcuts(): KeyboardShortcutsContextValue {
  const ctx = useContext(KeyboardShortcutsContext);
  if (!ctx) {
    throw new Error(
      "useKeyboardShortcuts must be used within KeyboardShortcutsProvider",
    );
  }
  return ctx;
}

/**
 * Register a shortcut for the lifetime of the calling component.
 *
 * Pass a stable `execute` fn or use a ref inside it to avoid stale closures:
 *   const fnRef = useRef(fn); fnRef.current = fn;
 *   useRegisterShortcut({ ..., execute: () => fnRef.current() }, []);
 */
export function useRegisterShortcut(
  shortcut: KeyboardShortcut,
  deps: React.DependencyList,
): void {
  const { register } = useKeyboardShortcuts();

  useEffect(() => {
    return register(shortcut);
    // Caller controls deps — the execute fn inside shortcut is intentionally
    // not exhaustively listed here; use a ref inside execute if needed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
