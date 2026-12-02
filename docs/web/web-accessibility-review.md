# Web Accessibility Review — Step 340

**Date:** 2026-12-02  
**Scope:** `apps/web` (Next.js 16, React 19) and `packages/ui`

---

## 1. Semantic HTML

### Finding: WorkspaceSidebar `<nav>` missing label

**Before:** `<nav className="apihub-sidebar__navigation">`  
**After:** `<nav className="apihub-sidebar__navigation" aria-label="Workspace navigation">`

**Why:** When a page contains multiple landmark regions of the same type (e.g. `<nav>` from `WorkspaceSidebar` and any `<nav>` inside the response tabs), assistive technologies list them without context. A label distinguishes this region as "Workspace navigation."

---

### Finding: AppLayout `<aside>` missing label

**Before:** `<aside className="apihub-layout__sidebar...">`  
**After:** `<aside className="apihub-layout__sidebar..." aria-label="Sidebar">`

**Why:** Landmark regions must be labelled when there are multiple instances, or for any that benefit from a description. `<aside>` without a label is announced as "complementary" with no context.

---

### Finding: Response pane tabs used wrong ARIA pattern

**Before:** Tab buttons used `aria-pressed` inside a `<nav>` element.  
**After:** Tab buttons use `role="tab"`, `aria-selected`, and `aria-controls`; the container uses `role="tablist"`; each panel uses `role="tabpanel"` with matching `id` and `aria-labelledby`.

**Why:** `aria-pressed` is for toggle buttons (binary on/off state). The tab selection pattern is `role="tab"` + `aria-selected`. `<nav>` implies navigation to other pages/sections — it is semantically incorrect for a tab switcher within a single view.

---

## 2. Keyboard Navigation

### Finding: WorkspaceSwitcher missing keyboard accessibility

**Changes applied:**
- Trigger button: added `aria-expanded={open}` and `aria-haspopup="menu"`
- Dropdown container: added `role="menu"`
- Workspace option buttons: added `role="menuitem"`
- "Create workspace" button: added `role="menuitem"`
- Escape key: added global `keydown` listener that closes the dropdown when Escape is pressed

**Before:** No `aria-expanded`, no `aria-haspopup`, no keyboard-close, no ARIA roles on the popup.  
**After:** Screen readers announce the button as "has popup menu, collapsed/expanded." Escape closes the menu from anywhere.

---

### Finding: ConfirmDialog missing focus management and keyboard handling

**Changes applied:**
- Added `"use client"` directive (required for hooks)
- Added `useRef` for the dialog element and the previously-focused element
- On open: stores the previously-focused element; moves focus to the first enabled button (Cancel)
- On close: restores focus to the previously-focused element via cleanup in `useEffect`
- Tab/Shift+Tab focus trap: cycles within the dialog buttons only; prevents focus leaving the dialog while it is open
- Escape key: `onKeyDown` handler on the dialog calls `onCancel()` unless `loading`

**Why:** A modal dialog that does not trap focus is unusable with the keyboard — the user can Tab away from it and interact with covered content. Focus restoration ensures the user resumes from where they were.

---

## 3. Screen Reader Support

### Finding: CollectionExplorer folder toggle missing `aria-expanded`

**Before:** `<button aria-label="Collapse folder" / "Expand folder">`  
**After:** `<button aria-expanded={isOpen} aria-label="Collapse folder" / "Expand folder">`

**Why:** `aria-expanded` communicates the current state of a disclosure widget to screen readers. The collection toggle at the top level already had `aria-expanded`; the per-folder toggle was missing it.

**Note:** The collection-level toggle already had `aria-expanded` applied correctly — no change needed there.

---

### Finding: Response status bar has no live region announcement

**Before:** Response status (200 OK, 404 Not Found, error) appeared silently.  
**After:** `<div className="rp-response__status-bar" aria-live="polite" aria-atomic="true">`

**Why:** When a request finishes executing, the status code and duration appear but are not announced by screen readers unless a live region is present. `aria-atomic="true"` ensures the whole status bar (code + duration) is read as a unit, not word by word.

---

## 4. Forms and Validation

### Existing good patterns (no changes needed)

| Component | Pattern |
|-----------|---------|
| `AuthForm` | `<label htmlFor>` on all inputs, `role="alert"` on error message, `autoComplete` attributes, `<main>` wrapper |
| `RegisterForm` | Same as AuthForm; `role="alert"` on error |
| `CollectionExplorer` inline forms | `autoFocus` on inline inputs, Escape to cancel |
| `CreateWorkspaceModal` / `EditWorkspaceModal` | `autoFocus` via `useEffect` on first input, Escape to cancel |
| `GlobalSearchDialog` | `autoFocus` on search input, `role="option"` on results |

---

## 5. Color and Visual Accessibility

### Existing good patterns

- Theme toggle is present in `WebHeader` — dark/light mode user-controlled
- Design tokens (`--accent`, `--muted`, `--text-secondary`) are defined for both themes
- `aria-label` on icon-only buttons (settings gear, theme toggle, search clear)
- Status codes in `RequestExecutionPane` use class-based colour (`.rp-status--2xx`, etc.) — these rely solely on color without a secondary cue. **Known gap — not fixed in this step:** adding an icon or text prefix ("✓ 200", "✗ 404") would remove the color-only dependency.

---

## 6. Dialogs, Menus, and Overlays

### ConfirmDialog — full ARIA compliance achieved

| Requirement | Status |
|-------------|--------|
| `role="alertdialog"` | Already present |
| `aria-modal="true"` | Already present |
| `aria-labelledby` / `aria-describedby` | Already present |
| Focus moves into dialog on open | **Fixed** |
| Focus trapped while open | **Fixed** |
| Escape closes dialog | **Fixed** |
| Focus returns on close | **Fixed** |

---

### WorkspaceSwitcher — ARIA menu pattern applied

| Requirement | Status |
|-------------|--------|
| `aria-expanded` on trigger | **Fixed** |
| `aria-haspopup="menu"` on trigger | **Fixed** |
| `role="menu"` on dropdown | **Fixed** |
| `role="menuitem"` on options | **Fixed** |
| Escape closes dropdown | **Fixed** |

---

### AppSettingsModal, GlobalSearchDialog

Both have `role="dialog"` or equivalent structural patterns. Focus management relies on `autoFocus` inputs — acceptable for search dialogs. Full audit deferred to future step.

---

## 7. Reduced Motion and Scaling

### Finding: Animations without `prefers-reduced-motion` protection

Three files had CSS transitions or animations that could cause discomfort for users with vestibular disorders:

| File | Animation |
|------|-----------|
| `ConfirmDialog.css` | `cd-fade-in` (backdrop), `cd-slide-in` (dialog panel) |
| `AppLayout.css` | `transition: transform 0.25s` on mobile sidebar slide-in |
| `globals.css` | `transform: translateY(-1px)` on `.lp-btn--hero-primary:hover`, `transform: translateY(-2px)` on `.lp-feature-card:hover`, `transition` on both |

**Fix applied to each:**

```css
@media (prefers-reduced-motion: reduce) {
  /* ConfirmDialog.css */
  .cd-backdrop { animation: none; }
  .cd { animation: none; }

  /* AppLayout.css (inside @media max-width: 768px) */
  .apihub-layout__sidebar { transition: none; }

  /* globals.css */
  .lp-btn { transition: none; }
  .lp-btn--hero-primary:hover { transform: none; }
  .lp-feature-card { transition: none; }
  .lp-feature-card:hover { transform: none; }
}
```

---

## 8. WebHeader Button Types

### Finding: Three buttons missing `type="button"`

Buttons inside a form without an explicit `type` default to `type="submit"`. While these buttons are not inside a `<form>`, it is still a best practice to declare `type="button"` explicitly to prevent accidental form submission if the HTML structure changes.

**Fixed:** Theme toggle, settings gear, and sign out button in `WebHeader.tsx` all now have `type="button"`.

---

## 9. Files Changed

| File | Change |
|------|--------|
| `packages/ui/src/components/feedback/ConfirmDialog.tsx` | Added `"use client"`, focus trap, Escape handler, focus return |
| `packages/ui/src/components/feedback/ConfirmDialog.css` | Added `prefers-reduced-motion` block |
| `packages/ui/src/components/layout/WorkspaceSwitcher.tsx` | Added `aria-expanded`, `aria-haspopup`, `role="menu"`, `role="menuitem"`, Escape key handler |
| `packages/ui/src/components/layout/WorkspaceSidebar.tsx` | Added `aria-label` on `<nav>` |
| `packages/ui/src/components/layout/AppLayout.tsx` | Added `aria-label` on `<aside>` |
| `packages/ui/src/components/layout/AppLayout.css` | Added `prefers-reduced-motion` for sidebar transition |
| `apps/web/src/components/layout/WebHeader.tsx` | Added `type="button"` to theme toggle, settings gear, and sign out |
| `apps/web/src/features/requests/RequestExecutionPane.tsx` | Fixed tab ARIA pattern; added `aria-live` to status bar |
| `apps/web/src/features/collections/CollectionExplorer.tsx` | Added `aria-expanded` to folder toggle button |
| `apps/web/src/app/globals.css` | Added `prefers-reduced-motion` for landing page button/card transitions |

---

## 10. Remaining Known Gaps

| Gap | Severity | Note |
|-----|----------|------|
| Status code color-only distinction in `RequestExecutionPane` | Low | 2xx/4xx/5xx coded by color alone; adding an icon prefix would remove the color dependency |
| `ConfirmDialog` hardcoded `id="cd-title"` / `id="cd-description"` | Very low | If two dialogs ever render simultaneously, IDs would clash; in practice only one dialog is shown at a time |
| `AppSettingsModal` / `GlobalSearchDialog` focus return | Low | Both dialogs use `autoFocus` on first input but do not formally restore focus to the trigger on close |
| Announcement of collection-load progress | Very low | When collections expand and load from the API, there is no `aria-live` region announcing the loading state |
| `WorkspaceSwitcher` arrow-key navigation | Low | ARIA menu pattern recommends arrow keys to navigate `menuitem` elements; Tab moves to the next menu item by default in most browser+AT combinations |
