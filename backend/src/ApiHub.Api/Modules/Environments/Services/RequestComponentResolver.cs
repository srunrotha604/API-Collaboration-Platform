using System.Text.Json;
using System.Text.Json.Nodes;
using ApiHub.Api.Modules.Environments.Exceptions;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class RequestComponentResolver
{
    public string? ResolveText(
        EnvironmentResolutionContext? context,
        string? value)
    {
        if (value is null)
            return null;

        if (context is null)
        {
            if (value.Contains("{{"))
                throw new ArgumentException(
                    "Environment variables require an active environment.");

            return value;
        }

        return context.ResolveText(value);
    }

    public Dictionary<string, string> ResolveDictionary(
        EnvironmentResolutionContext? context,
        Dictionary<string, string> values)
    {
        return values.ToDictionary(
            x => x.Key,
            x => ResolveText(context, x.Value)!,
            StringComparer.OrdinalIgnoreCase);
    }

    public string ResolveJson(
        EnvironmentResolutionContext? context,
        string json)
    {
        try
        {
            var node = JsonNode.Parse(json);

            ResolveJsonNode(context, node);

            return node?.ToJsonString() ?? "null";
        }
        catch (JsonException)
        {
            throw new EnvironmentResolutionException(
                "INVALID_REQUEST_JSON",
                "The request contains invalid JSON.");
        }
    }

    private void ResolveJsonNode(
        EnvironmentResolutionContext? context,
        JsonNode? node)
    {
        if (node is JsonObject jsonObject)
        {
            foreach (var property in jsonObject.ToList())
            {
                ResolveJsonNode(context, property.Value);
            }

            return;
        }

        if (node is JsonArray jsonArray)
        {
            foreach (var item in jsonArray)
            {
                ResolveJsonNode(context, item);
            }

            return;
        }

        if (node is JsonValue jsonValue &&
            jsonValue.TryGetValue<string>(out var text))
        {
            var resolved = ResolveText(context, text);

            jsonValue.ReplaceWith(JsonValue.Create(resolved));
        }
    }
}
