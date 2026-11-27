using System.Text.RegularExpressions;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentVariableExtractor
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled);

    public IReadOnlyList<string> Extract(params string?[] values)
    {
        return values
            .Where(value => !string.IsNullOrEmpty(value))
            .SelectMany(value =>
                VariablePattern.Matches(value!)
                    .Select(match => match.Groups[1].Value))
            .Distinct(StringComparer.Ordinal)
            .ToList();
    }
}
