using System.Net;

namespace ApiHub.Api.Modules.Collections.Models;

public sealed record ValidatedDestination(
    Uri OriginalUri,
    IReadOnlyList<IPAddress> Addresses
);
