namespace ApiHub.Api.Modules.Workspaces.Models;

public sealed record InviteWorkspaceMemberRequest(
    string Email,
    string Role
);
