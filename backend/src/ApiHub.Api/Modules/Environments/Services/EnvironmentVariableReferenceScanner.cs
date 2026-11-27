using System.Text.RegularExpressions;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentVariableReferenceScanner
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled
    );

    public bool ContainsReference(string? value, string key)
    {
        if (string.IsNullOrEmpty(value))
            return false;

        return VariablePattern.Matches(value)
            .Any(match =>
                string.Equals(
                    match.Groups[1].Value,
                    key,
                    StringComparison.Ordinal
                )
            );
    }
}
