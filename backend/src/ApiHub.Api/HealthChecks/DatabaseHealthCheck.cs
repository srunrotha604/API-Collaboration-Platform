using Microsoft.Extensions.Diagnostics.HealthChecks;
using ApiHub.Api.Data;

namespace ApiHub.Api.HealthChecks;

public class DatabaseHealthCheck(
    IServiceScopeFactory scopeFactory,
    ILogger<DatabaseHealthCheck> logger) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.CanConnectAsync(cancellationToken);
            return HealthCheckResult.Healthy();
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Database health check failed.");
            return HealthCheckResult.Unhealthy("Database is unreachable.");
        }
    }
}
