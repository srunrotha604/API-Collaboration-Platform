namespace ApiHub.Api.Modules.Identity.Models;

public sealed record RegisterResponse(
    string UserId,
    string Email,
    string DisplayName,
    DateTime CreatedAt
);
