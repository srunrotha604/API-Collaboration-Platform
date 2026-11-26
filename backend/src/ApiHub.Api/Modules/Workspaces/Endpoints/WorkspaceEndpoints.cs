using System.Net.Mail;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Models;
using ApiHub.Api.Modules.Workspaces.Services;

namespace ApiHub.Api.Modules.Workspaces.Endpoints;

public static class WorkspaceEndpoints
{
    public static RouteGroupBuilder MapWorkspaceEndpoints(
        this RouteGroupBuilder endpoints)
    {
        endpoints.MapGet("/", async (
            ICurrentUserService currentUser,
            WorkspaceService workspaceService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            var workspaces = await workspaceService.ListMyWorkspacesAsync(
                currentUser.UserId
            );

            return Results.Ok(workspaces);
        })
        .RequireAuthorization();

        endpoints.MapGet("/{id:guid}", async (
            Guid id,
            ICurrentUserService currentUser,
            WorkspaceService workspaceService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            var workspace = await workspaceService.GetByIdAsync(
                id,
                currentUser.UserId
            );

            if (workspace is null)
            {
                return Results.NotFound(new
                {
                    message = "Workspace not found."
                });
            }

            return Results.Ok(workspace);
        })
        .RequireAuthorization();

        endpoints.MapPut("/{id:guid}", async (
            Guid id,
            UpdateWorkspaceRequest request,
            ICurrentUserService currentUser,
            WorkspaceService workspaceService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return Results.BadRequest(new
                {
                    message = "Workspace name is required."
                });
            }

            if (request.Name.Trim().Length > 100)
            {
                return Results.BadRequest(new
                {
                    message = "Workspace name cannot exceed 100 characters."
                });
            }

            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            var workspace = await workspaceService.UpdateAsync(
                id,
                currentUser.UserId,
                request
            );

            if (workspace is null)
            {
                return Results.NotFound(new
                {
                    message = "Workspace not found."
                });
            }

            return Results.Ok(workspace);
        })
        .RequireAuthorization();

        endpoints.MapDelete("/{id:guid}", async (
            Guid id,
            ICurrentUserService currentUser,
            WorkspaceService workspaceService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            var deleted = await workspaceService.DeleteAsync(
                id,
                currentUser.UserId
            );

            if (!deleted)
            {
                return Results.NotFound(new
                {
                    message = "Workspace not found."
                });
            }

            return Results.NoContent();
        })
        .RequireAuthorization();

        endpoints.MapPost("/", async (
            CreateWorkspaceRequest request,
            ICurrentUserService currentUser,
            WorkspaceService workspaceService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(request.Name))
            {
                return Results.BadRequest(new
                {
                    message = "Workspace name is required."
                });
            }

            if (request.Name.Trim().Length > 100)
            {
                return Results.BadRequest(new
                {
                    message = "Workspace name cannot exceed 100 characters."
                });
            }

            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            var workspace = await workspaceService.CreateAsync(
                currentUser.UserId,
                request
            );

            return Results.Created(
                $"/api/v1/workspaces/{workspace.Id}",
                workspace
            );
        })
        .RequireAuthorization();

        endpoints.MapGet("/{id:guid}/invitations", async (
            Guid id,
            ICurrentUserService currentUser,
            WorkspaceInvitationService invitationService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            try
            {
                var invitations = await invitationService.ListInvitationsAsync(
                    id,
                    currentUser.UserId
                );

                return Results.Ok(invitations);
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
        })
        .RequireAuthorization();

        endpoints.MapPost("/{id:guid}/invitations", async (
            Guid id,
            InviteWorkspaceMemberRequest request,
            ICurrentUserService currentUser,
            WorkspaceInvitationService invitationService
        ) =>
        {
            if (string.IsNullOrWhiteSpace(currentUser.UserId))
            {
                return Results.Unauthorized();
            }

            if (string.IsNullOrWhiteSpace(request.Email))
            {
                return Results.BadRequest(new
                {
                    message = "Email is required."
                });
            }

            try
            {
                _ = new MailAddress(request.Email.Trim());
            }
            catch (FormatException)
            {
                return Results.BadRequest(new
                {
                    message = "Invalid email address."
                });
            }

            var role = request.Role?.Trim();

            if (role != "Admin" && role != "Member")
            {
                return Results.BadRequest(new
                {
                    message = "Role must be Admin or Member."
                });
            }

            try
            {
                var invitation = await invitationService.InviteAsync(
                    id,
                    currentUser.UserId,
                    request with { Role = role }
                );

                return Results.Created(
                    $"/api/v1/workspaces/{id}/invitations/{invitation!.Id}",
                    invitation
                );
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Forbid();
            }
            catch (InvalidOperationException ex)
            {
                return Results.Conflict(new
                {
                    message = ex.Message
                });
            }
        })
        .RequireAuthorization();

        return endpoints;
    }
}
