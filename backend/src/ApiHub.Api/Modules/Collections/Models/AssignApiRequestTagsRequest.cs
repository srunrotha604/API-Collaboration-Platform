namespace ApiHub.Api.Modules.Collections.Models;

public sealed record AssignApiRequestTagsRequest(
    List<Guid> TagIds
);
