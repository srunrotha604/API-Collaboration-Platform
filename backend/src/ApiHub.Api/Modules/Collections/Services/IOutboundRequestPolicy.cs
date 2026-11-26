using ApiHub.Api.Modules.Collections.Models;

namespace ApiHub.Api.Modules.Collections.Services;

public interface IOutboundRequestPolicy
{
    Task<ValidatedDestination> ValidateAsync(
        Uri destination,
        CancellationToken cancellationToken = default);
}
