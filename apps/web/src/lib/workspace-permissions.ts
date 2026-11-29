/**
 * Client-side permission helpers mirroring backend WorkspaceRoles logic.
 * These are UX conveniences only — the backend enforces the actual rules.
 */

export function canManageMembers(role: string | null): boolean {
  return role === "Owner" || role === "Admin";
}

export function canChangeRole(role: string | null): boolean {
  return role === "Owner";
}

/**
 * Whether currentRole can remove a member with targetRole.
 * Mirrors backend: Owner removes anyone except themselves; Admin removes Members only.
 */
export function canRemoveMember(
  currentRole: string | null,
  targetRole: string,
  isCurrentUser: boolean
): boolean {
  if (isCurrentUser) return false; // use leave instead
  if (currentRole === "Owner") return targetRole !== "Owner";
  if (currentRole === "Admin") return targetRole === "Member";
  return false;
}

export function canLeaveWorkspace(role: string | null): boolean {
  return role !== null && role !== "Owner";
}

export function canDeleteWorkspace(role: string | null): boolean {
  return role === "Owner";
}
