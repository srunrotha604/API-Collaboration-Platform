namespace ApiHub.Api.Modules.Environments.DTOs;

public sealed record CreateEnvironmentRequest(
    string Name,
    string? Description
);

public sealed record UpdateEnvironmentRequest(
    string Name,
    string? Description
);

public sealed record EnvironmentResponse(
    Guid Id,
    Guid WorkspaceId,
    string Name,
    string? Description,
    string CreatedByUserId,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public sealed record EnvironmentListResponse(
    IReadOnlyList<EnvironmentResponse> Environments,
    Guid? ActiveEnvironmentId
);

public sealed record SetActiveEnvironmentRequest(
    Guid EnvironmentId
);
