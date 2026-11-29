import React from "react";
import ReactDOM from "react-dom/client";
import "./app/App.css";
import App from "./app/App";
import { AuthProvider } from "./app/providers/AuthProvider";
import { loadSettings } from "./settings/settings.storage";
import { applyTheme, applyAccentColor, resolveAccentColor } from "./lib/theme-manager";
import { performanceMonitor } from "./services/diagnostics/performance-monitor.service";

// Record the earliest point we can measure so App can compute startup duration.
performanceMonitor.markAppStart();

// Apply saved theme before React renders to avoid flash of wrong theme.
const _earlySettings = loadSettings();
applyTheme(_earlySettings.appearance.theme);
applyAccentColor(resolveAccentColor(_earlySettings.appearance.accentColor));

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </React.StrictMode>,
);
