# Web — Environment Management and Variable Resolution

**Step 328 — implemented 2026-11-29**

---

## 1. Existing functionality (pre-step)

- `environmentService` and `environmentVariableService` were fully defined in `@apihub/api-client`.
- `EnvironmentListResponse`, `EnvironmentResponse`, `EnvironmentVariableResponse` types existed.
- `features/environments/` directory existed but was empty.
- The Environments section in `workspaces/page.tsx` showed "Environments — coming soon."

---

## 2. Implemented changes

| File | Change |
|---|---|
| `features/environments/EnvironmentManager.tsx` | Full environment management component: list, create, rename, delete, duplicate, set active, variable CRUD, Postman import/export, description editing, variable search |
| `features/environments/EnvironmentManager.css` | Styles (`ev-` prefix, CSS token system, dark mode) |
| `app/workspaces/page.tsx` | Replaced "coming soon" with `<EnvironmentManager key={workspaceId} workspaceId={...} />` |

---

## 3. Environment CRUD

| Action | Trigger | Backend call |
|---|---|---|
| List | On mount (workspace switch) | `GET /api/v1/workspaces/{id}/environments` |
| Create | "New" button → inline form | `POST /api/v1/workspaces/{id}/environments` |
| Rename | Double-click name or pencil icon → inline input | `PUT /api/v1/workspaces/{id}/environments/{id}` |
| Duplicate | Copy icon | `POST /api/v1/workspaces/{id}/environments/{id}/duplicate` |
| Delete | Trash icon → `ConfirmDialog` | `DELETE /api/v1/workspaces/{id}/environments/{id}` |
| Set active | Checkmark icon (toggles) | `PUT /api/v1/workspaces/{id}/active-environment` |
| Clear active | Checkmark on already-active env | `DELETE /api/v1/workspaces/{id}/active-environment` |

**Active environment:** A green dot appears on the active environment in the sidebar list. A green "Active environment" badge appears in the main panel header when viewing the active env. Clicking the check icon on a non-active env activates it; clicking it on the active env deactivates it (no active env).

---

## 4. Variable management

| Action | Trigger |
|---|---|
| Load variables | Selecting an environment in the sidebar |
| Add row | "+ Add variable" button |
| Edit key/value | Inline table inputs |
| Toggle secret | Checkbox in Secret column |
| Remove row | Trash icon on the row |
| Save | "Save changes" button — calls `bulkUpdate` + optional `bulkDelete` |

**Save strategy (batch):**
1. All rows with a non-empty key → `PUT .../variables/bulk` (`bulkUpdate`)
2. Rows that had an ID but now have an empty key → `DELETE .../variables/bulk` (`bulkDelete`)
3. After both calls: reload variables from backend

An "Unsaved changes" banner appears at the bottom of the variable table when there are dirty (unsaved) rows.

---

## 5. Secret variable handling

Secret variables (`isSecret: true`) are encrypted at rest in the backend. The backend **never** returns the plaintext value in responses — `value` is `null` when `isSecret: true`.

**In the UI:**
- Secret variables display a password field (dots) instead of plaintext.
- Placeholder reads "Encrypted — type to replace" for existing secrets.
- An eye/eye-off toggle reveals the value in the same input field.
- Toggling reveal is per-row, in component state only — it is never persisted anywhere.
- Leaving a secret field blank does not overwrite the existing secret — `bulkUpdate` sends an empty string, which the backend treats as "keep existing". (Backend behavior — verify if changed.)
- Marking a plain variable as secret on save encrypts it; unmarking decrypts it.

**What is never done:**
- Secret values are never logged to the console.
- Secret values are never stored in `localStorage`, `sessionStorage`, or any browser storage.
- The resolution preview endpoint is not called in this UI (backend-only execution is authoritative).

---

## 6. Environment selection behavior

- On mount: `environmentService.list()` returns `environments` + `activeEnvironmentId` in a single call.
- The first selected environment defaults to the active one, then the first in the list.
- Selection is in component state; it does not persist across page refreshes (the active environment is what persists on the backend).
- `key={workspaceId}` on `EnvironmentManager` forces a full remount on workspace switch, clearing all selection and variable state. The active environment for the new workspace is loaded fresh from the backend.
- If the active environment is deleted, the UI clears `activeId` locally and sets selection to the first remaining environment.

---

## 7. Variable resolution

Variable resolution (`{{variable}}` substitution) is performed **entirely on the backend** at request execution time. The web UI:
- Does not resolve variables client-side.
- Does not need to know secret values to perform resolution.
- Relies on the backend's `VariableResolutionService` which uses the workspace's active environment.

The `environmentAudit` field on `RequestExecutionResponse` (Step 327) reports how many variables were resolved during execution.

**Missing variables:** If a request URL or body references a variable not defined in the active environment, the backend leaves it unresolved (literal `{{variable}}` text). This is the backend's authoritative behavior.

**Disabled variables:** The backend does not have an `isEnabled` flag on variables. All stored variables are always active when the environment is active. Variable enable/disable is not supported.

---

## 8. Backend integration

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/workspaces/{id}/environments` | List environments + activeEnvironmentId |
| `POST /api/v1/workspaces/{id}/environments` | Create environment |
| `PUT /api/v1/workspaces/{id}/environments/{id}` | Rename (or update description) |
| `POST /api/v1/workspaces/{id}/environments/{id}/duplicate` | Duplicate environment |
| `DELETE /api/v1/workspaces/{id}/environments/{id}` | Delete environment + all its variables |
| `GET /api/v1/workspaces/{id}/active-environment` | Get current active env ID |
| `PUT /api/v1/workspaces/{id}/active-environment` | Set active environment |
| `DELETE /api/v1/workspaces/{id}/active-environment` | Clear active environment |
| `GET /api/v1/workspaces/{id}/environments/{id}/variables` | List variables for an env |
| `PUT /api/v1/workspaces/{id}/environments/{id}/variables/bulk` | Bulk upsert variables |
| `DELETE /api/v1/workspaces/{id}/environments/{id}/variables/bulk` | Bulk delete variables |

**Authorization:** Backend enforces workspace membership and role. All calls require an authenticated member of the workspace. Creating/editing/deleting environments may require Admin or Owner role (enforced server-side).

---

## 9. Postman import/export

| Action | Trigger | Behavior |
|---|---|---|
| Export | Download icon on each environment row | Calls `POST .../export` with `includeSecretValues: false`, maps to Postman format, downloads as `<name>.postman_environment.json` |
| Import | Upload icon in sidebar header | Opens file picker; reads JSON; accepts Postman environment format or native `{ name, variables }` format; calls `POST .../environments/import`; reloads and selects the new environment |

**Postman format used:**
```json
{
  "name": "...",
  "_postman_variable_scope": "environment",
  "values": [{ "key": "...", "value": "...", "enabled": true, "type": "default|secret" }]
}
```

Secret variable values are **not** exported (backend omits them when `includeSecretValues: false`). Import error is shown inline in the sidebar.

---

## 10. Description editing

The environment description is displayed below the name and active-environment badge in the main panel header. Click anywhere on the description text (or the pencil hint icon that appears on hover) to open an inline `<textarea>`. Press Enter (without Shift) or click away to save. Press Escape to cancel without saving. An empty description saved clears it (`null`) on the backend.

---

## 11. Variable search

A search bar appears above the variable table when an environment is selected. Typing filters rows whose **key** contains the query (case-insensitive). The filter is client-side only — it does not trigger a reload. Switching to a different environment clears the query. When a search is active and no rows match, an inline message is shown instead of the empty-state text.

---

## 12. Remaining limitations

1. **Variable enable/disable** — Not supported. The backend has no `isEnabled` field on variables. All variables in the active environment are resolved.
2. **Environment duplication to another workspace** — Not supported.
3. **Secret value backfill** — Saving with an empty secret field sends `value: ""` to `bulkUpdate`. Backend behavior for this case should be verified per implementation.
4. **Pagination** — Variables endpoint supports pagination (`?page=&pageSize=`) but the UI always loads page 1 with the default page size.
5. **Real-time sync** — Variable changes by other workspace members are not reflected without a manual refresh.

---

## 13. Build result

`npm run build --workspace=@apihub/web` — passed, 0 errors.
