# Web Command Palette (Step 334)

## Overview

The web application does not have a dedicated command palette. The **Global Search dialog** (Cmd+K / Ctrl+K) is the primary keyboard-driven navigation surface and subsumes the command palette role. It is documented in full in [web-global-search.md](web-global-search.md).

---

## Keyboard Shortcuts — Full Inventory

The following keyboard shortcuts are active in the authenticated application (`/workspaces`):

| Shortcut | Scope | Action |
|----------|-------|--------|
| `Cmd+K` / `Ctrl+K` | Global (window) | Open Global Search dialog |
| `Escape` | Global Search dialog | Close dialog |
| `↑` / `↓` | Global Search — results list | Move focus between results |
| `Enter` | Global Search — focused result | Navigate to result (workspace / collection / request) |
| `Escape` | Create Workspace modal | Dismiss modal |
| `Escape` | Invite Member modal | Dismiss modal |

No other keyboard shortcuts are registered in the web application.

---

## Why There Is No Dedicated Command Palette

The desktop application (Phase 7) includes a full command palette with application-level actions (open settings, navigate sections, execute requests). For the web application, the scope was deliberately narrower:

- The web app's section navigation is accessible via the sidebar and requires minimal keystrokes.
- The Global Search dialog covers the highest-value keyboard use case: finding a request or collection by name.
- A full command palette would require registering and maintaining an action registry across all sections; this is deferred to a future phase.

---

## Deferred Improvements

| Item | Priority |
|------|----------|
| Dedicated command palette with section navigation actions | Low |
| `Cmd+Enter` / `Ctrl+Enter` shortcut to send the selected request | Medium |
| `Cmd+[` / `Cmd+]` to navigate back/forward between recent requests | Low |
| Keyboard shortcut help overlay (`?`) | Low |
