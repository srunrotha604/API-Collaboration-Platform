using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace ApiHub.Api.Data;

// Used only by EF Core design-time tooling (dotnet ef migrations add / update).
// Set the APIHUB_DESIGN_CONNECTION env var before running migration commands:
//   export APIHUB_DESIGN_CONNECTION="Server=localhost;Port=3306;Database=apihub_design;User=apihub;Password=...;"
public class AppDbContextFactory : IDesignTimeDbContextFactory<AppDbContext>
{
    public AppDbContext CreateDbContext(string[] args)
    {
        var connectionString = Environment.GetEnvironmentVariable("APIHUB_DESIGN_CONNECTION");

        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                "Set the APIHUB_DESIGN_CONNECTION environment variable to a local MySQL connection string " +
                "before running EF Core design-time commands. " +
                "Example: Server=localhost;Port=3306;Database=apihub_design;User=apihub;Password=...;");

        var options = new DbContextOptionsBuilder<AppDbContext>()
            .UseMySql(connectionString, ServerVersion.AutoDetect(connectionString))
            .Options;

        return new AppDbContext(options);
    }
}
