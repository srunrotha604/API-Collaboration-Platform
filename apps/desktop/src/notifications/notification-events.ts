// Event names match backend WorkspaceEvents.cs and WorkspaceNotificationService.cs exactly.
export const NotificationEvents = {
  WorkspaceNotificationReceived: "WorkspaceNotificationReceived",

  CollectionCreated: "CollectionCreated",
  CollectionUpdated: "CollectionUpdated",
  CollectionDeleted: "CollectionDeleted",

  FolderCreated: "FolderCreated",
  FolderUpdated: "FolderUpdated",
  FolderMoved: "FolderMoved",
  FolderDeleted: "FolderDeleted",

  RequestCreated: "RequestCreated",
  RequestUpdated: "RequestUpdated",
  RequestDeleted: "RequestDeleted",
  RequestMoved: "RequestMoved",
  RequestReordered: "RequestReordered",

  UserJoined: "UserJoined",
  UserLeft: "UserLeft",
  UserStartedTyping: "UserStartedTyping",
  UserStoppedTyping: "UserStoppedTyping",
  UserStartedEditing: "UserStartedEditing",
  UserStoppedEditing: "UserStoppedEditing",
} as const;
