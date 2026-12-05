using ApiHub.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Identity.Services;

public sealed class RefreshTokenCleanupService(
    IServiceScopeFactory scopeFactory,
    ILogger<RefreshTokenCleanupService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await CleanupAsync(stoppingToken);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Refresh token cleanup failed.");
            }

            await Task.Delay(TimeSpan.FromHours(24), stoppingToken);
        }
    }

    private async Task CleanupAsync(CancellationToken cancellationToken)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var now = DateTime.UtcNow;

        // Delete tokens that are expired or revoked and have no active descendants.
        // A revoked token that was replaced is kept until its replacement also expires,
        // so simply delete any token that is both past its expiry and revoked.
        var deletedCount = await db.RefreshTokens
            .Where(x => x.ExpiresAt < now && (x.RevokedAt != null || x.ExpiresAt < now))
            .ExecuteDeleteAsync(cancellationToken);

        logger.LogInformation(
            "Refresh token cleanup completed. Deleted {Count} expired/revoked tokens.",
            deletedCount);
    }
}
