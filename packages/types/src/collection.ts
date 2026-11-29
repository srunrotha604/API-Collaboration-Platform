export interface Collection {
  id: string;
  workspaceId: string;
  name: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionFolder {
  id: string;
  collectionId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  createdByUserId?: string;
  createdAt: string;
  updatedAt: string;
  children?: CollectionFolder[];
}
