using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using ApiHub.Api.Modules.Identity.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace ApiHub.Tests.Identity;

[Collection("Integration")]
public class LoginTests(CustomWebApplicationFactory factory)
{
    private const string Password = "Password123!";

    private async Task<string> RegisterAndConfirmAsync(HttpClient client, string email)
    {
        var registration = await client.PostAsJsonAsync(
            "/api/v1/auth/register",
            new { email, password = Password, displayName = "Login Test" });

        registration.EnsureSuccessStatusCode();

        var registrationData = await registration.Content
            .ReadFromJsonAsync<JsonElement>();

        var confirmationToken =
            registrationData.GetProperty("confirmationToken").GetString();

        var confirmation = await client.PostAsJsonAsync(
            "/api/v1/auth/confirm-email",
            new { email, token = confirmationToken });

        confirmation.EnsureSuccessStatusCode();

        return email;
    }

    [Fact]
    public async Task Login_WithValidCredentials_ReturnsAccessToken()
    {
        var client = factory.CreateClient();
        var email = "login-valid@example.com";

        await RegisterAndConfirmAsync(client, email);

        var response = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { email, password = Password });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var data = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.False(string.IsNullOrWhiteSpace(
            data.GetProperty("accessToken").GetString()));

        Assert.False(string.IsNullOrWhiteSpace(
            data.GetProperty("refreshToken").GetString()));
    }

    [Fact]
    public async Task Login_WithIncorrectPassword_ReturnsUnauthorized()
    {
        var client = factory.CreateClient();
        var email = "login-wrongpw@example.com";

        await RegisterAndConfirmAsync(client, email);

        var response = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { email, password = "WrongPassword123!" });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Login_WithUnconfirmedEmail_ReturnsUnauthorized()
    {
        // The register endpoint auto-confirms email in Development, so we bypass it
        // and create an unconfirmed user directly via UserManager.
        const string email = "unconfirmed@example.com";
        using var scope = factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var user = new ApplicationUser
        {
            UserName = email,
            Email    = email,
            DisplayName = "Unconfirmed User",
            EmailConfirmed = false,
        };
        await userManager.CreateAsync(user, Password);

        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { email, password = Password });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithoutToken_ReturnsUnauthorized()
    {
        var client = factory.CreateClient();

        var response = await client.GetAsync("/api/v1/auth/me");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Me_WithValidToken_ReturnsUserInformation()
    {
        var client = factory.CreateClient();
        var email = "login-me@example.com";

        await RegisterAndConfirmAsync(client, email);

        var login = await client.PostAsJsonAsync(
            "/api/v1/auth/login",
            new { email, password = Password });

        login.EnsureSuccessStatusCode();

        var data = await login.Content.ReadFromJsonAsync<JsonElement>();
        var accessToken = data.GetProperty("accessToken").GetString();

        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", accessToken);

        var response = await client.GetAsync("/api/v1/auth/me");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }
}
