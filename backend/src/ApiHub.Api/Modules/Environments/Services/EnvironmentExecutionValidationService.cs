using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentExecutionValidationService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    EnvironmentResolutionContextFactory contextFactory)
{
    public async Task<EnvironmentExecutionValidationResponse> ValidateAsync(
        Guid workspaceId,
        Guid environmentId,
        IEnumerable<string> inputs,
        string userId,
        CancellationToken cancellationToken = default)
    {
        if (!await authorizationService.CanViewAsync(workspaceId, userId))
            throw new UnauthorizedAccessException();

        var environmentExists = await dbContext.WorkspaceEnvironments
            .AnyAsync(
                x => x.Id == environmentId &&
                     x.WorkspaceId == workspaceId,
                cancellationToken
            );

        if (!environmentExists)
            throw new KeyNotFoundException("Environment not found.");

        var context = await contextFactory.CreateAsync(environmentId, cancellationToken);

        if (context is null)
            throw new KeyNotFoundException("Environment variables could not be loaded.");

        return context.ValidateForExecution(inputs);
    }
}
