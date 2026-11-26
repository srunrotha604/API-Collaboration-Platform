using ApiHub.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Moq;
using StackExchange.Redis;

namespace ApiHub.Tests;

public class CustomWebApplicationFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection;

    public CustomWebApplicationFactory()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");

        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Key"]             = new string('a', 64),
                ["Jwt:Issuer"]          = "apihub-api",
                ["Jwt:Audience"]        = "apihub-clients",
                ["Jwt:ExpiryMinutes"]   = "15",
                ["Jwt:RefreshExpiryDays"] = "7",
                // Prevent Pomelo from attempting to auto-detect a live MySQL server
                ["ConnectionStrings:DefaultConnection"] = "DataSource=:memory:",
            });
        });

        builder.ConfigureServices(services =>
        {
            // Replace MySQL DbContext with SQLite in-memory
            services.RemoveAll<AppDbContext>();
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();

            services.AddDbContext<AppDbContext>(options =>
                options.UseSqlite(_connection));

            // Replace Redis with a no-op mock so tests don't need Docker
            services.RemoveAll<IConnectionMultiplexer>();
            var redisMock = new Mock<IConnectionMultiplexer>();
            redisMock.Setup(x => x.IsConnected).Returns(false);
            services.AddSingleton(redisMock.Object);
        });
    }

    protected override IHost CreateHost(IHostBuilder builder)
    {
        var host = base.CreateHost(builder);

        using var scope = host.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.Database.EnsureCreated();

        return host;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
            _connection.Dispose();
    }
}
