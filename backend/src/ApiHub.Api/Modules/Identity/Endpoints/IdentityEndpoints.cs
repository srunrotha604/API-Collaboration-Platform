using ApiHub.Api.Configuration;
using ApiHub.Api.Data;
using ApiHub.Api.Infrastructure;
using ApiHub.Api.Modules.Identity.Models;
using ApiHub.Api.Modules.Identity.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace ApiHub.Api.Modules.Identity.Endpoints;

public static class IdentityEndpoints
{
    private const string RefreshTokenCookie = "apihub_rt";
    // Scope the cookie to auth endpoints only — reduces the surface area exposed to the server.
    private const string RefreshTokenCookiePath = "/api/v1/auth";

    private static CookieOptions BuildRefreshCookieOptions(bool isProduction, TimeSpan maxAge) =>
        new CookieOptions
        {
            HttpOnly = true,
            Secure = isProduction,       // HTTPS-only in production; relaxed for HTTP dev
            SameSite = SameSiteMode.Strict, // Prevents CSRF — cookie not sent on cross-site requests
            Path = RefreshTokenCookiePath,
            MaxAge = maxAge
        };

    public static IEndpointRouteBuilder MapIdentityEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/auth/login", async (
            LoginRequest request,
            UserManager<ApplicationUser> userManager,
            SignInManager<ApplicationUser> signInManager,
            TokenService tokenService,
            RefreshTokenService refreshTokenService,
            IOptions<JwtSettings> jwtOptions,
            IWebHostEnvironment env,
            HttpContext httpContext) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email) ||
                string.IsNullOrWhiteSpace(request.Password))
            {
                return Results.BadRequest(new { message = "Email and password are required." });
            }

            var user = await userManager.FindByEmailAsync(request.Email.Trim());
            if (user is null)
                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Invalid credentials.");

            var result = await signInManager.CheckPasswordSignInAsync(user, request.Password, lockoutOnFailure: true);

            if (result.IsLockedOut)
                return Results.Problem(
                    statusCode: StatusCodes.Status429TooManyRequests,
                    title: "Account locked. Try again later.");

            if (!result.Succeeded)
                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Invalid credentials.");

            var jwt = jwtOptions.Value;
            var accessToken = await tokenService.GenerateTokenAsync(user);
            var generatedRefreshToken = await refreshTokenService.CreateAsync(user.Id);

            // Set refresh token as HttpOnly cookie — browser cannot read it via JavaScript.
            httpContext.Response.Cookies.Append(
                RefreshTokenCookie,
                generatedRefreshToken.RawToken,
                BuildRefreshCookieOptions(env.IsProduction(), TimeSpan.FromDays(jwt.RefreshExpiryDays)));

            return Results.Ok(new LoginResponse(
                accessToken,
                generatedRefreshToken.RawToken, // also in body for desktop keychain
                "Bearer",
                jwt.ExpiryMinutes * 60));
        })
        .WithName("LoginUser")
        .WithSummary("Login and obtain access + refresh tokens")
        .WithDescription("Authenticates the user and returns a short-lived access token. The refresh token is set in an HttpOnly cookie (web) and also returned in the response body (desktop).")
        .WithTags("Auth")
        .RequireRateLimiting("auth-login")
        .Produces<LoginResponse>()
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .ProducesProblem(StatusCodes.Status429TooManyRequests)
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/register", async (
            RegisterRequest request,
            UserManager<ApplicationUser> userManager,
            IEmailService emailService,
            IWebHostEnvironment env,
            ILoggerFactory loggerFactory) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email) ||
                string.IsNullOrWhiteSpace(request.Password) ||
                string.IsNullOrWhiteSpace(request.DisplayName))
            {
                return Results.BadRequest(new
                {
                    message = "Email, password and display name are required."
                });
            }

            var email = request.Email.Trim();
            var displayName = request.DisplayName.Trim();

            if (email.Length > 256 || displayName.Length > 100)
            {
                return Results.BadRequest(new
                {
                    message = "Email or display name exceeds the allowed length."
                });
            }

            var user = new ApplicationUser
            {
                UserName = email,
                Email = email,
                DisplayName = displayName
            };

            var result = await userManager.CreateAsync(user, request.Password);

            if (!result.Succeeded)
            {
                var errors = result.Errors
                    .GroupBy(e => e.Code)
                    .ToDictionary(
                        g => g.Key,
                        g => g.Select(e => e.Description).ToArray());

                return Results.ValidationProblem(errors);
            }

            var confirmationToken =
                await userManager.GenerateEmailConfirmationTokenAsync(user);

            // In Development, auto-confirm and return the token so integration tests can call
            // /confirm-email directly without needing a real SMTP server.
            if (env.IsDevelopment())
            {
                await userManager.ConfirmEmailAsync(user, confirmationToken);
                return Results.Created("/api/v1/auth/register", new
                {
                    userId            = user.Id,
                    email             = user.Email,
                    displayName       = user.DisplayName,
                    createdAt         = user.CreatedAt,
                    confirmationToken,
                });
            }

            try
            {
                await emailService.SendEmailConfirmationAsync(
                    user.Email!,
                    user.DisplayName,
                    confirmationToken);
            }
            catch (Exception ex)
            {
                // Log and continue — the account is created; the user can re-request confirmation later
                loggerFactory
                    .CreateLogger("IdentityEndpoints")
                    .LogError(ex,
                        "Failed to send confirmation email to {Email}",
                        user.Email);
            }

            return Results.Created("/api/v1/auth/register", new
            {
                userId      = user.Id,
                email       = user.Email,
                displayName = user.DisplayName,
                createdAt   = user.CreatedAt,
            });
        })
        .WithName("RegisterUser")
        .WithSummary("Register a new APIHub account")
        .WithDescription("Creates a new user account. Password must be 8+ chars with upper, lower, digit, and special character. In Development the response includes a confirmationToken for testing.")
        .WithTags("Auth")
        .RequireRateLimiting("auth-register")
        .Produces(StatusCodes.Status201Created)
        .ProducesValidationProblem()
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/refresh", async (
            RefreshRequest? request,
            AppDbContext db,
            UserManager<ApplicationUser> userManager,
            TokenService tokenService,
            RefreshTokenService refreshTokenService,
            IOptions<JwtSettings> jwtOptions,
            IWebHostEnvironment env,
            HttpContext httpContext) =>
        {
            // Cookie takes precedence (web browser — shared across tabs).
            // Fall back to request body (desktop — token from OS keychain).
            var cookieToken = httpContext.Request.Cookies[RefreshTokenCookie];
            var bodyToken   = request?.RefreshToken;
            var rawToken    = cookieToken ?? bodyToken;

            if (string.IsNullOrWhiteSpace(rawToken))
                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Refresh token is required.");

            var tokenHash = RefreshTokenService.HashToken(rawToken);
            var existing = await db.RefreshTokens
                .FirstOrDefaultAsync(x => x.TokenHash == tokenHash);

            if (existing is null || existing.ExpiresAt < DateTime.UtcNow)
                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Invalid or expired refresh token.");

            if (existing.IsRevoked)
            {
                // Reuse detected — revoke entire family and clear cookie
                await db.RefreshTokens
                    .Where(x => x.FamilyId == existing.FamilyId && x.RevokedAt == null)
                    .ExecuteUpdateAsync(s => s.SetProperty(x => x.RevokedAt, DateTime.UtcNow));

                httpContext.Response.Cookies.Delete(RefreshTokenCookie,
                    new CookieOptions { Path = RefreshTokenCookiePath });

                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "Refresh token reuse detected. All sessions revoked.");
            }

            var user = await userManager.FindByIdAsync(existing.UserId);
            if (user is null)
                return Results.Problem(
                    statusCode: StatusCodes.Status401Unauthorized,
                    title: "User not found.");

            var generated = await refreshTokenService.CreateAsync(user.Id, existing.FamilyId);

            existing.RevokedAt = DateTime.UtcNow;
            existing.ReplacedByTokenId = generated.Entity.Id;
            await db.SaveChangesAsync();

            var jwt = jwtOptions.Value;
            var accessToken = await tokenService.GenerateTokenAsync(user);

            // Rotate cookie with the new refresh token
            httpContext.Response.Cookies.Append(
                RefreshTokenCookie,
                generated.RawToken,
                BuildRefreshCookieOptions(env.IsProduction(), TimeSpan.FromDays(jwt.RefreshExpiryDays)));

            return Results.Ok(new LoginResponse(
                accessToken,
                generated.RawToken,
                "Bearer",
                jwt.ExpiryMinutes * 60));
        })
        .WithName("RefreshToken")
        .WithSummary("Rotate refresh token and issue new access token")
        .WithDescription("Exchanges a valid refresh token (from cookie or body) for a new access token and rotated refresh token. Reused tokens trigger full family revocation.")
        .WithTags("Auth")
        .RequireRateLimiting("auth-refresh")
        .Produces<LoginResponse>()
        .ProducesProblem(StatusCodes.Status401Unauthorized)
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/logout", async (
            RefreshRequest? request,
            AppDbContext db,
            HttpContext httpContext) =>
        {
            // Cookie takes precedence; fall back to body (desktop)
            var cookieToken = httpContext.Request.Cookies[RefreshTokenCookie];
            var bodyToken   = request?.RefreshToken;
            var rawToken    = cookieToken ?? bodyToken;

            // Always clear the cookie on logout regardless of whether the token is valid
            httpContext.Response.Cookies.Delete(RefreshTokenCookie,
                new CookieOptions { Path = RefreshTokenCookiePath });

            if (string.IsNullOrWhiteSpace(rawToken))
                return Results.NoContent();

            var tokenHash = RefreshTokenService.HashToken(rawToken);
            var token = await db.RefreshTokens
                .FirstOrDefaultAsync(x => x.TokenHash == tokenHash);

            if (token is null)
                return Results.NoContent();

            var now = DateTime.UtcNow;

            await db.RefreshTokens
                .Where(x => x.FamilyId == token.FamilyId && x.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.RevokedAt, now));

            return Results.NoContent();
        })
        .WithName("LogoutUser")
        .WithSummary("Revoke the current session's refresh-token family")
        .WithDescription("Revokes all active refresh tokens in the session family. Clears the HttpOnly refresh-token cookie. Does not require a valid access token.")
        .WithTags("Auth")
        .Produces(StatusCodes.Status204NoContent)
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/confirm-email", async (
            ConfirmEmailRequest request,
            UserManager<ApplicationUser> userManager) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email) ||
                string.IsNullOrWhiteSpace(request.Token))
            {
                return Results.BadRequest(new
                {
                    message = "Email and confirmation token are required."
                });
            }

            var user = await userManager.FindByEmailAsync(request.Email);

            if (user is null)
                return Results.BadRequest(new { message = "Invalid confirmation request." });

            if (user.EmailConfirmed)
                return Results.Ok(new { message = "Email is already confirmed." });

            var result = await userManager.ConfirmEmailAsync(user, request.Token);

            if (!result.Succeeded)
                return Results.BadRequest(new { message = "Email confirmation failed." });

            return Results.Ok(new { message = "Email successfully confirmed." });
        })
        .WithName("ConfirmEmail")
        .WithSummary("Confirm email address")
        .WithDescription("Verifies the email confirmation token generated during registration. Must be completed before login is allowed.")
        .WithTags("Auth")
        .RequireRateLimiting("auth-confirm-email")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/forgot-password", async (
            ForgotPasswordRequest request,
            UserManager<ApplicationUser> userManager,
            IEmailService emailService,
            IWebHostEnvironment environment,
            ILoggerFactory loggerFactory) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email))
                return Results.BadRequest(new { message = "Email is required." });

            var user = await userManager.FindByEmailAsync(request.Email);

            // Always return the same public response to prevent
            // revealing whether an email address has an account.
            if (user is null || !user.EmailConfirmed)
                return Results.Ok(new
                {
                    message = "If the account exists, reset instructions will be sent."
                });

            var token = await userManager.GeneratePasswordResetTokenAsync(user);

            if (environment.IsDevelopment())
                return Results.Ok(new
                {
                    message    = "Password reset instructions generated.",
                    resetToken = token
                });

            try
            {
                await emailService.SendPasswordResetAsync(
                    user.Email!,
                    user.DisplayName,
                    token);
            }
            catch (Exception ex)
            {
                loggerFactory
                    .CreateLogger("IdentityEndpoints")
                    .LogError(ex,
                        "Failed to send password reset email to {Email}",
                        user.Email);
            }

            return Results.Ok(new
            {
                message = "If the account exists, reset instructions will be sent."
            });
        })
        .WithName("ForgotPassword")
        .WithSummary("Request a password reset token")
        .WithDescription("Generates a password-reset token. In Development the token is returned directly. In production a reset email will be sent instead.")
        .WithTags("Auth")
        .RequireRateLimiting("auth-forgot-password")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapPost("/auth/reset-password", async (
            ResetPasswordRequest request,
            UserManager<ApplicationUser> userManager,
            AppDbContext db) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email) ||
                string.IsNullOrWhiteSpace(request.Token) ||
                string.IsNullOrWhiteSpace(request.NewPassword))
            {
                return Results.BadRequest(new
                {
                    message = "Email, token and new password are required."
                });
            }

            var user = await userManager.FindByEmailAsync(request.Email);

            if (user is null || !user.EmailConfirmed)
                return Results.BadRequest(new { message = "Password reset failed." });

            var result = await userManager.ResetPasswordAsync(
                user, request.Token, request.NewPassword);

            if (!result.Succeeded)
            {
                return Results.ValidationProblem(
                    result.Errors
                        .GroupBy(x => x.Code)
                        .ToDictionary(
                            x => x.Key,
                            x => x.Select(e => e.Description).ToArray()));
            }

            await db.RefreshTokens
                .Where(x => x.UserId == user.Id && x.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(x => x.RevokedAt, DateTime.UtcNow));

            return Results.Ok(new { message = "Password successfully reset." });
        })
        .WithName("ResetPassword")
        .WithSummary("Reset password using a reset token")
        .WithDescription("Validates the reset token, updates the password, and revokes all active refresh token sessions.")
        .WithTags("Auth")
        .RequireRateLimiting("auth-reset-password")
        .Produces(StatusCodes.Status200OK)
        .ProducesValidationProblem()
        .Produces(StatusCodes.Status400BadRequest);

        endpoints.MapGet("/auth/me", (ICurrentUserService currentUser) =>
        {
            if (!currentUser.IsAuthenticated)
                return Results.Unauthorized();

            return Results.Ok(new
            {
                userId = currentUser.UserId,
                email  = currentUser.Email
            });
        })
        .RequireAuthorization()
        .WithName("GetCurrentUser")
        .WithSummary("Return the authenticated user's identity")
        .WithDescription("Returns the userId and email of the caller, extracted from the JWT. Requires a valid Bearer token.")
        .WithTags("Auth")
        .Produces(StatusCodes.Status200OK)
        .Produces(StatusCodes.Status401Unauthorized);

        return endpoints;
    }
}
