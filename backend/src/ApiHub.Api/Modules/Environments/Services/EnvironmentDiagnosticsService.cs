using ApiHub.Api.Modules.Environments.DTOs;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentDiagnosticsService(
    ActiveEnvironmentService activeEnvironmentService,
    EnvironmentResolutionContextFactory contextFactory,
    EnvironmentVariableExtractor extractor)
{
    public async Task<EnvironmentDiagnosticsResponse> DiagnoseAsync(
        Guid workspaceId,
        string? url,
        string? headersJson,
        string? queryParamsJson,
        string? body,
        CancellationToken cancellationToken = default)
    {
        var environmentId = await activeEnvironmentService.GetActiveEnvironmentAsync(
            workspaceId,
            cancellationToken);

        var context = await contextFactory.CreateAsync(
            environmentId,
            cancellationToken);

        var keys = extractor.Extract(url, headersJson, queryParamsJson, body);

        var diagnostics = context?.Diagnose(keys)
            ?? keys.Select(key =>
                new EnvironmentVariableDiagnostic(
                    Key: key,
                    Exists: false,
                    IsSecret: false,
                    IsResolved: false))
                .ToList();

        return new EnvironmentDiagnosticsResponse(
            environmentId,
            diagnostics,
            diagnostics.All(x => x.IsResolved));
    }
}
