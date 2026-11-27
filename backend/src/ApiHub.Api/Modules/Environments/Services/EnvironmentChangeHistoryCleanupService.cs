using ApiHub.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentHistoryOptions
{
    public int RetentionDays { get; set; } = 180;
}

public sealed class EnvironmentChangeHistoryCleanupService(
    AppDbContext dbContext,
    IOptions<EnvironmentHistoryOptions> options,
    ILogger<EnvironmentChangeHistoryCleanupService> logger)
{
    public async Task<int> CleanupAsync(
        CancellationToken cancellationToken = default)
    {
        var retentionDays = options.Value.RetentionDays;

        if (retentionDays < 1)
            throw new InvalidOperationException(
                "Environment history retention must be at least one day.");

        var cutoff = DateTime.UtcNow.AddDays(-retentionDays);

        var deletedCount = await dbContext.EnvironmentChangeLogs
            .Where(x => x.CreatedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        logger.LogInformation(
            "Environment history cleanup completed. Deleted {DeletedCount} records older than {Cutoff}.",
            deletedCount,
            cutoff);

        return deletedCount;
    }
}
