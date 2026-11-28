export interface WorkspaceListItem {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  createdAt: string;
}

export interface WorkspaceMemberListItem {
  userId: string;
  email: string;
  displayName: string;
  role: string;
  joinedAt: string;
}
