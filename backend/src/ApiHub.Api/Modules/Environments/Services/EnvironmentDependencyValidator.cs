using System.Text.RegularExpressions;
using ApiHub.Api.Modules.Environments.Models;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentDependencyValidator
{
    private static readonly Regex VariablePattern = new(
        @"\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}",
        RegexOptions.Compiled
    );

    // Used by CreateAsync / UpdateAsync: merges the proposed single change into
    // the existing set, then checks the whole environment for cycles.
    // Secret variable values are stored encrypted at rest and contribute no edges
    // to the graph (encrypted blobs never contain {{key}} patterns) — this is an
    // acceptable limitation documented in Step 149.
    public void Validate(
        IEnumerable<EnvironmentVariable> existingVariables,
        string key,
        string value,
        Guid? excludedVariableId = null)
    {
        var values = existingVariables
            .Where(x => x.Id != excludedVariableId && !x.IsSecret)
            .ToDictionary(x => x.Key, x => x.Value, StringComparer.Ordinal);

        values[key] = value;

        DetectCycles(values);
    }

    // Used by BulkUpdateAsync: applies all proposed changes over the existing
    // non-secret values and validates the full resulting environment at once.
    public void ValidateBulk(
        IEnumerable<EnvironmentVariable> existingVariables,
        IReadOnlyDictionary<string, string> proposedValues)
    {
        var values = existingVariables
            .Where(x => !x.IsSecret)
            .ToDictionary(x => x.Key, x => x.Value, StringComparer.Ordinal);

        foreach (var (k, v) in proposedValues)
            values[k] = v;

        DetectCycles(values);
    }

    private static void DetectCycles(Dictionary<string, string> values)
    {
        var graph = values.ToDictionary(
            x => x.Key,
            x => VariablePattern.Matches(x.Value)
                .Select(m => m.Groups[1].Value)
                .Where(values.ContainsKey)
                .ToHashSet(StringComparer.Ordinal),
            StringComparer.Ordinal
        );

        var visited = new HashSet<string>(StringComparer.Ordinal);
        var active = new HashSet<string>(StringComparer.Ordinal);

        bool HasCycle(string current)
        {
            if (active.Contains(current))
                return true;

            if (!visited.Add(current))
                return false;

            active.Add(current);

            foreach (var dep in graph[current])
            {
                if (HasCycle(dep))
                    return true;
            }

            active.Remove(current);
            return false;
        }

        foreach (var key in graph.Keys)
        {
            if (HasCycle(key))
                throw new InvalidOperationException(
                    "Circular environment variable dependencies are not allowed.");
        }
    }
}
