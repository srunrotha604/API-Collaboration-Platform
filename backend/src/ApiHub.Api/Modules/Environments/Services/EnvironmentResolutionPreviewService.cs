using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Exceptions;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentResolutionPreviewService(
    AppDbContext dbContext,
    WorkspaceAuthorizationService authorizationService,
    ICurrentUserService currentUserService,
    EnvironmentResolutionContextFactory contextFactory)
{
    private const int MaxInputLength = 10_000;

    public async Task<EnvironmentResolutionPreviewResponse> PreviewAsync(
        Guid workspaceId,
        Guid environmentId,
        string input,
        CancellationToken cancellationToken = default)
    {
        var userId = currentUserService.UserId
            ?? throw new UnauthorizedAccessException();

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

        if (input.Length > MaxInputLength)
            throw new ArgumentException("Preview input is too large.");

        var context = await contextFactory.CreateAsync(environmentId, cancellationToken);

        if (context is null)
            throw new KeyNotFoundException("Environment variables were not found.");

        var referencedVariables = context.GetReferencedVariables(input);

        try
        {
            var resolvedValue = context.ResolveText(input);
            var containsSecrets = context.ContainsSecrets(input);

            // Never return decrypted secret values to the browser.
            return new EnvironmentResolutionPreviewResponse(
                ResolvedValue: containsSecrets ? null : resolvedValue,
                ContainsSecrets: containsSecrets,
                ReferencedVariables: referencedVariables
            );
        }
        catch (EnvironmentResolutionException)
        {
            throw;
        }
    }
}
