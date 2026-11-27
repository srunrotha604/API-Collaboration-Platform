using System.Security.Cryptography;
using System.Text.RegularExpressions;
using ApiHub.Api.Modules.Environments.Models;
using Microsoft.AspNetCore.DataProtection;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentDependencyScanner(
    IDataProtectionProvider dataProtectionProvider)
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled);

    private readonly IDataProtector _protector =
        dataProtectionProvider.CreateProtector("ApiHub.EnvironmentVariables.v1");

    public IReadOnlyDictionary<string, IReadOnlySet<string>> Scan(
        IEnumerable<EnvironmentVariable> variables)
    {
        var variableList = variables.ToList();
        var result = new Dictionary<string, IReadOnlySet<string>>(StringComparer.Ordinal);

        foreach (var variable in variableList)
        {
            var value = variable.IsSecret
                ? DecryptSecret(variable.Value)
                : variable.Value;

            var references = VariablePattern
                .Matches(value)
                .Select(m => m.Groups[1].Value)
                .Where(key => key != variable.Key)
                .ToHashSet(StringComparer.Ordinal);

            result[variable.Key] = references;
        }

        return result;
    }

    private string DecryptSecret(string encryptedValue)
    {
        try
        {
            return _protector.Unprotect(encryptedValue);
        }
        catch (CryptographicException)
        {
            throw new InvalidOperationException(
                "A secret variable could not be decrypted during dependency analysis.");
        }
    }
}
