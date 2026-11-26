using ApiHub.Api.Infrastructure;
using Microsoft.AspNetCore.Http;

namespace ApiHub.Tests.Unit.Infrastructure;

public class CorrelationIdMiddlewareTests
{
    [Fact]
    public async Task InvokeAsync_UsesProvidedCorrelationId()
    {
        // Arrange
        var context = new DefaultHttpContext();
        var expectedId = "test-apihub-123";
        context.Request.Headers["X-Correlation-ID"] = expectedId;

        var middleware = new CorrelationIdMiddleware(_ => Task.CompletedTask);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        Assert.Equal(expectedId, context.Response.Headers["X-Correlation-ID"].ToString());
        Assert.Equal(expectedId, context.TraceIdentifier);
    }

    [Fact]
    public async Task InvokeAsync_GeneratesIdWhenMissing()
    {
        // Arrange
        var context = new DefaultHttpContext();
        var middleware = new CorrelationIdMiddleware(_ => Task.CompletedTask);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        var correlationId = context.Response.Headers["X-Correlation-ID"].ToString();
        Assert.False(string.IsNullOrWhiteSpace(correlationId));
        Assert.Equal(correlationId, context.TraceIdentifier);
        Assert.True(Guid.TryParse(correlationId, out _));
    }

    [Fact]
    public async Task InvokeAsync_RejectsOversizedId_AndGeneratesNew()
    {
        // Arrange
        var context = new DefaultHttpContext();
        context.Request.Headers["X-Correlation-ID"] = new string('x', 129); // over 128 chars
        var middleware = new CorrelationIdMiddleware(_ => Task.CompletedTask);

        // Act
        await middleware.InvokeAsync(context);

        // Assert
        var correlationId = context.Response.Headers["X-Correlation-ID"].ToString();
        Assert.True(Guid.TryParse(correlationId, out _)); // replaced with a fresh GUID
    }
}
