using System.Security.Cryptography;
using System.Text.RegularExpressions;
using ApiHub.Api.Modules.Environments.DTOs;
using ApiHub.Api.Modules.Environments.Exceptions;
using ApiHub.Api.Modules.Environments.Models;
using Microsoft.AspNetCore.DataProtection;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentResolutionContext
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled);

    private readonly IReadOnlyDictionary<string, EnvironmentVariable> _variables;
    private readonly IDataProtector _protector;

    public EnvironmentResolutionContext(
        IEnumerable<EnvironmentVariable> variables,
        IDataProtectionProvider dataProtectionProvider)
    {
        _variables = variables.ToDictionary(
            x => x.Key,
            StringComparer.Ordinal);

        _protector = dataProtectionProvider.CreateProtector(
            "ApiHub.EnvironmentVariables.v1");
    }

    public string ResolveText(string input)
    {
        return VariablePattern.Replace(input, match =>
        {
            var key = match.Groups[1].Value;

            if (!_variables.TryGetValue(key, out var variable))
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_VARIABLE_NOT_FOUND",
                    $"Environment variable '{key}' was not found.");

            if (!variable.IsSecret)
                return variable.Value;

            try
            {
                return _protector.Unprotect(variable.Value);
            }
            catch (CryptographicException)
            {
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_SECRET_DECRYPTION_FAILED",
                    "An environment secret could not be decrypted.");
            }
        });
    }

    public IReadOnlyList<EnvironmentVariableDiagnostic> Diagnose(
        IEnumerable<string> referencedKeys)
    {
        return referencedKeys
            .Distinct(StringComparer.Ordinal)
            .Select(key =>
            {
                var exists = _variables.TryGetValue(key, out var variable);

                return new EnvironmentVariableDiagnostic(
                    Key: key,
                    Exists: exists,
                    IsSecret: exists && variable!.IsSecret,
                    IsResolved: exists);
            })
            .ToList();
    }
}
