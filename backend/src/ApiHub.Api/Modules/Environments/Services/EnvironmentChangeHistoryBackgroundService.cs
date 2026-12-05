using Microsoft.Extensions.Options;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentChangeHistoryBackgroundService(
    IServiceScopeFactory scopeFactory,
    IOptions<EnvironmentHistoryOptions> options,
    ILogger<EnvironmentChangeHistoryBackgroundService> logger)
    : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var retentionDays = options.Value.RetentionDays;

        if (retentionDays < 1)
        {
            logger.LogWarning(
                "Environment history cleanup is disabled because RetentionDays ({Days}) is invalid.",
                retentionDays);
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var service = scope.ServiceProvider
                    .GetRequiredService<EnvironmentChangeHistoryCleanupService>();

                await service.CleanupAsync(stoppingToken);
            }
            catch (OperationCanceledException)
                when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Environment change history cleanup failed.");
            }

            await Task.Delay(TimeSpan.FromHours(24), stoppingToken);
        }
    }
}
