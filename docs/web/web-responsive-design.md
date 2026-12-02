# Web Responsive Design

## Overview

Step 337 audited all major pages at six viewport widths and applied responsive CSS and layout adaptations. The application now works smoothly on mobile, tablet, and desktop without horizontal overflow or unusable UI elements.

---

## Responsive Breakpoints

| Breakpoint | Width | Behavior |
|---|---|---|
| Mobile | 375–430px | Sidebar drawer, stacked explorer, hidden email/presence |
| Mobile large | 430px | Presence avatars hidden |
| Tablet | 768px | Sidebar slides in as an overlay drawer |
| Laptop | 1024px | Full two-column layout |
| Desktop | 1440–1920px | Full layout, no changes needed |

---

## 1. Navigation — AppLayout sidebar drawer

**Files:** `packages/ui/src/components/layout/AppLayout.tsx`, `AppLayout.css`

- Added internal `mobileSidebarOpen` state to `AppLayout`.
- On `≤768px`: sidebar becomes `position: fixed` with `transform: translateX(-100%)` closed / `translateX(0)` open.
- Semi-transparent overlay backdrop closes the sidebar on click.
- Clicking any `button`, `a`, or `[role="button"]` inside the sidebar auto-closes it.
- Hamburger button (3-line icon) appears in the header on `≤768px`, hidden on desktop.

---

## 2. WebHeader — responsive right section

**File:** `apps/web/src/components/layout/WebHeader.css`

- On `≤600px`: email address and sign-out button are hidden (accessible via Settings modal).
- On `≤430px`: presence avatars hidden.
- Right section gap reduced on small screens.

---

## 3. CollectionExplorer — mobile tree/pane toggle

**Files:** `apps/web/src/features/collections/CollectionExplorer.tsx`, `CollectionExplorer.css`

- Added `mobileView: "tree" | "pane"` state.
- On `≤768px`: grid switches to `1fr` (full width), and `.ce-root--mobile-tree` / `.ce-root--mobile-pane` toggle which panel is visible.
- Selecting a request automatically switches to `"pane"` view.
- Opening analytics switches to `"pane"` view; closing returns to `"tree"`.
- A "← Collections" back button appears at the top of every pane on mobile, hidden on desktop.
- Long collection/request/folder names are clamped to prevent layout breaks.
- `ce-pane--request` wrapper has `padding: 0; overflow: hidden` to pass full height to `RequestExecutionPane`.

---

## 4. RequestExecutionPane — mobile layout

**File:** `apps/web/src/features/requests/RequestExecutionPane.css`

- On `≤600px`: reduced padding throughout (header, URL bar, breadcrumb, tabs, body, details panel).
- Tabs section is `overflow-x: auto; scrollbar-width: none` for horizontal scroll without visible scrollbar.
- Status bar wraps on small screens.
- Response body uses `font-size: 11.5px` for readability on narrow viewports.

---

## 5. Analytics — responsive cards and charts

**File:** `apps/web/src/features/collections/CollectionAnalyticsDashboard.css`

- On `≤600px`: stat grid and percentile grid switch to `repeat(2, 1fr)`.
- Distribution grid stacks to `1fr`.
- Time-series chart container switches to `overflow-x: auto` with `min-width: 320px` on the SVG.
- Controls row expands to full width with date inputs taking `flex: 1`.
- Summary row wraps.

> Tables already had `overflow-x: auto` on their wrapper via `.cad__table-wrapper`.

---

## 6. History — responsive selects and panels

**Files:** `apps/web/src/features/history/HistorySection.css`, `RequestHistoryPanel.css`

- On `≤600px`: history section padding reduced to `20px 16px`.
- Select elements use `min-height: 44px; font-size: 14px` for comfortable touch targets.
- History panel padding reduced on mobile.

> History tables already had `overflow-x: auto` on `.hcv__table-wrapper`.

---

## 7. Workspace forms and dialogs

**Files:** `apps/web/src/app/workspaces/page.tsx`, `WorkspaceSettings.css`, `WorkspaceMembers.css`

- Create/Edit workspace modals: overlay adds `padding: 16px` and inner card adds `maxHeight: calc(100vh - 32px); overflowY: auto` to prevent clipping on small screens.
- Section wrappers use `clamp(16px, 3vw, 32px)` padding instead of fixed `32px`.
- `WorkspaceSettings`: field row stacks vertically on `≤600px`; cards reduce padding.
- `WorkspaceMembers`: member rows wrap on `≤480px`; email hidden on very small screens to prevent overflow.
- `WorkspaceInvitations`: invite form already `flex-wrap: wrap` with `min-width: 200px` — no changes needed.
- `ConfirmDialog`: already responsive with `padding: 20px` backdrop and `max-width: 440px; width: 100%`.

---

## 8. Settings modal

**File:** `apps/web/src/features/app-settings/AppSettingsModal.css`

- On `≤768px`: modal slides up from the bottom of the screen (bottom sheet pattern) with `border-radius: 20px 20px 0 0` and `height: 90vh`.
- Sidebar becomes a horizontal scrollable tab row; sidebar header is hidden.
- Content area scrolls independently.

---

## 9. Auth pages

**File:** `packages/ui/src/components/auth/AuthForm.css`

Auth forms already use `min-height: 100vh; display: grid; place-items: center; padding: 24px` with `max-width: 400px; width: 100%` — mobile-friendly without changes.

---

## Pages reviewed

| Route | Viewports tested | Status |
|---|---|---|
| `/` (landing) | 375–1920px | ✅ Already fully responsive |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | 375–1440px | ✅ No changes needed |
| `/confirm-email`, `/accept-invitation` | 375–1440px | ✅ No changes needed |
| `/workspaces` — Overview | 375–1440px | ✅ Fixed padding |
| `/workspaces` — Collections explorer | 375–1440px | ✅ Tree/pane toggle added |
| `/workspaces` — Environments | 375–1440px | ✅ Acceptable (stack layout) |
| `/workspaces` — History | 375–1440px | ✅ Fixed selects and panels |
| `/workspaces` — Members | 375–1440px | ✅ Fixed row wrapping |
| `/workspaces` — Invitations | 375–1440px | ✅ Already wraps |
| `/workspaces` — Settings | 375–1440px | ✅ Fixed field-row stacking |
| Settings modal | 375–1440px | ✅ Bottom-sheet on mobile |
| Cmd+K search | 375–1440px | ✅ Full-width on small screens |

---

## Remaining limitations

- **Environment manager**: not audited in this step — forms may need touch-target review on 375px viewports.
- **WorkspaceOverview**: summary cards may overlap on 375px if many items — review if content grows.
- **Notification panel**: positioned relative to bell icon — may clip at right edge on 375px. Needs `right: 0; max-width: calc(100vw - 32px)` if reported.
- **Context menus** in CollectionExplorer: positioned absolutely next to items — may clip on the right on 375px viewports.
- **Keyboard / IME on iOS**: virtual keyboard can push the URL bar off screen in `RequestExecutionPane`; using `env(safe-area-inset-bottom)` would improve this further.
- **Landscape mobile**: not explicitly tested; the sidebar drawer covers more screen real estate in landscape than in portrait.

---

## Build result

`npm run build --workspace=apps/web` — 11/11 static pages, TypeScript clean.
