# Web — Team Collaboration: Members, Invitations, and Roles

**Step 324 — implemented 2026-11-29**

---

## 1. Existing functionality (pre-step)

- `WorkspaceProvider` loaded members for the selected workspace and exposed them via `useWorkspace().members`.
- `WorkspaceOverview` rendered a read-only member list (name, email, role badge).
- Member and invitation sections in the sidebar were stubs ("coming soon").
- `workspaceMemberService` and `workspaceInvitationService` existed in `@apihub/api-client` but were unused beyond the overview list.

---

## 2. Implemented changes

| File | Change |
|---|---|
| `packages/api-client/…/workspace-invitation.service.ts` | Extended `WorkspaceInvitation` type with `invitedByUserId`, `acceptedAt`, `revokedAt`, `invitationToken` to match backend list and create response DTOs |
| `providers/WorkspaceProvider.tsx` | Added `membersLoading` state, `reloadMembers()` function (increments a version counter that re-triggers the members fetch effect) |
| `lib/workspace-permissions.ts` | New centralized permission helpers: `canManageMembers`, `canChangeRole`, `canRemoveMember`, `canLeaveWorkspace`, `canDeleteWorkspace` |
| `features/workspace/WorkspaceMembers.tsx` + `.css` | Full member management panel: role badges, role-change dropdown (Owner only), remove button (role-gated), leave workspace button, confirm dialogs |
| `features/workspace/WorkspaceInvitations.tsx` + `.css` | Invitation panel: email + role invite form, pending invitation list with cancel, past invitation history, invitation link copy (for environments without email delivery) |
| `app/accept-invitation/page.tsx` | New route — handles invitation token acceptance, redirects unauthenticated users to login with `redirect` param preserved |
| `app/login/page.tsx` | Added `redirect` query param support; refactored into `LoginContent` child wrapped in `<Suspense>` to satisfy Next.js `useSearchParams` requirements |
| `features/workspace/WorkspaceOverview.tsx` | Added `onNavigate` prop; "Invite Member" quick-action now navigates to the Invitations section |
| `app/workspaces/page.tsx` | Wired `WorkspaceMembers` and `WorkspaceInvitations` into the Members and Invitations sections; added `onNavigate` to `WorkspaceContent` |

---

## 3. Role and permission behavior

Based on `WorkspaceRoles` in the backend:

| Action | Owner | Admin | Member |
|---|---|---|---|
| View members | ✓ | ✓ | ✓ |
| Invite member (Admin or Member role) | ✓ | ✓ | ✗ |
| Cancel invitation | ✓ | ✓ | ✗ |
| Remove member (non-Admin/Owner) | ✓ | ✓ | ✗ |
| Remove Admin | ✓ | ✗ | ✗ |
| Change member role | ✓ | ✗ | ✗ |
| Leave workspace | ✗ | ✓ | ✓ |
| Delete workspace | ✓ | ✗ | ✗ |

**Key detail:** Role changes are **Owner-only**. The backend enforces this — the UI hides the role dropdown for Admins but the server will reject the request regardless.

The permission helpers in `lib/workspace-permissions.ts` mirror these rules client-side for UX gating. The backend remains the authority.

---

## 4. Invitation lifecycle

```
Owner/Admin invites email  →  POST /api/v1/workspaces/{id}/invitations
                           ←  InvitationResponse (includes invitationToken for manual sharing)

                           →  Invitee receives link: /accept-invitation?token=<raw token>
                           →  Invitee logs in (login page preserves redirect)
                           →  Invitee lands on /accept-invitation
                           →  POST /api/v1/workspace-invitations/accept { token }
                           →  Invitee is added as a WorkspaceMember

Owner/Admin cancels        →  DELETE /api/v1/workspaces/{id}/invitations/{invitationId}
                           →  Status → "Revoked"
```

**Statuses returned by the backend list:**
- `Pending` — created, not yet accepted, not expired
- `Accepted` — accepted; invitee is now a member
- `Revoked` — cancelled by Owner or Admin
- `Expired` — `expiresAt` has passed without acceptance

**Validation on acceptance:**
- Token not found → 404
- Already accepted → 409
- Revoked → 409
- Expired → 409
- Email mismatch (invitee's email ≠ logged-in user's email) → 403
- Email not confirmed → 403
- Already a member → 409

All of these are surfaced to the user on the accept-invitation page.

---

## 5. Backend endpoint integration

| Operation | Method | Path |
|---|---|---|
| List members | `GET` | `/api/v1/workspaces/{id}/members` |
| Remove member | `DELETE` | `/api/v1/workspaces/{id}/members/{userId}` |
| Update member role | `PATCH` | `/api/v1/workspaces/{id}/members/{userId}/role` |
| Leave workspace | `DELETE` | `/api/v1/workspaces/{id}/members/me` |
| List invitations | `GET` | `/api/v1/workspaces/{id}/invitations` |
| Create invitation | `POST` | `/api/v1/workspaces/{id}/invitations` |
| Revoke invitation | `DELETE` | `/api/v1/workspaces/{id}/invitations/{invitationId}` |
| Accept invitation | `POST` | `/api/v1/workspace-invitations/accept` |

No new endpoints were invented.

---

## 6. Known limitations

1. **Email delivery** — the backend creates invitation records and returns a raw token, but does not send emails (no SMTP integration). The UI exposes the invitation link with a "Copy link" button so the inviter can share it manually.
2. **Invitation details page** — the accept-invitation page accepts immediately on button click; it does not pre-fetch or display workspace name/role before the user accepts (would require a public endpoint to preview an invitation).
3. **Role assignment** — Admins cannot invite at Admin level; only Owners can grant Admin role. The invite form only shows the Admin option when `currentRole === "Owner"`.
4. **Real-time member updates** — member list changes by other users are not reflected without a manual refresh (SignalR wiring deferred to a later step).
5. **Transfer ownership** — the backend supports `POST /api/v1/workspaces/{id}/transfer-ownership` but no UI exposes this yet.
6. **Leave workspace redirect** — leaving a workspace triggers `window.location.reload()` to force a full re-initialization of the workspace list rather than a client-side state update. A future improvement would handle this gracefully within the SPA.

---

## 7. Build result

See the CI run / local `npm run build --workspace=@apihub/web` output. No new external dependencies were added.
