using System.Security.Cryptography;
using ApiHub.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentSecretService
{
    private readonly AppDbContext _dbContext;
    private readonly IDataProtector _protector;

    public EnvironmentSecretService(
        AppDbContext dbContext,
        IDataProtectionProvider dataProtectionProvider)
    {
        _dbContext = dbContext;

        _protector = dataProtectionProvider.CreateProtector(
            "ApiHub.EnvironmentVariables.v1");
    }

    public async Task<string?> DecryptSecretAsync(
        Guid environmentId,
        string key,
        CancellationToken cancellationToken = default)
    {
        var variable = await _dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .FirstOrDefaultAsync(
                x => x.EnvironmentId == environmentId &&
                     x.Key == key,
                cancellationToken);

        if (variable is null)
            return null;

        if (!variable.IsSecret)
        {
            throw new InvalidOperationException(
                "The requested environment variable is not a secret.");
        }

        try
        {
            return _protector.Unprotect(variable.Value);
        }
        catch (CryptographicException)
        {
            throw new InvalidOperationException(
                "Unable to decrypt the environment secret.");
        }
    }
}
