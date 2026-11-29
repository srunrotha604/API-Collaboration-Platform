# Web Architecture Review

Step 321 — architecture review and targeted fixes.
Build status: **TypeScript clean · production build passes** (before and after fixes).

---

## 1. Next.js Application Structure

### Version and configuration
- **Next.js 16.4.6** — App Router, Turbopack, `cacheComponents`, `partialPrefetching`
- `transpilePackages: ["@apihub/ui"]` — required for the shared UI package CSS

### Route groups and layouts
No route groups are used. All routes share the single root layout (`src/app/layout.tsx`). There are no nested layouts, route groups, or parallel routes.

```
src/app/
  layout.tsx          ← root layout: fonts, theme-flash script, Providers
  providers.tsx       ← ThemeProvider > AuthProvider (client boundary)
  page.tsx            ← /  (marketing, server component)
  login/page.tsx      ← /login (client, auth guard added)
  register/page.tsx   ← /register (client, auth guard added)
  confirm-email/page.tsx
  forgot-password/page.tsx
  reset-password/page.tsx
  workspaces/page.tsx ← /workspaces — entire app shell (client)
  not-found.tsx       ← 404 boundary (added)
  error.tsx           ← error boundary (added)
```

### Server vs Client Components
- `src/app/layout.tsx` — server component (font loading, metadata)
- `src/app/page.tsx` — server component (landing page, pure static)
- All auth pages — client components (`useRouter`, `useAuth`)
- `/workspaces/page.tsx` — client component (all interactive)
- `src/app/providers.tsx` — client component (required for context)

The pattern is correct for this architecture: static content renders server-side, interactive UI is client-only.

### Loading, error, and not-found boundaries
| File | Before | After |
|---|---|---|
| `src/app/error.tsx` | Missing | Added — client error boundary with retry |
| `src/app/not-found.tsx` | Missing | Added — 404 page with home link |
| Loading state | Via `AuthLoading` in provider | Adequate — no extra `loading.tsx` needed at root |

No `loading.tsx` is added at the root level; `AuthProvider` renders `AuthLoading` while session is being restored, which covers the main loading case.

### Middleware and route protection
No `middleware.ts` exists and none was added. Server-side middleware cannot read the refresh token because it is stored in `localStorage` (not in an httpOnly cookie), making edge-level route protection impractical without backend changes.

**Current protection model:**
- `/workspaces` — client-side: `useEffect` redirects to `/login` if `user` is null
- `/login`, `/register` — client-side: `useEffect` redirects to `/workspaces` if `user` is non-null (added in this step)
- All other auth pages — no protection needed (they are intentionally public)

**Limitation:** A direct navigation to `/workspaces` renders the page shell for one render cycle before the redirect fires. This is a known limitation of client-side auth. Fixing it properly requires httpOnly cookie-based sessions (a backend change).

### Environment variable configuration
- `NEXT_PUBLIC_API_URL` is the only required variable
- `.env.local` has a local dev value pointing to `http://localhost:5072`
- `.env.example` added to document the required variable

---

## 2. Provider Architecture

### Current provider tree
```
ThemeProvider            (@apihub/ui)
  └─ AuthProvider        (src/providers/AuthProvider.tsx)
       └─ [page content]
           └─ WorkspaceProvider  (src/providers/WorkspaceProvider.tsx)
                                 (mounted only inside /workspaces)
```

`WorkspaceProvider` is scoped to `/workspaces/page.tsx` only, which is correct — it depends on `useAuth()` and should only run when authenticated.

### Missing providers (deferred to later steps)
These providers do not yet have feature implementations to support, so they are deferred:

| Provider | Deferred to |
|---|---|
| `SignalRProvider` / `PresenceProvider` | Step 331 — Real-time Collaboration |
| `NotificationProvider` | Step 332 — Notifications |
| `SettingsProvider` | Step 333 — Settings |

No duplicate providers were added. The shared `ThemeProvider` from `@apihub/ui` covers theme needs.

---

## 3. Shared Package Integration

### `@apihub/api-client`
Used correctly as the single source of truth for all HTTP calls. `createApiClient()` is called once in `src/lib/api.ts` and all services are re-exported from that module.

**Gap fixed in this step:** `environmentService`, `environmentVariableService`, and `requestExecutionService` were created by `createApiClient()` but not exported from `src/lib/api.ts`. All three are now exported.

### `@apihub/ui`
Used for: auth forms, `AppLayout`, `WorkspaceSidebar`, `WorkspaceSwitcher`, `ThemeProvider`, `AuthLoading`, `ConfirmDialog`, `Button`.

**Known gap (not fixed here):** `RequestHistoryPanel` uses `window.confirm()` instead of `ConfirmDialog`. This is a component-level issue to fix in Step 329 (Request History).

### `@apihub/types` and `@apihub/utils`
Used correctly throughout — `formatDuration`, `formatDateTime`, `timeAgo`, `getHttpStatusLabel`, and domain types are all imported from shared packages.

### Duplication to watch
`src/lib/history-comparison.ts` and `src/lib/history-export.ts` are copies of the same files in `apps/desktop/src/lib/`. Both apps maintain their own copy. Consider moving these to `@apihub/utils` in a future cleanup step.

---

## 4. API Integration

### Base URL
Single configuration point in `src/lib/api.ts` via `NEXT_PUBLIC_API_URL`. No hardcoded URLs found elsewhere. ✓

### Authentication headers and token refresh
`ApiClient` in `@apihub/api-client` handles Bearer token injection. `TokenManager` deduplicates concurrent refresh requests (single inflight `refreshPromise`). ✓

### Error handling
`ApiClient` throws `ApiError` for non-2xx responses. Auth pages catch errors and display messages. `WorkspaceProvider` catches and stores error strings. Consistent pattern throughout. ✓

### Request cancellation
No request cancellation is implemented anywhere in the web app. For long-running async operations in `useEffect` a `cancelled` flag is used (e.g., `AuthProvider`, `WorkspaceProvider`) to prevent state updates after unmount — but this does not abort in-flight fetch calls. This is an acceptable limitation for now; cancellation can be added request-by-request in later steps using `AbortController`.

### Browser vs server execution
All API calls are in `"use client"` components. The `api` singleton in `src/lib/api.ts` calls `localStorage` only behind `typeof window !== "undefined"` guards — safe for SSR. ✓

---

## 5. Session Persistence (Critical Fix Applied)

### Problem
`TokenManager` stores tokens in memory only. `AuthSession.getCurrentUser()` checks `tokenManager.isAuthenticated` as a first gate — which is `accessToken !== null`. After a page refresh, all in-memory state is cleared, so every refresh logged the user out even with a valid session.

### Fix
`src/lib/api.ts` now:
1. Passes `onTokensUpdated` to `createApiClient` — saves the refresh token to `localStorage` on every successful token exchange
2. Exports `initializeWebSession()` — on page load, reads the stored refresh token and exchanges it for a new access+refresh pair before `getCurrentUser()` is called
3. Exports `clearWebSession()` — removes the stored token on logout
4. Exports `getStoredRefreshToken()` — used by `AuthProvider` to revoke the server session on logout

`AuthProvider` now:
1. Calls `initializeWebSession()` before `authSession.getCurrentUser()` — tokens are restored before the session check
2. On logout: reads the stored refresh token, calls `api.authService.logout({ refreshToken })` to revoke server-side, then clears local state

### Security note
The refresh token is stored in `localStorage` under key `apihub:refresh_token`. This is consistent with how the web app already uses localStorage for theme preferences. It is accessible to JavaScript on the same origin. A more secure alternative (httpOnly cookies) would require backend changes and is deferred.

The `unauthorized` handler (401 from any authenticated call) now also calls `clearWebSession()` to remove the stale token from localStorage.

---

## 6. Routing and Application Boundaries

### Single-page architecture on `/workspaces`
The entire application lives on one route with `useState<WorkspaceSection>` switching. This means:
- Browser back/forward buttons don't navigate between sections
- Section URLs cannot be bookmarked or shared
- Refreshing inside a section resets to `"overview"`

This is an **architectural debt** that grows as more sections are implemented. The correct fix is URL-based routing (e.g. `/workspaces/[id]/collections`, `/workspaces/[id]/history`). This is left for Step 341 (Final Integration Review) or a targeted later step, as it touches every section and would be disruptive mid-implementation.

### Public vs authenticated routes

| Route | Protection |
|---|---|
| `/` | Public — no protection needed |
| `/login` | Public + redirect if authenticated (added) |
| `/register` | Public + redirect if authenticated (added) |
| `/confirm-email` | Public — no protection needed |
| `/forgot-password` | Public — no protection needed |
| `/reset-password` | Public — no protection needed |
| `/workspaces` | Authenticated — client-side redirect to `/login` if no user |

### Workspace switching
Workspace selection is stored in `WorkspaceProvider` state. Switching workspaces updates `selectedWorkspaceId` and re-renders workspace content. ✓

### Deep-link navigation
Not supported — there is no routing into specific collections, requests, or sections. This is a consequence of the single-page architecture noted above.

---

## 7. Summary of Fixes Applied

| Fix | File(s) changed |
|---|---|
| **Session persistence** — tokens survive page refresh via localStorage | `src/lib/api.ts`, `src/providers/AuthProvider.tsx` |
| **Server logout** — refresh token revoked on server before local clear | `src/providers/AuthProvider.tsx` |
| **Unauthorized clears localStorage** — stale token removed on 401 | `src/providers/AuthProvider.tsx` |
| **Missing service exports** — `environmentService`, `environmentVariableService`, `requestExecutionService` | `src/lib/api.ts` |
| **Auth redirects** — authenticated users redirected away from `/login` and `/register` | `src/app/login/page.tsx`, `src/app/register/page.tsx` |
| **Error boundary** | `src/app/error.tsx` (new) |
| **404 boundary** | `src/app/not-found.tsx` (new) |
| **Environment documentation** | `apps/web/.env.example` (new) |

---

## 8. Remaining Architecture Concerns

| Concern | Priority | Notes |
|---|---|---|
| Single-page architecture on `/workspaces` | High | No URL routing for sections; grows worse with each feature added. Address in Step 341 or a dedicated routing step. |
| No server-side route protection | Medium | Requires httpOnly cookie sessions to fix properly. Currently client-side only. |
| `window.confirm()` in `RequestHistoryPanel` | Low | Replace with `ConfirmDialog` in Step 329. |
| `history-comparison.ts` / `history-export.ts` duplicated from desktop | Low | Move to `@apihub/utils` in a cleanup step. |
| No `AbortController` for in-flight requests | Low | Add per-component as features are built in later steps. |
| Token in `localStorage` (not httpOnly cookie) | Medium | Acceptable for now; upgrading requires backend changes. |

---

## 9. Build Result

```
✓ Compiled successfully
✓ TypeScript clean
✓ 10 static routes — no errors, no warnings
```
