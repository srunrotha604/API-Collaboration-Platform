using System.Net;
using System.Net.Http.Json;

namespace ApiHub.Tests.Identity;

[Collection("Integration")]
public class RegistrationTests(CustomWebApplicationFactory factory)
{
    [Fact]
    public async Task Register_WithValidData_ReturnsCreated()
    {
        // Arrange
        var client = factory.CreateClient();
        var request = new
        {
            email       = "integration@example.com",
            password    = "Password123!",
            displayName = "Integration User"
        };

        // Act
        var response = await client.PostAsJsonAsync("/api/v1/auth/register", request);

        // Assert
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }
}
