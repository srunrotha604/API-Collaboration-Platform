using System.Text.Json;
using ApiHub.Api.Data;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Workspaces.Services;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Collections.Services;

public sealed class ApiRequestExampleService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
{
    public async Task<ApiRequestExampleResponse> CreateAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId,
        CreateApiRequestExampleRequest request)
    {
        await EnsureCanManageAsync(workspaceId, userId);

        await EnsureRequestExistsAsync(
            workspaceId,
            collectionId,
            requestId);

        Validate(request.Name, request.StatusCode);

        var now = DateTime.UtcNow;

        var example = new ApiRequestExample
        {
            ApiRequestId = requestId,
            Name = request.Name.Trim(),
            StatusCode = request.StatusCode,
            HeadersJson = JsonSerializer.Serialize(
                request.Headers ?? new Dictionary<string, string>()),
            Body = request.Body,
            Description = request.Description?.Trim(),
            CreatedByUserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.ApiRequestExamples.Add(example);
        await db.SaveChangesAsync();

        return MapToResponse(example);
    }

    public async Task<List<ApiRequestExampleResponse>> ListAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        string userId)
    {
        await EnsureCanViewAsync(workspaceId, userId);

        await EnsureRequestExistsAsync(
            workspaceId,
            collectionId,
            requestId);

        var examples = await db.ApiRequestExamples
            .Where(x => x.ApiRequestId == requestId)
            .OrderBy(x => x.Name)
            .ToListAsync();

        return examples.Select(MapToResponse).ToList();
    }

    public async Task<ApiRequestExampleResponse?> UpdateAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        Guid exampleId,
        string userId,
        UpdateApiRequestExampleRequest request)
    {
        await EnsureCanManageAsync(workspaceId, userId);

        var example = await db.ApiRequestExamples
            .FirstOrDefaultAsync(x =>
                x.Id == exampleId &&
                x.ApiRequestId == requestId &&
                db.ApiRequests.Any(r =>
                    r.Id == requestId &&
                    r.CollectionId == collectionId &&
                    db.Collections.Any(c =>
                        c.Id == collectionId &&
                        c.WorkspaceId == workspaceId)));

        if (example is null)
            return null;

        Validate(request.Name, request.StatusCode);

        example.Name = request.Name.Trim();
        example.StatusCode = request.StatusCode;
        example.HeadersJson = JsonSerializer.Serialize(
            request.Headers ?? new Dictionary<string, string>());
        example.Body = request.Body;
        example.Description = request.Description?.Trim();
        example.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return MapToResponse(example);
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId,
        Guid exampleId,
        string userId)
    {
        await EnsureCanManageAsync(workspaceId, userId);

        var example = await db.ApiRequestExamples
            .FirstOrDefaultAsync(x =>
                x.Id == exampleId &&
                x.ApiRequestId == requestId &&
                db.ApiRequests.Any(r =>
                    r.Id == requestId &&
                    r.CollectionId == collectionId &&
                    db.Collections.Any(c =>
                        c.Id == collectionId &&
                        c.WorkspaceId == workspaceId)));

        if (example is null)
            return false;

        db.ApiRequestExamples.Remove(example);
        await db.SaveChangesAsync();

        return true;
    }

    private async Task EnsureCanViewAsync(
        Guid workspaceId,
        string userId)
    {
        var isMember = await authorizationService.CanViewAsync(
            workspaceId,
            userId);

        if (!isMember)
            throw new UnauthorizedAccessException();
    }

    private async Task EnsureCanManageAsync(
        Guid workspaceId,
        string userId)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            userId);

        if (!canManage)
            throw new UnauthorizedAccessException();
    }

    private async Task EnsureRequestExistsAsync(
        Guid workspaceId,
        Guid collectionId,
        Guid requestId)
    {
        var exists = await db.ApiRequests.AnyAsync(x =>
            x.Id == requestId &&
            x.CollectionId == collectionId &&
            db.Collections.Any(c =>
                c.Id == collectionId &&
                c.WorkspaceId == workspaceId));

        if (!exists)
            throw new KeyNotFoundException("API request not found.");
    }

    private static void Validate(string name, int statusCode)
    {
        if (string.IsNullOrWhiteSpace(name) || name.Trim().Length > 150)
            throw new ArgumentException(
                "Example name must contain between 1 and 150 characters.");

        if (statusCode < 100 || statusCode > 599)
            throw new ArgumentException("Invalid HTTP status code.");
    }

    private static ApiRequestExampleResponse MapToResponse(
        ApiRequestExample example)
    {
        return new ApiRequestExampleResponse(
            example.Id,
            example.ApiRequestId,
            example.Name,
            example.StatusCode,
            JsonSerializer.Deserialize<Dictionary<string, string>>(
                example.HeadersJson) ?? new Dictionary<string, string>(),
            example.Body,
            example.Description,
            example.CreatedByUserId,
            example.CreatedAt,
            example.UpdatedAt);
    }
}
