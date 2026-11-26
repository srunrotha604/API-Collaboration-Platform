namespace ApiHub.Api.Modules.Identity.Models;

public sealed record LoginResponse(
    string AccessToken,
    string RefreshToken,
    string TokenType,
    int ExpiresIn
);
