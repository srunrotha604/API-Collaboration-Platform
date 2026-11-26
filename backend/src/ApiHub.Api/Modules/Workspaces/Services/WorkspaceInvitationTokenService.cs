using System.Security.Cryptography;
using ApiHub.Api.Modules.Workspaces.Models;

namespace ApiHub.Api.Modules.Workspaces.Services;

public class WorkspaceInvitationTokenService
{
    public GeneratedInvitationToken Create(
        Guid workspaceId,
        string email,
        string role,
        string invitedByUserId)
    {
        var rawToken = Convert.ToBase64String(
            RandomNumberGenerator.GetBytes(64)
        )
        .Replace("+", "-")
        .Replace("/", "_")
        .Replace("=", "");

        var tokenHash = HashToken(rawToken);

        var now = DateTime.UtcNow;

        var invitation = new WorkspaceInvitation
        {
            WorkspaceId = workspaceId,
            Email = email.Trim().ToLowerInvariant(),
            Role = role,
            TokenHash = tokenHash,
            InvitedByUserId = invitedByUserId,
            CreatedAt = now,
            ExpiresAt = now.AddDays(7)
        };

        return new GeneratedInvitationToken(
            invitation,
            rawToken
        );
    }

    public static string HashToken(string rawToken)
    {
        var hash = SHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(rawToken)
        );

        return Convert.ToHexString(hash);
    }
}
