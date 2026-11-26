using ApiHub.Api.Modules.Workspaces.Models;

namespace ApiHub.Api.Modules.Workspaces.Services;

public sealed record GeneratedInvitationToken(
    WorkspaceInvitation Invitation,
    string RawToken
);
