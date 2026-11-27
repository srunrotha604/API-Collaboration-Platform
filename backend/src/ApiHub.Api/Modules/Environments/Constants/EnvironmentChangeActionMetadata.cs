namespace ApiHub.Api.Modules.Environments.Constants;

public sealed record EnvironmentChangeActionMetadata(
    string Action,
    string DisplayName,
    string Category,
    string Description
);

public static class EnvironmentChangeActionMetadataProvider
{
    private static readonly IReadOnlyDictionary<string, EnvironmentChangeActionMetadata> Metadata =
        new Dictionary<string, EnvironmentChangeActionMetadata>
        {
            [EnvironmentChangeActions.EnvironmentCreated] = new(
                EnvironmentChangeActions.EnvironmentCreated,
                "Environment Created",
                "Environment",
                "A new environment was created."),

            [EnvironmentChangeActions.EnvironmentUpdated] = new(
                EnvironmentChangeActions.EnvironmentUpdated,
                "Environment Updated",
                "Environment",
                "Environment details were updated."),

            [EnvironmentChangeActions.EnvironmentDeleted] = new(
                EnvironmentChangeActions.EnvironmentDeleted,
                "Environment Deleted",
                "Environment",
                "An environment was deleted."),

            [EnvironmentChangeActions.EnvironmentDuplicated] = new(
                EnvironmentChangeActions.EnvironmentDuplicated,
                "Environment Duplicated",
                "Environment",
                "An environment was duplicated."),

            [EnvironmentChangeActions.VariableCreated] = new(
                EnvironmentChangeActions.VariableCreated,
                "Variable Created",
                "Variable",
                "A variable was created."),

            [EnvironmentChangeActions.VariableUpdated] = new(
                EnvironmentChangeActions.VariableUpdated,
                "Variable Updated",
                "Variable",
                "A variable was updated."),

            [EnvironmentChangeActions.VariableDeleted] = new(
                EnvironmentChangeActions.VariableDeleted,
                "Variable Deleted",
                "Variable",
                "A variable was deleted."),

            [EnvironmentChangeActions.VariableRenamed] = new(
                EnvironmentChangeActions.VariableRenamed,
                "Variable Renamed",
                "Variable",
                "A variable was renamed."),

            [EnvironmentChangeActions.VariablesBulkUpdated] = new(
                EnvironmentChangeActions.VariablesBulkUpdated,
                "Variables Bulk Updated",
                "Bulk Operation",
                "Multiple variables were updated."),

            [EnvironmentChangeActions.VariablesBulkDeleted] = new(
                EnvironmentChangeActions.VariablesBulkDeleted,
                "Variables Bulk Deleted",
                "Bulk Operation",
                "Multiple variables were deleted."),
        };

    public static EnvironmentChangeActionMetadata? Get(string action) =>
        Metadata.GetValueOrDefault(action);

    public static IReadOnlyCollection<EnvironmentChangeActionMetadata> GetAll() =>
        Metadata.Values.ToArray();
}
