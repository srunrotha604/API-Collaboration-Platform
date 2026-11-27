namespace ApiHub.Api.Modules.Environments.Constants;

public static class EnvironmentChangeActions
{
    // Environment
    public const string EnvironmentCreated = "EnvironmentCreated";
    public const string EnvironmentUpdated = "EnvironmentUpdated";
    public const string EnvironmentDeleted = "EnvironmentDeleted";
    public const string EnvironmentDuplicated = "EnvironmentDuplicated";

    // Variables
    public const string VariableCreated = "VariableCreated";
    public const string VariableUpdated = "VariableUpdated";
    public const string VariableDeleted = "VariableDeleted";
    public const string VariableRenamed = "VariableRenamed";

    // Bulk operations
    public const string VariablesBulkUpdated = "VariablesBulkUpdated";
    public const string VariablesBulkDeleted = "VariablesBulkDeleted";

    public static IReadOnlyCollection<string> All { get; } =
    [
        EnvironmentCreated,
        EnvironmentUpdated,
        EnvironmentDeleted,
        EnvironmentDuplicated,
        VariableCreated,
        VariableUpdated,
        VariableDeleted,
        VariableRenamed,
        VariablesBulkUpdated,
        VariablesBulkDeleted,
    ];
}
