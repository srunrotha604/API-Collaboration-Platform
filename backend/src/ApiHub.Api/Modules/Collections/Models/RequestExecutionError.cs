namespace ApiHub.Api.Modules.Collections.Models;

public sealed record RequestExecutionError(
    string Code,
    string Message
);
