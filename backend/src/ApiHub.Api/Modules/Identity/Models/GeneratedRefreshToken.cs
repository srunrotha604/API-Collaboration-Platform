namespace ApiHub.Api.Modules.Identity.Models;

public sealed record GeneratedRefreshToken(
    RefreshToken Entity,
    string RawToken
);
