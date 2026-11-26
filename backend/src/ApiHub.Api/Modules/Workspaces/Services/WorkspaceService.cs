using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Workspaces.Models;
using WorkspaceMemberEntity = ApiHub.Api.Models.WorkspaceMember;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Workspaces.Services;

public class WorkspaceService(AppDbContext db)
{
    public async Task<WorkspaceResponse> CreateAsync(
        string ownerId,
        CreateWorkspaceRequest request)
    {
        var name = request.Name.Trim();

        var baseSlug = GenerateSlug(name);
        var slug = baseSlug;
        var counter = 1;

        while (await db.Workspaces.AnyAsync(x => x.Slug == slug))
        {
            slug = $"{baseSlug}-{counter}";
            counter++;
        }

        var now = DateTime.UtcNow;

        var workspace = new Workspace
        {
            Name = name,
            Slug = slug,
            OwnerId = ownerId,
            CreatedAt = now,
            UpdatedAt = now
        };

        var ownerMembership = new WorkspaceMemberEntity
        {
            WorkspaceId = workspace.Id,
            UserId = ownerId,
            Role = "Owner",
            JoinedAt = now
        };

        db.Workspaces.Add(workspace);
        db.WorkspaceMembers.Add(ownerMembership);

        await db.SaveChangesAsync();

        return new WorkspaceResponse(
            workspace.Id,
            workspace.Name,
            workspace.Slug,
            workspace.OwnerId,
            workspace.CreatedAt,
            workspace.UpdatedAt
        );
    }

    public async Task<bool> DeleteAsync(
        Guid workspaceId,
        string userId)
    {
        var workspace = await db.Workspaces
            .FirstOrDefaultAsync(x =>
                x.Id == workspaceId &&
                x.OwnerId == userId);

        if (workspace is null)
        {
            return false;
        }

        db.Workspaces.Remove(workspace);

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<WorkspaceResponse?> UpdateAsync(
        Guid workspaceId,
        string userId,
        UpdateWorkspaceRequest request)
    {
        var workspace = await db.Workspaces
            .FirstOrDefaultAsync(x =>
                x.Id == workspaceId &&
                x.OwnerId == userId);

        if (workspace is null)
        {
            return null;
        }

        var name = request.Name.Trim();

        var baseSlug = GenerateSlug(name);
        var slug = baseSlug;
        var counter = 1;

        while (await db.Workspaces.AnyAsync(x =>
            x.Slug == slug &&
            x.Id != workspaceId))
        {
            slug = $"{baseSlug}-{counter}";
            counter++;
        }

        workspace.Name = name;
        workspace.Slug = slug;
        workspace.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return new WorkspaceResponse(
            workspace.Id,
            workspace.Name,
            workspace.Slug,
            workspace.OwnerId,
            workspace.CreatedAt,
            workspace.UpdatedAt
        );
    }

    public async Task<WorkspaceResponse?> GetByIdAsync(
        Guid workspaceId,
        string userId)
    {
        return await db.Workspaces
            .AsNoTracking()
            .Where(x =>
                x.Id == workspaceId &&
                x.OwnerId == userId)
            .Select(x => new WorkspaceResponse(
                x.Id,
                x.Name,
                x.Slug,
                x.OwnerId,
                x.CreatedAt,
                x.UpdatedAt
            ))
            .FirstOrDefaultAsync();
    }

    public async Task<List<WorkspaceListResponse>> ListMyWorkspacesAsync(
        string userId)
    {
        return await db.Workspaces
            .AsNoTracking()
            .Where(x => x.OwnerId == userId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new WorkspaceListResponse(
                x.Id,
                x.Name,
                x.Slug,
                x.OwnerId,
                x.CreatedAt
            ))
            .ToListAsync();
    }

    private static string GenerateSlug(string value)
    {
        var slug = new string(
            value.ToLowerInvariant()
                .Select(c => char.IsLetterOrDigit(c) ? c : '-')
                .ToArray()
        );

        return string.Join(
            "-",
            slug.Split(
                '-',
                StringSplitOptions.RemoveEmptyEntries
            )
        );
    }
}
