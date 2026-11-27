using ApiHub.Api.Data;
using ApiHub.Api.Modules.Environments.Models;

namespace ApiHub.Api.Modules.Environments.Services;

public sealed class EnvironmentChangeLogService(AppDbContext dbContext)
{
    // Adds a log entry to the DbContext without saving.
    // The caller is responsible for calling SaveChangesAsync so that
    // the operation and its audit record commit in the same transaction.
    public void Queue(
        Guid environmentId,
        string userId,
        string action,
        string? variableKey = null)
    {
        dbContext.EnvironmentChangeLogs.Add(new EnvironmentChangeLog
        {
            EnvironmentId = environmentId,
            UserId = userId,
            Action = action,
            VariableKey = variableKey
        });
    }
}
