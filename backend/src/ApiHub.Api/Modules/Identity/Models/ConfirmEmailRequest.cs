namespace ApiHub.Api.Modules.Identity.Models;

public sealed record ConfirmEmailRequest(string Email, string Token);
