export type GlobalSearchResult =
  | {
      type: "workspace";
      id: string;
      title: string;
      subtitle?: string;
    }
  | {
      type: "collection";
      id: string;
      title: string;
      subtitle?: string;
      workspaceId: string;
    }
  | {
      type: "folder";
      id: string;
      title: string;
      subtitle?: string;
      collectionId: string;
      workspaceId: string;
    }
  | {
      type: "request";
      id: string;
      title: string;
      subtitle?: string;
      collectionId: string;
      workspaceId: string;
      method: string;
    };
