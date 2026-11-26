using ApiHub.Api.Modules.Identity.Models;
using Microsoft.AspNetCore.Identity;

namespace ApiHub.Api.Modules.Identity.Endpoints;

public static class IdentityEndpoints
{
    public static IEndpointRouteBuilder MapIdentityEndpoints(
        this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapPost("/auth/register", async (
            RegisterRequest request,
            UserManager<ApplicationUser> userManager) =>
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

            return Results.Json(
                new RegisterResponse(user.Id, user.Email!, user.DisplayName, user.CreatedAt),
                statusCode: StatusCodes.Status201Created);
        })
        .WithName("RegisterUser")
        .WithSummary("Register a new APIHub account")
        .WithDescription("Creates a new user account. Password must be 8+ chars with upper, lower, digit, and special character.")
        .WithTags("Auth")
        .Produces<RegisterResponse>(StatusCodes.Status201Created)
        .ProducesValidationProblem()
        .Produces(StatusCodes.Status400BadRequest);

        return endpoints;
    }
}
