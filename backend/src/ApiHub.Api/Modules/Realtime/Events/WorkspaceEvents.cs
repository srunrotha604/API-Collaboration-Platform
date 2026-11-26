namespace ApiHub.Api.Modules.Realtime.Events;

public static class WorkspaceEvents
{
    public const string CollectionCreated = "CollectionCreated";
    public const string CollectionUpdated = "CollectionUpdated";
    public const string CollectionDeleted = "CollectionDeleted";

    public const string FolderCreated = "FolderCreated";
    public const string FolderUpdated = "FolderUpdated";
    public const string FolderMoved = "FolderMoved";
    public const string FolderDeleted = "FolderDeleted";

    public const string RequestCreated = "RequestCreated";
    public const string RequestUpdated = "RequestUpdated";
    public const string RequestDeleted = "RequestDeleted";
    public const string RequestMoved = "RequestMoved";
    public const string RequestReordered = "RequestReordered";

    public const string UserJoined = "UserJoined";
    public const string UserLeft = "UserLeft";
    public const string UserTyping = "UserTyping";
}
