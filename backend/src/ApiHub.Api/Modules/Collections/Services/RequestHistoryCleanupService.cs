using Microsoft.EntityFrameworkCore;
using ApiHub.Api.Data;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class RequestHistoryCleanupService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    ILogger<RequestHistoryCleanupService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(
        CancellationToken stoppingToken)
    {
        var retentionDays = configuration.GetValue<int>(
            "RequestHistory:RetentionDays", 90);

        if (retentionDays < 1)
        {
            logger.LogWarning(
                "Request history cleanup is disabled because retention days is invalid.");

            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CleanupAsync(retentionDays, stoppingToken);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(
                    ex,
                    "Request history cleanup failed.");
            }

            await Task.Delay(
                TimeSpan.FromHours(24),
                stoppingToken);
        }
    }

    private async Task CleanupAsync(
        int retentionDays,
        CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var cutoff = DateTime.UtcNow.AddDays(-retentionDays);

        var deletedCount = await db.RequestHistories
            .Where(x => x.StartedAt < cutoff)
            .ExecuteDeleteAsync(cancellationToken);

        logger.LogInformation(
            "Request history cleanup completed. Deleted {Count} records older than {Cutoff}.",
            deletedCount,
            cutoff);
    }
}
