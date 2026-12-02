# Web Error Handling, Loading States & Empty States

## Overview

Step 336 audited the web application for inconsistent or missing error, loading, and empty states. The result is a centralized set of shared UI components and a utility function that ensure users always receive meaningful feedback — without exposing sensitive server internals.

## Security Constraint

**Sensitive information and internal server details must never appear in user-facing error messages.** All error display paths route through `extractErrorMessage()`, which maps HTTP status codes to safe generic messages and redacts 5xx server details entirely.

---

## `extractErrorMessage` Utility

**Location:** `apps/web/src/lib/errors.ts`

```typescript
import { extractErrorMessage, isApiErrorStatus, isNetworkError } from "@/lib/errors";

const message = extractErrorMessage(err);
// or with a custom fallback:
const message = extractErrorMessage(err, "Could not load data.");
```

### Behaviour

| Error type | Result |
|---|---|
| `ApiError` with status 5xx | Generic "A server error occurred…" — raw server message is never shown |
| `ApiError` with status 4xx | Safe mapped message (e.g. 403 → "You don't have permission…") or `err.message` for unmapped codes |
| `Error` (non-ApiError) | `err.message` |
| Anything else | Fallback string |

### Helper functions

- `isApiErrorStatus(err, status)` — returns `true` if `err` is an `ApiError` with that exact status code.
- `isNetworkError(err)` — returns `true` for `TypeError` fetch failures (no server reached).

---

## Shared UI Components

**Location:** `apps/web/src/components/ui/`

All components import `states.css` and support `html.dark` theming.

### `ErrorState`

Full-area error display with an optional retry button.

```tsx
import { ErrorState } from "@/components/ui";

<ErrorState
  title="Could not load members"
  message={extractErrorMessage(err)}
  onRetry={reload}
  compact   // smaller variant
  full      // 100vh/100% height variant
/>
```

### `LoadingState`

Spinner with optional message.

```tsx
import { LoadingState } from "@/components/ui";

<LoadingState message="Loading collections…" compact />
```

### `EmptyState`

Zero-results placeholder with optional actions.

```tsx
import { EmptyState } from "@/components/ui";

<EmptyState
  title="No collections yet"
  message="Create your first collection to get started."
  action="New Collection"
  onAction={openCreate}
/>
```

### `InlineError`

Inline alert bar, dismissible. Use for action errors (failed saves, role changes, etc.).

```tsx
import { InlineError } from "@/components/ui";

{error && <InlineError message={error} onDismiss={() => setError(null)} />}
```

### `Skeleton` / `SkeletonRow` / `SkeletonCard`

Shimmer placeholders for data that is loading.

```tsx
import { Skeleton, SkeletonRow, SkeletonCard } from "@/components/ui";

<Skeleton width="60%" height="16px" />
<SkeletonRow />
<SkeletonCard rows={4} />
```

---

## Next.js Error Boundaries

### `apps/web/src/app/error.tsx`

Catches unhandled errors within a route segment. Uses `extractErrorMessage()` so the displayed message never includes raw `Error.message` values that could contain server internals.

### `apps/web/src/app/global-error.tsx`

Catches errors in the root layout (before the app shell renders). Always shows a fully generic message — no `extractErrorMessage` needed because `global-error` is a last resort with no route context.

---

## Applied Locations

| File | Change |
|---|---|
| `apps/web/src/app/error.tsx` | Routes `error.message` through `extractErrorMessage()` |
| `apps/web/src/app/global-error.tsx` | Created; always shows generic message |
| `apps/web/src/features/workspace/WorkspaceMembers.tsx` | Catch blocks use `extractErrorMessage`; error display uses `<InlineError>` with dismiss |
| `apps/web/src/features/history/HistorySection.tsx` | Added `collectionsError` / `requestsError` state; catches call `extractErrorMessage`; errors rendered with `<InlineError>` |

---

## Limitations / Known Gaps

- `RequestHistoryPanel` (and other sub-panels) have their own inline error handling not yet migrated to shared components — left for a later pass.
- No skeleton loading state added to the main workspace/collection trees (a larger refactor with potential jank risk).
- Global search errors surface via the existing spinner-to-empty-results flow; a dedicated error message is a future improvement.
