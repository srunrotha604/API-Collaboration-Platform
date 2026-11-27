using System.Security.Cryptography;
using System.Text.RegularExpressions;
using ApiHub.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class VariableResolutionService
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled);

    private readonly AppDbContext _dbContext;
    private readonly IDataProtector _protector;

    public VariableResolutionService(
        AppDbContext dbContext,
        IDataProtectionProvider dataProtectionProvider)
    {
        _dbContext = dbContext;
        _protector = dataProtectionProvider.CreateProtector(
            "ApiHub.EnvironmentVariables.v1");
    }

    public async Task<string> ResolveAsync(
        Guid environmentId,
        string input,
        CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrEmpty(input))
            return input;

        var variables = await _dbContext.WorkspaceEnvironmentVariables
            .AsNoTracking()
            .Where(x => x.EnvironmentId == environmentId)
            .ToListAsync(cancellationToken);

        var variableMap = new Dictionary<string, string>(StringComparer.Ordinal);

        foreach (var variable in variables)
        {
            try
            {
                variableMap[variable.Key] = variable.IsSecret
                    ? _protector.Unprotect(variable.Value)
                    : variable.Value;
            }
            catch (CryptographicException)
            {
                throw new InvalidOperationException(
                    "Unable to decrypt an environment secret.");
            }
        }

        return VariablePattern.Replace(input, match =>
        {
            var key = match.Groups[1].Value;

            if (!variableMap.TryGetValue(key, out var value))
                throw new ArgumentException(
                    $"Environment variable '{key}' is not defined in the selected environment.");

            return value;
        });
    }
}
