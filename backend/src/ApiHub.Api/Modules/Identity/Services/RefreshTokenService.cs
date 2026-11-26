using System.Security.Cryptography;
using System.Text;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Identity.Models;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Identity.Services;

public class RefreshTokenService(AppDbContext db)
{
    public static string GenerateToken()
    {
        var randomBytes = RandomNumberGenerator.GetBytes(64);

        return Convert.ToBase64String(randomBytes)
            .Replace("+", "-")
            .Replace("/", "_")
            .TrimEnd('=');
    }

    public static string HashToken(string token)
    {
        var hash = SHA256.HashData(
            Encoding.UTF8.GetBytes(token)
        );

        return Convert.ToHexString(hash);
    }

    public async Task<GeneratedRefreshToken> CreateAsync(
        string userId,
        Guid? familyId = null)
    {
        var rawToken = GenerateToken();

        var refreshToken = new RefreshToken
        {
            UserId = userId,
            TokenHash = HashToken(rawToken),
            FamilyId = familyId ?? Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddDays(7)
        };

        db.RefreshTokens.Add(refreshToken);

        await db.SaveChangesAsync();

        return new GeneratedRefreshToken(refreshToken, rawToken);
    }
}
