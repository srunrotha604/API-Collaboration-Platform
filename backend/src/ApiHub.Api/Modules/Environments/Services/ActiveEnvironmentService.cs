using ApiHub.Api.Data;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class ActiveEnvironmentService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService)
{
    public async Task<Guid?> GetActiveEnvironmentAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canView = await authorizationService
            .CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new UnauthorizedAccessException(
                "You don't have access to this workspace.");

        return await dbContext.WorkspaceMembers
            .Where(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId)
            .Select(x => x.ActiveEnvironmentId)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public async Task<Guid> SetActiveEnvironmentAsync(
        Guid workspaceId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canView = await authorizationService
            .CanViewAsync(workspaceId, userId);

        if (!canView)
            throw new UnauthorizedAccessException(
                "You don't have access to this workspace.");

        var environmentExists = await dbContext.WorkspaceEnvironments
            .AnyAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (!environmentExists)
            throw new KeyNotFoundException(
                "Environment not found in this workspace.");

        var membership = await dbContext.WorkspaceMembers
            .SingleOrDefaultAsync(
                x => x.WorkspaceId == workspaceId &&
                     x.UserId == userId,
                cancellationToken);

        if (membership is null)
            throw new UnauthorizedAccessException(
                "Workspace membership not found.");

        membership.ActiveEnvironmentId = environmentId;

        await dbContext.SaveChangesAsync(cancellationToken);

        return environmentId;
    }

    public async Task ClearActiveEnvironmentAsync(
        Guid workspaceId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException(
                "You don't have access to this workspace.");

        var membership = await dbContext.WorkspaceMembers
            .SingleOrDefaultAsync(
                x => x.WorkspaceId == workspaceId &&
                     x.UserId == userId,
                cancellationToken);

        if (membership is null)
            throw new UnauthorizedAccessException(
                "Workspace membership not found.");

        membership.ActiveEnvironmentId = null;

        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
