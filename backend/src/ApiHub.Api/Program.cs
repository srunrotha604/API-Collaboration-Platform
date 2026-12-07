using Asp.Versioning;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Serilog;
using Serilog.Events;
using StackExchange.Redis;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
using ApiHub.Api.Configuration;
using ApiHub.Api.Data;
using ApiHub.Api.HealthChecks;
using ApiHub.Api.Infrastructure;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Identity.Endpoints;
using ApiHub.Api.Modules.Identity.Models;
using ApiHub.Api.Modules.Identity.Services;
using ApiHub.Api.Modules.Collections.Endpoints;
using ApiHub.Api.Modules.Collections.Services;
using ApiHub.Api.Modules.Workspaces.Endpoints;
using ApiHub.Api.Modules.Workspaces.Models;
using ApiHub.Api.Modules.Environments.Endpoints;
using ApiHub.Api.Modules.Environments.Services;
using ApiHub.Api.Modules.Workspaces.Services;
using ApiHub.Api.Modules.Realtime.Hubs;
using ApiHub.Api.Modules.Realtime.Services;

// Bootstrap logger — catches startup errors before full Serilog config loads
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    var builder = WebApplication.CreateBuilder(args);

    // Load local overrides (gitignored — safe for credentials in dev)
    builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: false);

    // ── Serilog ──────────────────────────────────────────────────────────────
    builder.Host.UseSerilog((ctx, services, cfg) =>
        cfg.ReadFrom.Configuration(ctx.Configuration)
           .ReadFrom.Services(services)
           .Enrich.FromLogContext());

    // ── Startup configuration guard ──────────────────────────────────────────
    // Fail fast when required configuration is missing or placeholder. This
    // prevents the API from starting in a misconfigured, insecure state.
    var jwtSection = builder.Configuration.GetSection(JwtSettings.Section).Get<JwtSettings>();
    if (string.IsNullOrWhiteSpace(jwtSection?.Key) ||
        jwtSection.Key.StartsWith("CHANGE_THIS", StringComparison.OrdinalIgnoreCase))
    {
        throw new InvalidOperationException(
            "Jwt:Key is not configured. Set a secure random key (≥32 chars) via " +
            "the Jwt__Key environment variable or appsettings.Local.json. " +
            "Never use the placeholder value in production.");
    }
    if (System.Text.Encoding.UTF8.GetByteCount(jwtSection.Key) < 32)
    {
        throw new InvalidOperationException(
            "Jwt:Key must be at least 32 bytes (256 bits) for HMAC-SHA256. " +
            "Use a randomly generated key of 32 or more characters.");
    }
    if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("DefaultConnection")))
    {
        throw new InvalidOperationException(
            "ConnectionStrings:DefaultConnection is required.");
    }
    if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("Redis")))
    {
        throw new InvalidOperationException(
            "ConnectionStrings:Redis is required.");
    }

    // ── Typed configuration ──────────────────────────────────────────────────
    builder.Services.Configure<JwtSettings>(
        builder.Configuration.GetSection(JwtSettings.Section));
    builder.Services.Configure<EmailSettings>(
        builder.Configuration.GetSection(EmailSettings.Section));

    // ── Host configuration ───────────────────────────────────────────────────
    builder.Services.Configure<HostOptions>(options =>
    {
        // Allow 30 s for in-flight requests to complete before the process exits.
        options.ShutdownTimeout = TimeSpan.FromSeconds(30);
    });

    // ── Database ─────────────────────────────────────────────────────────────
    var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")!;
    builder.Services.AddDbContext<AppDbContext>(options =>
        options.UseMySql(connectionString, new MySqlServerVersion(new Version(8, 4, 0)),
            mySqlOptions =>
            {
                // Retry up to 3 times on transient failures (network blips, connection pool exhaustion).
                mySqlOptions.EnableRetryOnFailure(
                    maxRetryCount: 3,
                    maxRetryDelay: TimeSpan.FromSeconds(5),
                    errorNumbersToAdd: null);
                // Explicit 30-second command timeout; matches EF Core default but documents intent.
                mySqlOptions.CommandTimeout(30);
            }));

    // ── Identity ─────────────────────────────────────────────────────────────
    builder.Services
        .AddIdentityCore<ApplicationUser>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.SignIn.RequireConfirmedEmail = true;
            options.Password.RequiredLength = 8;
            options.Password.RequireDigit = true;
            options.Password.RequireUppercase = true;
            options.Password.RequireLowercase = true;
            options.Password.RequireNonAlphanumeric = true;
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        })
        .AddRoles<IdentityRole>()
        .AddEntityFrameworkStores<AppDbContext>()
        .AddSignInManager()
        .AddDefaultTokenProviders();

    // ── JWT ───────────────────────────────────────────────────────────────────
    builder.Services.AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        var jwt = builder.Configuration.GetSection(JwtSettings.Section).Get<JwtSettings>()!;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwt.Issuer,
            ValidAudience = jwt.Audience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            // Tight clock skew: tokens expire close to their stated time.
            // 30 seconds allows for minor NTP drift without materially extending lifetime.
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        // Allow JWT from SignalR query string
        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                var accessToken = ctx.Request.Query["access_token"];
                var path = ctx.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                    ctx.Token = accessToken;
                return Task.CompletedTask;
            }
        };
    });

    // ── Redis ─────────────────────────────────────────────────────────────────
    // Redis is infrastructure-ready but unused at the application level today.
    // AbortOnConnectFail=false: the API starts even if Redis is unreachable at
    // boot — StackExchange.Redis reconnects in the background. Without this,
    // a Redis outage would prevent the API from starting entirely.
    var redisConnectionString = builder.Configuration.GetConnectionString("Redis")!;
    builder.Services.AddSingleton<IConnectionMultiplexer>(sp =>
    {
        var redisLogger = sp.GetRequiredService<ILogger<IConnectionMultiplexer>>();

        var opts = ConfigurationOptions.Parse(redisConnectionString);
        opts.AbortOnConnectFail = false;
        opts.ConnectTimeout = 5_000;
        opts.SyncTimeout = 5_000;
        opts.ReconnectRetryPolicy = new ExponentialRetry(1_000);

        var mux = ConnectionMultiplexer.Connect(opts);

        mux.ConnectionFailed += (_, e) =>
            redisLogger.LogWarning(
                "Redis connection failed — endpoint: {EndPoint}, failure: {FailureType}",
                e.EndPoint, e.FailureType);

        mux.ConnectionRestored += (_, e) =>
            redisLogger.LogInformation(
                "Redis connection restored — endpoint: {EndPoint}", e.EndPoint);

        mux.ErrorMessage += (_, e) =>
            redisLogger.LogError(
                "Redis server error — endpoint: {EndPoint}, message: {Message}",
                e.EndPoint, e.Message);

        return mux;
    });

    // ── SignalR ───────────────────────────────────────────────────────────────
    builder.Services.AddSignalR();

    // ── Request body size limits ──────────────────────────────────────────────
    // 25 MiB covers file upload endpoints; smaller JSON requests are validated at
    // the application layer (DTO fields, execution-service body-size checks).
    builder.WebHost.ConfigureKestrel(opts =>
        opts.Limits.MaxRequestBodySize = 25 * 1024 * 1024);

    // ── Rate limiting ─────────────────────────────────────────────────────────
    builder.Services.AddRateLimiter(opts =>
    {
        opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

        static string GetClientIp(HttpContext ctx) =>
            ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        static string GetUserId(HttpContext ctx) =>
            ctx.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? ctx.Connection.RemoteIpAddress?.ToString()
            ?? "unknown";

        // Auth endpoints — keyed by IP (unauthenticated callers)
        opts.AddPolicy("auth-login", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 10,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        opts.AddPolicy("auth-register", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(5),
                    PermitLimit = 5,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        opts.AddPolicy("auth-forgot-password", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(15),
                    PermitLimit = 3,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        opts.AddPolicy("auth-reset-password", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(5),
                    PermitLimit = 5,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        // Refresh tokens are called on page load and silently — allow more per IP.
        opts.AddPolicy("auth-refresh", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 30,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        opts.AddPolicy("auth-confirm-email", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromHours(1),
                    PermitLimit = 10,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        // Request execution — keyed by user ID (resource-intensive outbound HTTP)
        opts.AddPolicy("execute-request", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                $"exec:{GetUserId(ctx)}",
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 30,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        // File uploads — keyed by user ID
        opts.AddPolicy("file-upload", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                $"upload:{GetUserId(ctx)}",
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 20,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        // Invitation creation — strict; prevents invitation spam
        opts.AddPolicy("invitation-create", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                $"invite:{GetUserId(ctx)}",
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromHours(1),
                    PermitLimit = 10,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));

        // General API — broad per-user limit covering CRUD, search, analytics, etc.
        opts.AddPolicy("api-default", ctx =>
            RateLimitPartition.GetFixedWindowLimiter(
                $"api:{GetUserId(ctx)}",
                _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 300,
                    QueueProcessingOrder = QueueProcessingOrder.OldestFirst,
                    QueueLimit = 0
                }));
    });

    // ── CORS ──────────────────────────────────────────────────────────────────
    builder.Services.AddCors(options =>
    {
        options.AddPolicy("WebClient", policy =>
            policy.WithOrigins(builder.Configuration.GetSection("AllowedOrigins").Get<string[]>() ?? ["http://localhost:3000", "http://localhost:1420"])
                  .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS")
                  .WithHeaders(
                      "Content-Type",
                      "Authorization",
                      "Accept",
                      "X-Correlation-ID",
                      "X-Requested-With")
                  .WithExposedHeaders("X-Correlation-ID")
                  .AllowCredentials());
    });

    // ── Application services ──────────────────────────────────────────────────
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddScoped<ICurrentUserService, CurrentUserService>();
    builder.Services.AddScoped<TokenService>();
    builder.Services.AddScoped<RefreshTokenService>();
    builder.Services.AddScoped<WorkspaceService>();
    builder.Services.AddScoped<WorkspaceInvitationTokenService>();
    builder.Services.AddScoped<WorkspaceAuthorizationService>();
    builder.Services.AddScoped<WorkspaceInvitationService>();
    builder.Services.AddScoped<IEmailService, SmtpEmailService>();
    builder.Services.AddScoped<CollectionService>();
    builder.Services.AddScoped<CollectionFolderService>();
    builder.Services.AddScoped<ApiRequestService>();
    builder.Services.AddScoped<ApiRequestTagService>();
    builder.Services.AddScoped<ApiRequestTagAssignmentService>();
    builder.Services.AddScoped<ApiRequestExampleService>();
    builder.Services.AddScoped<RequestHistoryService>();
    builder.Services.AddScoped<IOutboundRequestPolicy, PublicOutboundRequestPolicy>();
    builder.Services.AddScoped<HttpRequestExecutionService>();
    builder.Services.AddScoped<ApiRequestFileStorageService>();
    builder.Services.AddScoped<ApiRequestFileReader>();
    builder.Services.AddScoped<ApiRequestBinaryFileService>();
    builder.Services.AddScoped<CollectionExecutionAnalyticsService>();
    builder.Services.AddScoped<WorkspaceExecutionAnalyticsService>();
    builder.Services.AddSingleton<WorkspaceConnectionTracker>();
    builder.Services.AddSingleton<WorkspacePresenceService>();
    builder.Services.AddSingleton<WorkspaceActivityService>();
    builder.Services.AddScoped<WorkspaceEventPublisher>();
    builder.Services.AddScoped<WorkspaceNotificationService>();
    builder.Services.AddScoped<EnvironmentService>();
    builder.Services.AddScoped<EnvironmentVariableService>();
    builder.Services.AddScoped<EnvironmentChangeLogService>();
    builder.Services.Configure<EnvironmentHistoryOptions>(
        builder.Configuration.GetSection("EnvironmentHistory"));
    builder.Services.AddScoped<EnvironmentChangeHistoryCleanupService>();
    builder.Services.AddScoped<EnvironmentSecretService>();
    builder.Services.AddScoped<ActiveEnvironmentService>();
    builder.Services.AddScoped<VariableResolutionService>();
    builder.Services.AddScoped<RequestComponentResolver>();
    builder.Services.AddScoped<EnvironmentResolutionContextFactory>();
    builder.Services.AddSingleton<EnvironmentVariableExtractor>();
    builder.Services.AddSingleton<EnvironmentVariableReferenceScanner>();
    builder.Services.AddScoped<EnvironmentDiagnosticsService>();
    builder.Services.AddScoped<EnvironmentImportExportService>();
    builder.Services.AddScoped<EnvironmentVariableUsageService>();
    builder.Services.AddScoped<UnresolvedVariableService>();
    builder.Services.AddScoped<EnvironmentDependencyService>();
    builder.Services.AddScoped<EnvironmentDependencyValidator>();
    builder.Services.AddScoped<EnvironmentDependencyScanner>();
    builder.Services.AddScoped<EnvironmentResolutionPreviewService>();
    builder.Services.AddScoped<EnvironmentExecutionValidationService>();
    builder.Services.AddHostedService<RequestHistoryCleanupService>();
    builder.Services.AddHostedService<EnvironmentChangeHistoryBackgroundService>();
    builder.Services.AddHostedService<RefreshTokenCleanupService>();

    builder.Services.AddOpenApi();
    builder.Services.AddProblemDetails();

    // ── API versioning ────────────────────────────────────────────────────────
    builder.Services
        .AddApiVersioning(options =>
        {
            options.DefaultApiVersion = new ApiVersion(1, 0);
            options.AssumeDefaultVersionWhenUnspecified = true;
            options.ReportApiVersions = true;
            options.ApiVersionReader = new UrlSegmentApiVersionReader();
        })
        .AddApiExplorer(options =>
        {
            options.GroupNameFormat = "'v'VVV";
            options.SubstituteApiVersionInUrl = true;
        });

    // ── Health checks ─────────────────────────────────────────────────────────
    builder.Services.AddHealthChecks()
        .AddCheck<LivenessHealthCheck>("api", tags: ["live"])
        .AddCheck<DatabaseHealthCheck>("mysql", tags: ["ready"])
        .AddCheck<RedisHealthCheck>("redis", tags: ["ready"]);

    var keysPath = builder.Configuration["DataProtection:KeysPath"]
        ?? Path.Combine(builder.Environment.ContentRootPath, ".keys");

    Directory.CreateDirectory(keysPath);

    builder.Services
        .AddDataProtection()
        .SetApplicationName("ApiHub")
        .PersistKeysToFileSystem(new DirectoryInfo(keysPath));

    var app = builder.Build();

    // ── Middleware pipeline ───────────────────────────────────────────────────

    // Trust X-Forwarded-For / X-Forwarded-Proto from reverse proxies on
    // RFC 1918 private networks (all Docker bridge / overlay ranges).
    // This must run before UseHttpsRedirection so the scheme is correct.
    var forwardedOptions = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
    };
    forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("10.0.0.0/8"));
    forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("172.16.0.0/12"));
    forwardedOptions.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("192.168.0.0/16"));
    app.UseForwardedHeaders(forwardedOptions);

    app.UseExceptionHandler();                      // global error → ProblemDetails
    app.UseMiddleware<CorrelationIdMiddleware>();    // attach/generate X-Correlation-ID
    app.UseSerilogRequestLogging(opts =>            // log every HTTP request
    {
        opts.MessageTemplate = "HTTP {RequestMethod} {RequestPath} → {StatusCode} ({Elapsed:0.0}ms) [{CorrelationId}]";
        // Suppress health-check traffic from Info logs to avoid log noise.
        opts.GetLevel = (ctx, _, _) =>
            ctx.Request.Path.StartsWithSegments("/health")
                ? LogEventLevel.Debug
                : LogEventLevel.Information;
    });

    if (app.Environment.IsDevelopment())
    {
        app.MapOpenApi();
    }

    app.UseHttpsRedirection();
    app.UseCors("WebClient");
    app.UseAuthentication();
    app.UseAuthorization();
    // Rate limiter runs after auth so user-keyed policies have access to claims.
    app.UseRateLimiter();

    // ── Versioned minimal API group ───────────────────────────────────────────
    var versionSet = app.NewApiVersionSet()
        .HasApiVersion(new ApiVersion(1, 0))
        .ReportApiVersions()
        .Build();

    var api = app
        .MapGroup("/api/v{version:apiVersion}")
        .WithApiVersionSet(versionSet)
        .RequireRateLimiting("api-default");

    api.MapIdentityEndpoints();

    api.MapGroup("/workspaces")
        .MapWorkspaceEndpoints();

    api.MapGroup("/workspaces/{workspaceId:guid}/collections")
        .MapCollectionEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}")
        .MapWorkspaceExecutionAnalyticsEndpoints()
        .RequireAuthorization();

    api.MapGroup(
            "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}")
        .MapCollectionExecutionAnalyticsEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/folders")
        .MapCollectionFolderEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests")
        .MapApiRequestEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/tags")
        .MapApiRequestTagEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests")
        .MapApiRequestTagAssignmentEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests/{requestId:guid}/examples")
        .MapApiRequestExampleEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests/{requestId:guid}/history")
        .MapRequestHistoryEndpoints()
        .RequireAuthorization();

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests/{requestId:guid}")
        .MapExecuteApiRequestEndpoints()
        .RequireAuthorization()
        .RequireRateLimiting("execute-request");

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests")
        .MapApiRequestFileEndpoints()
        .RequireAuthorization()
        .RequireRateLimiting("file-upload");

    api.MapGroup(
        "/workspaces/{workspaceId:guid}/collections/{collectionId:guid}/requests")
        .MapApiRequestBinaryFileEndpoints()
        .RequireAuthorization()
        .RequireRateLimiting("file-upload");

    api.MapGroup("/workspaces/{workspaceId:guid}/notifications")
        .MapWorkspaceNotificationEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}/environments")
        .MapEnvironmentEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}/environments")
        .MapEnvironmentChangeHistoryEndpoints();

    api.MapGroup(
            "/workspaces/{workspaceId:guid}/environments/{environmentId:guid}/variables")
        .MapEnvironmentVariableEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}/active-environment")
        .MapActiveEnvironmentEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}/environments/diagnostics")
        .MapEnvironmentDiagnosticsEndpoints()
        .RequireAuthorization();

    api.MapGroup("/workspaces/{workspaceId:guid}/environments")
        .MapEnvironmentImportExportEndpoints()
        .RequireAuthorization();

    api.MapEnvironmentVariableUsageEndpoints();
    api.MapUnresolvedVariableEndpoints();
    api.MapEnvironmentDependencyEndpoints();
    api.MapEnvironmentResolutionPreviewEndpoints();

    api.MapPost("/workspace-invitations/accept", async (
        AcceptWorkspaceInvitationRequest request,
        ICurrentUserService currentUser,
        WorkspaceInvitationService invitationService
    ) =>
    {
        if (string.IsNullOrWhiteSpace(currentUser.UserId))
            return Results.Unauthorized();

        try
        {
            var workspaceId = await invitationService.AcceptInvitationAsync(
                request.Token,
                currentUser.UserId
            );

            return Results.Ok(new
            {
                message = "Invitation accepted successfully.",
                workspaceId
            });
        }
        catch (KeyNotFoundException)
        {
            return Results.NotFound(new { message = "Invitation not found." });
        }
        catch (UnauthorizedAccessException)
        {
            return Results.Forbid();
        }
        catch (InvalidOperationException ex)
        {
            return Results.Conflict(new { message = ex.Message });
        }
    })
    .RequireAuthorization();

    api.MapGet("/info", () => Results.Ok(new
    {
        name = "APIHub API",
        version = "1.0",
        status = "Running"
    }))
    .MapToApiVersion(1, 0)
    .WithName("GetApiInfo")
    .WithSummary("Get API information")
    .WithDescription("Returns basic information about the running API version.")
    .WithTags("Info");

    // /health/live  — is the process up? (used by Docker/K8s restart policy)
    app.MapHub<WorkspaceHub>("/hubs/workspaces");

    app.MapHealthChecks("/health/live", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("live"),
        ResponseWriter = WriteHealthResponse
    })
    .WithName("LivenessCheck")
    .WithSummary("Liveness probe")
    .WithDescription("Confirms the API process is running. Used by Docker and reverse proxies to decide whether to restart the container.")
    .WithTags("Health");

    // /health/ready — can the app serve traffic? (DB + Redis reachable)
    app.MapHealthChecks("/health/ready", new HealthCheckOptions
    {
        Predicate = check => check.Tags.Contains("ready"),
        ResponseWriter = WriteHealthResponse
    })
    .WithName("ReadinessCheck")
    .WithSummary("Readiness probe")
    .WithDescription("Checks MySQL and Redis connectivity. Returns 200 when the API is ready to serve traffic.")
    .WithTags("Health");

    // Apply any pending EF Core migrations before accepting traffic.
    // Skipped in Development so integration tests (SQLite in-memory) are unaffected.
    if (app.Environment.IsProduction())
    {
        await using var scope = app.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(() => db.Database.MigrateAsync());
    }

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "Application failed to start.");
}
finally
{
    Log.CloseAndFlush();
}

static async Task WriteHealthResponse(HttpContext ctx, HealthReport report)
{
    ctx.Response.ContentType = "application/json";
    var result = JsonSerializer.Serialize(new
    {
        status = report.Status.ToString(),
        checks = report.Entries.Select(e => new
        {
            name = e.Key,
            status = e.Value.Status.ToString(),
            message = e.Value.Description ?? e.Value.Exception?.Message
        }),
        duration = report.TotalDuration.TotalMilliseconds
    });
    await ctx.Response.WriteAsync(result);
}

// Exposes Program to WebApplicationFactory<Program> in integration tests
public partial class Program { }
