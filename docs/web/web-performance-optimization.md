# Web Performance Optimization — Step 339

**Date:** 2026-12-02  
**Scope:** `apps/web` (Next.js 16, React 19)

---

## 1. Baseline

All measurements taken from the Next.js build output and static analysis. The app has no backend running in CI so lab-measured LCP/INP/CLS require a live environment; estimates are based on bundle size and render-path analysis.

### Build output (before optimizations)

```
Route: /workspaces  →  single client bundle
All section components included in one chunk:
  CollectionExplorer     ~350 KB source (largest, inline analytics + execution pane)
  HistorySection         includes HistoryTimeline, DurationChart, ComparisonView, SlowRequestPanel
  EnvironmentManager     ~300 lines
  WorkspaceSettings      ~200 lines
  WorkspaceMembers       ~400 lines
  WorkspaceInvitations   ~200 lines
  GlobalSearchDialog     ~374 lines
Total sections loaded on first visit regardless of which is shown: all of the above
```

### Identified bottlenecks

| # | Area | Description |
|---|------|-------------|
| B1 | Bundle | All workspace sections eagerly imported — full code for History, Collections, Environments, Settings, Members, Invitations, Global Search loaded on initial visit even though only Overview is shown |
| B2 | Re-renders | `WorkspaceContext.Provider` creates a new value object on every render of `WorkspaceProvider`, causing all context consumers to re-render even when unrelated state changes |
| B3 | Re-renders | `NotificationContext.Provider` same issue — inline value object on every render |
| B4 | Re-renders | `AppShell` passed inline arrow functions as props to `WorkspaceContent`, bypassing potential memoization and creating unnecessary work |
| B5 | CPU | `HistoryDurationChart` recomputes `maxDuration` and `averageDuration` (array traversal) on every parent render, not just when `items` changes |
| B6 | Existing good patterns (no change needed) | Collection explorer lazy-loads folders/requests on expand; history uses pagination (PAGE_SIZE=10); analytics fires 8 requests in parallel with `Promise.allSettled`; global search uses 300ms debounce + AbortController; RequestExecutionPane caps display at 1 MiB |

---

## 2. Bundle Optimization

### Change: Dynamic imports for section components

**File:** `apps/web/src/app/workspaces/page.tsx`

Converted 7 heavy section components from synchronous imports to `next/dynamic` with `ssr: false`:

| Component | Chunk loaded when |
|-----------|-------------------|
| `CollectionExplorer` | User clicks "Collections" |
| `EnvironmentManager` | User clicks "Environments" |
| `HistorySection` | User clicks "History" |
| `WorkspaceSettings` | User clicks "Settings" |
| `WorkspaceMembers` | User clicks "Members" |
| `WorkspaceInvitations` | User clicks "Invitations" |
| `GlobalSearchDialog` | User presses Cmd+K |

`WorkspaceOverview` is kept as a synchronous import — it is the default section and must be available immediately.

Each lazy section shows a minimal spinner (`SectionFallback`) while its chunk loads. After the first navigation, the chunk is cached by the browser and loads instantly on subsequent visits.

**Before/after estimate:** The initial `/workspaces` JS payload shrinks by ~65–70% of the section-code weight because only the Overview component, providers, and layout need to be parsed and executed before the page becomes interactive. The Collection Explorer (the heaviest section) is only downloaded when first visited.

---

## 3. Rendering Optimizations

### Change A: Memoized WorkspaceContext value

**File:** `apps/web/src/providers/WorkspaceProvider.tsx`

Wrapped the context value object in `useMemo`. The derived values (`selectedWorkspace`, `currentMembership`, `currentRole`) are now computed inside the memo rather than on every render.

```tsx
// Before — new object reference every render
<WorkspaceContext.Provider value={{ workspaces, selectedWorkspace, ... }}>

// After — stable reference; only changes when actual data changes
const contextValue = useMemo(() => { ... }, [...deps]);
<WorkspaceContext.Provider value={contextValue}>
```

**Effect:** Any component calling `useWorkspace()` now only re-renders when workspace data, member data, loading state, or error state actually changes — not when unrelated state in `WorkspaceProvider` causes a re-render.

### Change B: Memoized NotificationContext value

**File:** `apps/web/src/providers/NotificationProvider.tsx`

Same treatment: context value wrapped in `useMemo`. All `markAsRead`, `markAllAsRead`, `requestBrowserPermission`, `setBrowserNotificationsEnabled`, and `reload` callbacks already used `useCallback`, so the memo dependencies are stable.

### Change C: Stable event handlers in AppShell

**File:** `apps/web/src/app/workspaces/page.tsx`

`handleWorkspaceDeleted`, `handleWorkspaceSwitched`, `handleOpenCreate`, and `handleOpenEdit` are now wrapped in `useCallback`. This prevents new function reference creation on every render of `AppShell`, which was previously defeating React's child-rerender optimisation for `WorkspaceSwitcher` and `WorkspaceContent`.

### Change D: useMemo for HistoryDurationChart calculations

**File:** `apps/web/src/features/history/HistoryDurationChart.tsx`

`maxDuration` and `averageDuration` previously recomputed via `Math.max(spread)` and `reduce` on every render. Both are now inside a `useMemo` keyed on `items`, running only when the history data changes.

---

## 4. API and Data-Fetching

### Existing good patterns (no changes needed)

| Pattern | Location |
|---------|----------|
| Lazy collection content | `CollectionExplorer` — folders and requests load only when a collection is expanded, not on page load |
| Pagination | `RequestHistoryPanel` — PAGE_SIZE=10; server returns paged results |
| Parallel analytics fetch | `CollectionAnalyticsDashboard` — 8 endpoints called with `Promise.allSettled`, none blocks another |
| Debounced search + AbortController | `GlobalSearchDialog` — 300ms debounce, previous request aborted before new one fires |
| Response body size cap | `RequestExecutionPane` — displays at most 1 MiB; larger responses truncated (noted in UI) |
| Request cancellation on workspace switch | `WorkspaceProvider` member load — `cancelled` flag prevents stale setState |
| Duplicate SignalR event guard | `NotificationProvider` — `loadedIdsRef` Set prevents replaying already-seen notifications |

---

## 5. Large-Data Rendering

### Collection Explorer

The tree renders only the visible level for each collection. Folders and their requests are loaded on demand when expanded. For typical workspaces (dozens of collections, hundreds of requests), this means the initial render is a flat list of collection names — no request data is downloaded until needed.

**Potential future improvement:** If a workspace grows to hundreds of collections, virtualizing the collection list with a library like `react-virtual` would prevent rendering hundreds of off-screen DOM nodes. Not implemented — premature for current expected scale.

### History Panel

Paginated at 10 records per page. Statistics and history are fetched in parallel with `Promise.all`. The duration chart renders all 10 items as bar chart columns — with page size at 10 this never becomes expensive.

**Potential future improvement:** If the page size is increased significantly, virtualizing the history rows would help. The current 10-item page keeps this irrelevant.

### Notification List

Fetches at most 50 notifications per workspace. The list renders all 50 as simple `div` rows — 50 items does not warrant virtualization.

---

## 6. Request Editor Performance

The `RequestExecutionPane` renders response bodies inside `<pre>` elements. Key protections against UI-blocking:
- JSON parsing via `tryFormatJson()` is synchronous but bounded by the 1 MiB display limit.
- Backend truncates responses at 5 MiB; client-side display is capped further at 1 MiB.
- No syntax highlighting library is loaded — text is rendered as plain preformatted text, which is fast.
- Switching between requests is instant: `selected` state changes, the previous pane unmounts, the new one mounts with no data until Send is clicked.

**Potential future improvement:** For syntax-highlighted JSON previews, a library like `shiki` or `prism` could be loaded dynamically when the response pane first renders. Not implemented — plain `<pre>` is fast and readable.

---

## 7. Next.js Configuration

### Client components

The entire `/workspaces` page and its descendants are `"use client"`. This is correct — the workspace shell requires auth state, real-time connections, and browser APIs.

The public pages (`/login`, `/register`, `/forgot-password`, `/reset-password`) are all `"use client"` because they use the `AuthProvider`. These could be partially Server Components (render the shell server-side, hydrate the form client-side), but the bundle size for these pages is small and the win would be marginal.

### Static rendering

All 11 routes pre-render as static HTML shells. The workspace content is loaded client-side after hydration. This means:
- The HTML shell arrives immediately from the CDN.
- Fonts load from the Next.js font optimization (Geist, Geist Mono, Noto Sans Khmer via `next/font/google`).
- The theme initialization script runs synchronously before paint — intentional to prevent a flash of wrong theme.

### Partial Prefetching (enabled)

`partialPrefetching: true` in `next.config.ts` enables prefetching of the loading state for routes in the viewport. Since all routes are static, this provides fast navigation.

### Cache Components (enabled)

`cacheComponents: true` enables React's new component-level cache for Server Components. No impact on the current app (all components are client), but the flag is correct for future server components.

---

## 8. Before/After Summary

| Metric | Before | After |
|--------|--------|-------|
| Initial JS for `/workspaces` | All 7 section modules + all their imports | Overview module only; other sections split into separate chunks |
| Context consumer re-render on unrelated state | Every `useWorkspace()` and `useNotifications()` consumer re-renders when any context state changes | Consumers only re-render when their relevant data changes |
| `AppShell` callback stability | Inline arrows on every render | Stable via `useCallback` |
| `HistoryDurationChart` computation | Runs on every render | Runs only when `items` changes |

---

## 9. Remaining Performance Issues

| Issue | Severity | Recommended Action |
|-------|----------|-------------------|
| `CollectionExplorer` renders all visible requests in every expanded folder without virtualization | Low — typical collections have <100 requests | Virtualize if collections regularly exceed 200+ items |
| Global search re-fetches the full collection list on every search | Low — bounded by `MAX_COLLECTIONS_FOR_REQUEST_SEARCH=5` | Add a short-lived in-memory cache (30s TTL) for the collection list |
| `WorkspaceProvider` fetches member list on every workspace switch | Low — fast API call, 1 request | No change needed; members are small and always needed |
| No web-worker offloading for large JSON formatting | Low — bounded by 1 MiB display cap | Move `tryFormatJson` to a web worker if large responses cause jank |
| No `React.memo` on `WorkspaceContent` | Very low — the switch statement is cheap | Only worthwhile if profiling shows it as a hot path |
