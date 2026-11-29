export type Theme = "light" | "dark" | "system";

export const ACCENT_COLORS = {
  default: "#6366f1",
  blue:    "#3b82f6",
  purple:  "#8b5cf6",
  green:   "#22c55e",
  orange:  "#f97316",
  red:     "#ef4444",
} as const;

export type AccentColorKey = keyof typeof ACCENT_COLORS;

export function resolveAccentColor(key: string): string {
  return ACCENT_COLORS[key as AccentColorKey] ?? ACCENT_COLORS.default;
}

let cleanupSystemListener: (() => void) | null = null;

function applyResolvedTheme(resolved: "light" | "dark"): void {
  const html = document.documentElement;
  html.setAttribute("data-theme", resolved);
  // Keep class-based selectors working for existing CSS.
  html.classList.toggle("dark", resolved === "dark");
  html.classList.toggle("light", resolved === "light");
}

export function applyTheme(theme: Theme): void {
  if (cleanupSystemListener) {
    cleanupSystemListener();
    cleanupSystemListener = null;
  }

  if (theme === "system") {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    applyResolvedTheme(mq.matches ? "dark" : "light");

    const handler = (e: MediaQueryListEvent) => applyResolvedTheme(e.matches ? "dark" : "light");
    mq.addEventListener("change", handler);
    cleanupSystemListener = () => mq.removeEventListener("change", handler);
  } else {
    applyResolvedTheme(theme);
  }
}

export function applyAccentColor(color: string): void {
  document.documentElement.style.setProperty("--accent", color);
}

export function cleanupTheme(): void {
  if (cleanupSystemListener) {
    cleanupSystemListener();
    cleanupSystemListener = null;
  }
}
