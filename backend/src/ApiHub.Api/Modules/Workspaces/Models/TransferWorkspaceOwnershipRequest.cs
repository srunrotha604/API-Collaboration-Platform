namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record TransferWorkspaceOwnershipRequest(
    string TargetUserId
);
