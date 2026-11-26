namespace ApiHub.Api.Modules.Identity.Models;

public sealed record RegisterRequest(
    string Email,
    string Password,
    string DisplayName
);
