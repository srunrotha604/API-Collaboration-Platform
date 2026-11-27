using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.Constants;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

using EnvironmentEntity =
    ApiHub.Api.Modules.Environments.Models.Environment;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService,
    EnvironmentChangeLogService changeLogService)
{
    public async Task<EnvironmentResponse> CreateAsync(
        Guid workspaceId,
        CreateEnvironmentRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException(
                "You don't have permission to manage environments.");

        var name = request.Name.Trim();

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Environment name is required.");

        if (name.Length > 100)
            throw new ArgumentException(
                "Environment name cannot exceed 100 characters.");

        var exists = await dbContext.WorkspaceEnvironments.AnyAsync(
            x => x.WorkspaceId == workspaceId && x.Name == name,
            cancellationToken);

        if (exists)
            throw new InvalidOperationException(
                "An environment with this name already exists.");

        var environment = new EnvironmentEntity
        {
            WorkspaceId = workspaceId,
            Name = name,
            Description = request.Description?.Trim(),
            CreatedByUserId = userId
        };

        dbContext.WorkspaceEnvironments.Add(environment);
        changeLogService.Queue(environment.Id, userId, EnvironmentChangeActions.EnvironmentCreated);

        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToResponse(environment);
    }

    public async Task<EnvironmentListResponse> GetAllAsync(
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

        var environments = await dbContext.WorkspaceEnvironments
            .AsNoTracking()
            .Where(x => x.WorkspaceId == workspaceId)
            .OrderBy(x => x.Name)
            .ToListAsync(cancellationToken);

        var activeEnvironmentId = await dbContext.WorkspaceMembers
            .Where(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId)
            .Select(x => x.ActiveEnvironmentId)
            .SingleOrDefaultAsync(cancellationToken);

        return new EnvironmentListResponse(
            environments.Select(MapToResponse).ToList(),
            activeEnvironmentId);
    }

    public async Task<EnvironmentResponse?> GetByIdAsync(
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

        var environment = await dbContext.WorkspaceEnvironments
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        return environment is null ? null : MapToResponse(environment);
    }

    public async Task<EnvironmentResponse?> UpdateAsync(
        Guid workspaceId,
        Guid environmentId,
        UpdateEnvironmentRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException(
                "You don't have permission to manage environments.");

        var environment = await dbContext.WorkspaceEnvironments
            .FirstOrDefaultAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (environment is null)
            return null;

        var name = request.Name.Trim();

        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Environment name is required.");

        if (name.Length > 100)
            throw new ArgumentException(
                "Environment name cannot exceed 100 characters.");

        var duplicate = await dbContext.WorkspaceEnvironments.AnyAsync(
            x => x.WorkspaceId == workspaceId &&
                 x.Id != environmentId &&
                 x.Name == name,
            cancellationToken);

        if (duplicate)
            throw new InvalidOperationException(
                "An environment with this name already exists.");

        environment.Name = name;
        environment.Description = request.Description?.Trim();
        environment.UpdatedAt = DateTime.UtcNow;

        changeLogService.Queue(environmentId, userId, EnvironmentChangeActions.EnvironmentUpdated);

        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToResponse(environment);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid environmentId,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        var canManage = await authorizationService
            .CanManageMembersAsync(workspaceId, userId);

        if (!canManage)
            throw new UnauthorizedAccessException(
                "You don't have permission to manage environments.");

        var environment = await dbContext.WorkspaceEnvironments
            .FirstOrDefaultAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken);

        if (environment is null)
            return false;

        // Clear active selections before deleting the environment.
        await dbContext.WorkspaceMembers
            .Where(x =>
                x.WorkspaceId == workspaceId &&
                x.ActiveEnvironmentId == environmentId)
            .ExecuteUpdateAsync(
                setters => setters.SetProperty(
                    x => x.ActiveEnvironmentId,
                    (Guid?)null),
                cancellationToken);

        dbContext.WorkspaceEnvironments.Remove(environment);
        changeLogService.Queue(environmentId, userId, EnvironmentChangeActions.EnvironmentDeleted);

        await dbContext.SaveChangesAsync(cancellationToken);

        return true;
    }

    public async Task<EnvironmentResponse> DuplicateAsync(
        Guid workspaceId,
        Guid environmentId,
        DuplicateEnvironmentRequest request,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

        if (!await authorizationService.CanManageMembersAsync(workspaceId, userId))
            throw new UnauthorizedAccessException(
                "You don't have permission to manage environments.");

        var name = request.Name?.Trim();

        if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
            throw new ArgumentException("Invalid environment name.");

        var source = await dbContext.WorkspaceEnvironments
            .AsNoTracking()
            .Include(x => x.Variables)
            .FirstOrDefaultAsync(
                x => x.Id == environmentId && x.WorkspaceId == workspaceId,
                cancellationToken)
            ?? throw new KeyNotFoundException("Source environment not found.");

        var nameExists = await dbContext.WorkspaceEnvironments.AnyAsync(
            x => x.WorkspaceId == workspaceId && x.Name == name,
            cancellationToken);

        if (nameExists)
            throw new InvalidOperationException(
                "An environment with this name already exists.");

        var duplicate = new EnvironmentEntity
        {
            WorkspaceId = workspaceId,
            Name = name,
            Description = request.Description?.Trim(),
            CreatedByUserId = userId,
            Variables = source.Variables.Select(v => new EnvironmentVariable
            {
                Key = v.Key,
                Value = v.Value,
                IsSecret = v.IsSecret
            }).ToList()
        };

        dbContext.WorkspaceEnvironments.Add(duplicate);
        changeLogService.Queue(duplicate.Id, userId, EnvironmentChangeActions.EnvironmentDuplicated);

        await dbContext.SaveChangesAsync(cancellationToken);

        return MapToResponse(duplicate);
    }

    private static EnvironmentResponse MapToResponse(
        EnvironmentEntity environment)
    {
        return new EnvironmentResponse(
            environment.Id,
            environment.WorkspaceId,
            environment.Name,
            environment.Description,
            environment.CreatedByUserId,
            environment.CreatedAt,
            environment.UpdatedAt);
    }
}
