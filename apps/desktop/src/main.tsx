import React from "react";
import ReactDOM from "react-dom/client";
import "./app/App.css";
import App from "./app/App";
import { AuthProvider } from "./app/providers/AuthProvider";
import { loadSettings } from "./settings/settings.storage";
import { applyTheme, applyAccentColor, resolveAccentColor } from "./lib/theme-manager";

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
