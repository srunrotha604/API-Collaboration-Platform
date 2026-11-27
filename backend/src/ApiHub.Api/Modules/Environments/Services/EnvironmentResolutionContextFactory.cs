using ApiHub.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentResolutionContextFactory(
    AppDbContext dbContext,
    IDataProtectionProvider dataProtectionProvider)
{
    public async Task<EnvironmentResolutionContext?> CreateAsync(
        Guid? environmentId,
        CancellationToken cancellationToken = default)
    {
        if (environmentId is null)
            return null;

        var variables = await dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId.Value)
            .ToListAsync(cancellationToken);

        return new EnvironmentResolutionContext(
            variables,
            dataProtectionProvider);
    }
}
