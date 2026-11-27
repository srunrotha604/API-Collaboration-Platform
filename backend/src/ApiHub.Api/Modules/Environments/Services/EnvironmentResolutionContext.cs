using System.Security.Cryptography;
using System.Text.RegularExpressions;
using ApiHub.Api.Modules.Environments.Constants;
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

    // Tracks the current recursive resolution path to detect circular references.
    // The finally block in ResolveTextInternal removes each key on unwind,
    // so independent references to the same variable (e.g. two vars both using baseUrl)
    // are correctly allowed across separate ResolveText calls.
    private readonly HashSet<string> _resolvingKeys =
        new(StringComparer.Ordinal);

    // Per-execution cache: populated after successful full resolution of a variable.
    // Prevents redundant decryption and recursion when the same variable is
    // referenced by multiple fields in one request (e.g. apiUrl in URL and headers).
    // Never persisted or shared between executions.
    private readonly Dictionary<string, string> _resolvedValues =
        new(StringComparer.Ordinal);

    // Audit: records which variable keys were accessed during this execution.
    // Keys only — never values.
    private readonly HashSet<string> _resolvedVariableKeys =
        new(StringComparer.Ordinal);

    private readonly HashSet<string> _secretVariableKeys =
        new(StringComparer.Ordinal);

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
        if (input.Length > EnvironmentResolutionLimits.MaxOutputLength)
            throw new EnvironmentResolutionException(
                "ENVIRONMENT_INPUT_TOO_LARGE",
                "Input exceeded the allowed size.");

        var result = ResolveTextInternal(input, 0);

        if (result.Length > EnvironmentResolutionLimits.MaxOutputLength)
            throw new EnvironmentResolutionException(
                "ENVIRONMENT_OUTPUT_TOO_LARGE",
                "Resolved output exceeded the allowed size.");

        return result;
    }

    private string ResolveTextInternal(string input, int depth)
    {
        if (depth > EnvironmentResolutionLimits.MaxDepth)
            throw new EnvironmentResolutionException(
                "ENVIRONMENT_MAX_DEPTH_EXCEEDED",
                "Environment variable dependency depth exceeded the allowed limit.");

        return VariablePattern.Replace(input, match =>
        {
            var key = match.Groups[1].Value;

            if (_resolvedValues.TryGetValue(key, out var cachedValue))
                return cachedValue;

            if (!_variables.TryGetValue(key, out var variable))
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_VARIABLE_NOT_FOUND",
                    $"Environment variable '{key}' was not found.");

            if (_resolvingKeys.Contains(key))
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_CIRCULAR_REFERENCE",
                    "Circular environment variable reference detected.");

            if (!_resolvedVariableKeys.Contains(key) &&
                _resolvedVariableKeys.Count >= EnvironmentResolutionLimits.MaxResolvedVariables)
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_VARIABLE_LIMIT_EXCEEDED",
                    "Too many environment variables were resolved.");

            _resolvingKeys.Add(key);
            _resolvedVariableKeys.Add(key);

            if (variable.IsSecret)
                _secretVariableKeys.Add(key);

            try
            {
                var value = variable.IsSecret
                    ? _protector.Unprotect(variable.Value)
                    : variable.Value;

                var resolvedValue = ResolveTextInternal(value, depth + 1);

                if (resolvedValue.Length > EnvironmentResolutionLimits.MaxOutputLength)
                    throw new EnvironmentResolutionException(
                        "ENVIRONMENT_OUTPUT_TOO_LARGE",
                        "Resolved environment variable output exceeded the allowed size.");

                _resolvedValues[key] = resolvedValue;

                return resolvedValue;
            }
            catch (EnvironmentResolutionException)
            {
                throw;
            }
            catch (Exception)
            {
                throw new EnvironmentResolutionException(
                    "ENVIRONMENT_SECRET_DECRYPTION_FAILED",
                    "An environment variable could not be decrypted.");
            }
            finally
            {
                _resolvingKeys.Remove(key);
            }
        });
    }

    public IReadOnlyList<string> GetReferencedVariables(string input)
    {
        return VariablePattern
            .Matches(input)
            .Select(match => match.Groups[1].Value)
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }

    public bool ContainsSecrets(string input)
    {
        ResolveText(input);
        return _secretVariableKeys.Count > 0;
    }

    public EnvironmentResolutionAuditDto GetAuditMetadata(Guid environmentId)
    {
        var resolvedKeys = _resolvedVariableKeys
            .OrderBy(x => x, StringComparer.Ordinal)
            .ToList();

        var secretKeys = _secretVariableKeys
            .OrderBy(x => x, StringComparer.Ordinal)
            .ToList();

        return new EnvironmentResolutionAuditDto(
            environmentId,
            resolvedKeys.Count,
            resolvedKeys,
            secretKeys
        );
    }

    public EnvironmentExecutionValidationResponse ValidateForExecution(
        IEnumerable<string> inputs)
    {
        var inputList = inputs.ToList();

        var referencedVariables = inputList
            .SelectMany(GetReferencedVariables)
            .Distinct(StringComparer.Ordinal)
            .ToList();

        var errors = new List<string>();

        foreach (var input in inputList)
        {
            try
            {
                ResolveText(input);
            }
            catch (EnvironmentResolutionException exception)
            {
                errors.Add(exception.ErrorCode);
            }
        }

        return new EnvironmentExecutionValidationResponse(
            errors.Count == 0,
            errors.Distinct().ToList(),
            referencedVariables
        );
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
