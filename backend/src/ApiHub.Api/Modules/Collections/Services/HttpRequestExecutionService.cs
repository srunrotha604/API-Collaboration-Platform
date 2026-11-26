using System.Diagnostics;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class HttpRequestExecutionService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService,
    IOutboundRequestPolicy outboundRequestPolicy)
{
    private const int MaxResponseBodyBytes = 5 * 1024 * 1024;
    private const int MaxRequestBodyBytes = 5 * 1024 * 1024;
    private const int ResponseReadBufferSize = 81920;

    private static readonly HashSet<string> AllowedMethods =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "HEAD",
            "OPTIONS"
        };

    private static readonly HashSet<string> RestrictedHeaders =
        new(StringComparer.OrdinalIgnoreCase)
        {
            "Host",
            "Content-Length",
            "Connection",
            "Transfer-Encoding",
            "Proxy-Authorization",
            "Proxy-Connection"
        };

    public async Task<RequestExecutionResult> ExecuteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        CancellationToken cancellationToken = default)
    {
        var canView = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!canView)
            throw new UnauthorizedAccessException();

        var request = await db.ApiRequests
            .FirstOrDefaultAsync(x =>
                x.Id == requestId &&
                x.CollectionId == collectionId &&
                db.Collections.Any(c =>
                    c.Id == collectionId &&
                    c.WorkspaceId == workspaceId),
                cancellationToken);

        if (request is null)
            throw new KeyNotFoundException("API request not found.");

        var method = ValidateRequestMethod(request.Method);

        var uri = ValidateRequestUrl(request.Url);

        uri = BuildRequestUri(uri, request.QueryParamsJson);

        ValidateRequestHeaders(request.HeadersJson);

        List<ApiRequestFormDataItem>? formDataItems = null;

        if (request.BodyType?.Equals(
            "form-data",
            StringComparison.OrdinalIgnoreCase) == true)
        {
            formDataItems =
                JsonSerializer.Deserialize<List<ApiRequestFormDataItem>>(
                    request.FormDataJson)
                ?? new List<ApiRequestFormDataItem>();

            if (formDataItems.Any(x =>
                x.Type.Equals("file", StringComparison.OrdinalIgnoreCase)))
            {
                throw new ArgumentException(
                    "File uploads require the dedicated upload workflow.");
            }
        }

        ValidateRequestBody(
            request.Body,
            request.BodyType,
            method);

        var executionId = Guid.NewGuid();
        var startedAt = DateTime.UtcNow;
        var stopwatch = Stopwatch.StartNew();

        try
        {
            // Never send a request before the destination passes
            // the outbound security policy.
            var validatedDestination =
                await outboundRequestPolicy.ValidateAsync(
                    uri,
                    cancellationToken);

            using var message = new HttpRequestMessage(
                new HttpMethod(method),
                uri)
            {
                Version = HttpVersion.Version11,
                VersionPolicy = HttpVersionPolicy.RequestVersionExact
            };

            message.Content = CreateContent(
                request.Body,
                request.BodyType,
                formDataItems);

            AddRequestHeaders(message, request.HeadersJson);

            var handler = new SocketsHttpHandler
            {
                AllowAutoRedirect = false,
                UseCookies = false,
                UseProxy = false,
                ConnectTimeout = TimeSpan.FromSeconds(10),
                MaxResponseHeadersLength = 64,
                ConnectCallback = (context, token) =>
                    PinnedHttpConnection.ConnectAsync(
                        context,
                        token,
                        validatedDestination)
            };

            using var client = new HttpClient(
                handler,
                disposeHandler: true)
            {
                Timeout = TimeSpan.FromSeconds(30)
            };

            using var response = await client.SendAsync(
                message,
                HttpCompletionOption.ResponseHeadersRead,
                cancellationToken);

            var (responseBody, responseBodyTruncated) =
                await ReadResponseBodyAsync(
                    response.Content,
                    cancellationToken);

            stopwatch.Stop();

            var completedAt = DateTime.UtcNow;

            var headers = response.Headers
                .Concat(response.Content.Headers)
                .GroupBy(x => x.Key, StringComparer.OrdinalIgnoreCase)
                .ToDictionary(
                    x => x.Key,
                    x => x.SelectMany(v => v.Value).ToArray(),
                    StringComparer.OrdinalIgnoreCase);

            var result = new RequestExecutionResult(
                executionId,
                request.Id,
                request.Method,
                uri.ToString(),
                (int)response.StatusCode,
                response.ReasonPhrase,
                headers,
                responseBody,
                response.Content.Headers.ContentType?.ToString(),
                stopwatch.ElapsedMilliseconds,
                response.IsSuccessStatusCode,
                null,
                startedAt,
                completedAt,
                responseBodyTruncated);

            await SaveHistoryAsync(result, userId, cancellationToken);

            return result;
        }
        catch (OperationCanceledException)
            when (!cancellationToken.IsCancellationRequested)
        {
            stopwatch.Stop();

            var result = CreateFailure(
                executionId,
                request,
                startedAt,
                stopwatch.ElapsedMilliseconds,
                "REQUEST_TIMEOUT",
                "The HTTP request timed out.");

            await SaveHistoryAsync(result, userId, CancellationToken.None);

            return result;
        }
        catch (OperationCanceledException)
        {
            stopwatch.Stop();

            var result = CreateFailure(
                executionId,
                request,
                startedAt,
                stopwatch.ElapsedMilliseconds,
                "REQUEST_CANCELLED",
                "The HTTP request was cancelled.");

            await SaveHistoryAsync(result, userId, CancellationToken.None);

            return result;
        }
        catch (OutboundRequestBlockedException ex)
        {
            stopwatch.Stop();

            var result = CreateFailure(
                executionId,
                request,
                startedAt,
                stopwatch.ElapsedMilliseconds,
                "SSRF_BLOCKED",
                ex.Message);

            await SaveHistoryAsync(result, userId, CancellationToken.None);

            return result;
        }
        catch (HttpRequestException)
        {
            stopwatch.Stop();

            var result = CreateFailure(
                executionId,
                request,
                startedAt,
                stopwatch.ElapsedMilliseconds,
                "CONNECTION_FAILED",
                "Unable to connect to the destination server.");

            await SaveHistoryAsync(result, userId, CancellationToken.None);

            return result;
        }
        catch (Exception ex) when (
            ex is not UnauthorizedAccessException &&
            ex is not KeyNotFoundException &&
            ex is not ArgumentException)
        {
            stopwatch.Stop();

            var result = CreateFailure(
                executionId,
                request,
                startedAt,
                stopwatch.ElapsedMilliseconds,
                "EXECUTION_FAILED",
                "An unexpected error occurred while executing the request.");

            await SaveHistoryAsync(result, userId, CancellationToken.None);

            return result;
        }
    }

    private static void ValidateRequestBody(
        string? body,
        string? bodyType,
        string method)
    {
        if (method is "GET" or "HEAD")
        {
            if (!string.IsNullOrEmpty(body))
            {
                throw new ArgumentException(
                    $"{method} requests cannot contain a body.");
            }

            return;
        }

        if (string.IsNullOrEmpty(body) ||
            bodyType is null ||
            bodyType.Equals("none", StringComparison.OrdinalIgnoreCase))
        {
            return;
        }

        var bodyBytes = Encoding.UTF8.GetByteCount(body);

        if (bodyBytes > MaxRequestBodyBytes)
        {
            throw new ArgumentException(
                "Request body cannot exceed 5 MiB.");
        }

        switch (bodyType.ToLowerInvariant())
        {
            case "json":
                try
                {
                    using var document = JsonDocument.Parse(body);
                }
                catch (JsonException)
                {
                    throw new ArgumentException(
                        "Request body contains invalid JSON.");
                }

                break;

            case "raw":
            case "x-www-form-urlencoded":
                break;

            case "form-data":
                break;

            case "binary":
                throw new ArgumentException(
                    $"The '{bodyType}' body type is not supported yet.");

            default:
                throw new ArgumentException(
                    "Unsupported request body type.");
        }
    }

    private static async Task<(string Body, bool Truncated)> ReadResponseBodyAsync(
        HttpContent content,
        CancellationToken cancellationToken)
    {
        await using var stream = await content.ReadAsStreamAsync(
            cancellationToken);

        using var memoryStream = new MemoryStream();

        var buffer = new byte[ResponseReadBufferSize];
        var totalBytes = 0;
        var truncated = false;

        while (true)
        {
            var remaining = MaxResponseBodyBytes + 1 - totalBytes;

            if (remaining <= 0)
            {
                truncated = true;
                break;
            }

            var bytesToRead = Math.Min(buffer.Length, remaining);

            var bytesRead = await stream.ReadAsync(
                buffer.AsMemory(0, bytesToRead),
                cancellationToken);

            if (bytesRead == 0)
                break;

            var bytesToKeep = Math.Min(
                bytesRead,
                MaxResponseBodyBytes - totalBytes);

            if (bytesToKeep > 0)
            {
                await memoryStream.WriteAsync(
                    buffer.AsMemory(0, bytesToKeep),
                    cancellationToken);

                totalBytes += bytesToKeep;
            }

            if (bytesRead > bytesToKeep)
            {
                truncated = true;
                break;
            }
        }

        var body = Encoding.UTF8.GetString(memoryStream.ToArray());

        return (body, truncated);
    }

    private static Uri BuildRequestUri(
        Uri originalUri,
        string queryParamsJson)
    {
        Dictionary<string, string> queryParams;

        try
        {
            queryParams =
                JsonSerializer.Deserialize<Dictionary<string, string>>(
                    queryParamsJson)
                ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            throw new ArgumentException(
                "Saved query parameters contain invalid JSON.");
        }

        if (queryParams.Count == 0)
            return originalUri;

        var builder = new UriBuilder(originalUri);

        var existingQuery = builder.Query.TrimStart('?');

        var newParameters = queryParams.Select(parameter =>
            $"{Uri.EscapeDataString(parameter.Key)}=" +
            $"{Uri.EscapeDataString(parameter.Value)}");

        var combinedQuery = string.Join(
            "&",
            new[] { existingQuery }
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .Concat(newParameters));

        builder.Query = combinedQuery;

        return builder.Uri;
    }

    private async Task SaveHistoryAsync(
        RequestExecutionResult result,
        string userId,
        CancellationToken cancellationToken)
    {
        var history = new RequestHistory
        {
            Id = result.ExecutionId,
            ApiRequestId = result.ApiRequestId,
            UserId = userId,
            Method = result.Method,
            Url = result.Url,
            StatusCode = result.StatusCode,
            DurationMs = result.DurationMs,
            IsSuccessful = result.IsSuccessful,
            ErrorMessage = result.ErrorMessage,
            StartedAt = result.StartedAt,
            CompletedAt = result.CompletedAt
        };

        db.RequestHistories.Add(history);

        await db.SaveChangesAsync(cancellationToken);
    }

    private static void AddRequestHeaders(
        HttpRequestMessage message,
        string headersJson)
    {
        Dictionary<string, string> headers;

        try
        {
            headers =
                JsonSerializer.Deserialize<Dictionary<string, string>>(
                    headersJson)
                ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            throw new ArgumentException(
                "Saved request headers contain invalid JSON.");
        }

        foreach (var header in headers)
        {
            if (string.IsNullOrWhiteSpace(header.Key))
                throw new ArgumentException("Header name cannot be empty.");

            // Content-Length is auto-managed; silently skip user-supplied values.
            if (header.Key.Equals(
                "Content-Length",
                StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            if (RestrictedHeaders.Contains(header.Key))
                throw new ArgumentException(
                    $"The '{header.Key}' header cannot be set manually.");

            if (!message.Headers.TryAddWithoutValidation(
                header.Key,
                header.Value))
            {
                if (message.Content is null ||
                    !message.Content.Headers.TryAddWithoutValidation(
                        header.Key,
                        header.Value))
                {
                    throw new ArgumentException(
                        $"Invalid or unsupported request header: {header.Key}");
                }
            }
        }
    }

    private static HttpContent? CreateContent(
        string? body,
        string? bodyType,
        List<ApiRequestFormDataItem>? formDataItems = null)
    {
        if (bodyType is null ||
            bodyType.Equals("none", StringComparison.OrdinalIgnoreCase))
        {
            return null;
        }

        if (bodyType.Equals("form-data", StringComparison.OrdinalIgnoreCase))
        {
            return CreateMultipartContent(formDataItems ?? new List<ApiRequestFormDataItem>());
        }

        if (string.IsNullOrEmpty(body))
            return null;

        return bodyType.ToLowerInvariant() switch
        {
            "json" => new StringContent(
                body,
                Encoding.UTF8,
                "application/json"),

            "raw" => new StringContent(
                body,
                Encoding.UTF8,
                "text/plain"),

            "x-www-form-urlencoded" => new StringContent(
                body,
                Encoding.UTF8,
                "application/x-www-form-urlencoded"),

            _ => throw new ArgumentException(
                $"Unsupported request body type: {bodyType}")
        };
    }

    private static MultipartFormDataContent CreateMultipartContent(
        List<ApiRequestFormDataItem> items)
    {
        var content = new MultipartFormDataContent();

        foreach (var item in items)
        {
            if (string.IsNullOrWhiteSpace(item.Key))
            {
                content.Dispose();
                throw new ArgumentException(
                    "Form-data field name cannot be empty.");
            }

            if (item.Type.Equals(
                "text",
                StringComparison.OrdinalIgnoreCase))
            {
                content.Add(
                    new StringContent(item.Value ?? string.Empty),
                    item.Key);
            }
            else if (item.Type.Equals(
                "file",
                StringComparison.OrdinalIgnoreCase))
            {
                content.Dispose();

                throw new ArgumentException(
                    "File uploads require the dedicated upload workflow.");
            }
            else
            {
                content.Dispose();

                throw new ArgumentException(
                    $"Unsupported form-data field type: {item.Type}");
            }
        }

        return content;
    }

    private static RequestExecutionResult CreateFailure(
        Guid executionId,
        ApiHub.Api.Models.ApiRequest request,
        DateTime startedAt,
        long durationMs,
        string errorCode,
        string message)
    {
        return new RequestExecutionResult(
            executionId,
            request.Id,
            request.Method,
            request.Url,
            null,
            null,
            new Dictionary<string, string[]>(),
            null,
            null,
            durationMs,
            false,
            $"{errorCode}: {message}",
            startedAt,
            DateTime.UtcNow);
    }

    private static string ValidateRequestMethod(string method)
    {
        if (string.IsNullOrWhiteSpace(method))
            throw new ArgumentException("HTTP method is required.");

        var normalizedMethod = method.Trim().ToUpperInvariant();

        if (!AllowedMethods.Contains(normalizedMethod))
        {
            throw new ArgumentException(
                $"HTTP method '{method}' is not supported.");
        }

        return normalizedMethod;
    }

    private static Uri ValidateRequestUrl(string url)
    {
        if (string.IsNullOrWhiteSpace(url))
            throw new ArgumentException("Request URL is required.");

        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri))
            throw new ArgumentException("Request URL must be an absolute URL.");

        if (uri.Scheme != Uri.UriSchemeHttp &&
            uri.Scheme != Uri.UriSchemeHttps)
        {
            throw new ArgumentException(
                "Only HTTP and HTTPS URLs are supported.");
        }

        if (!string.IsNullOrEmpty(uri.UserInfo))
        {
            throw new ArgumentException(
                "URLs containing embedded credentials are not allowed.");
        }

        if (string.IsNullOrWhiteSpace(uri.Host))
            throw new ArgumentException("Request URL must contain a hostname.");

        return uri;
    }

    private static void ValidateRequestHeaders(string headersJson)
    {
        Dictionary<string, string> headers;

        try
        {
            headers =
                JsonSerializer.Deserialize<Dictionary<string, string>>(
                    headersJson)
                ?? new Dictionary<string, string>();
        }
        catch (JsonException)
        {
            throw new ArgumentException(
                "Saved request headers contain invalid JSON.");
        }

        foreach (var header in headers)
        {
            if (string.IsNullOrWhiteSpace(header.Key))
            {
                throw new ArgumentException(
                    "Header name cannot be empty.");
            }

            if (header.Key.Any(c =>
                !char.IsAsciiLetterOrDigit(c) &&
                "!#$%&'*+-.^_`|~".IndexOf(c) < 0))
            {
                throw new ArgumentException(
                    $"Invalid HTTP header name: {header.Key}");
            }

            if (header.Value is null ||
                header.Value.Contains('\r') ||
                header.Value.Contains('\n'))
            {
                throw new ArgumentException(
                    $"Invalid value for HTTP header: {header.Key}");
            }

            if (RestrictedHeaders.Contains(header.Key))
            {
                throw new ArgumentException(
                    $"The '{header.Key}' header cannot be set manually.");
            }
        }
    }
}
