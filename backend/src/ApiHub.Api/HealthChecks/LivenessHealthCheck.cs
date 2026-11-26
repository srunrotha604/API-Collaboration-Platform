using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace ApiHub.Api.HealthChecks;

public class LivenessHealthCheck : IHealthCheck
{
    public Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
        => Task.FromResult(HealthCheckResult.Healthy("API process is running."));
}
