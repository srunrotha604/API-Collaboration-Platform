namespace ApiHub.Api.Modules.Collections.Services;

public sealed class OutboundRequestBlockedException(string message)
    : Exception(message);
