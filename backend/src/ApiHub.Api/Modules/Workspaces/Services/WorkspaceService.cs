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

    public async Task<bool> UpdateMemberRoleAsync(
        Guid workspaceId,
        string targetUserId,
        string requestingUserId,
        string newRole)
    {
        var requester = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == requestingUserId);

        if (requester is null || requester.Role != "Owner")
        {
            throw new UnauthorizedAccessException(
                "Only the workspace owner can change member roles."
            );
        }

        var target = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == targetUserId);

        if (target is null)
        {
            return false;
        }

        if (target.Role == "Owner")
        {
            throw new InvalidOperationException(
                "The workspace owner's role cannot be changed here."
            );
        }

        if (newRole != "Admin" && newRole != "Member")
        {
            throw new ArgumentException(
                "Role must be Admin or Member."
            );
        }

        target.Role = newRole;

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<bool> LeaveWorkspaceAsync(
        Guid workspaceId,
        string userId)
    {
        var membership = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId);

        if (membership is null)
        {
            return false;
        }

        if (membership.Role == "Owner")
        {
            throw new InvalidOperationException(
                "The workspace owner must transfer ownership before leaving."
            );
        }

        db.WorkspaceMembers.Remove(membership);

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<bool> RemoveMemberAsync(
        Guid workspaceId,
        string targetUserId,
        string requestingUserId)
    {
        var requester = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == requestingUserId);

        if (requester is null)
        {
            throw new UnauthorizedAccessException(
                "You do not have access to this workspace."
            );
        }

        if (requester.Role != "Owner" &&
            requester.Role != "Admin")
        {
            throw new UnauthorizedAccessException(
                "You cannot remove workspace members."
            );
        }

        var target = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == targetUserId);

        if (target is null)
        {
            return false;
        }

        if (target.Role == "Owner")
        {
            throw new InvalidOperationException(
                "The workspace owner cannot be removed."
            );
        }

        if (requester.Role == "Admin" &&
            target.Role == "Admin")
        {
            throw new UnauthorizedAccessException(
                "Admins cannot remove other admins."
            );
        }

        db.WorkspaceMembers.Remove(target);

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<List<WorkspaceMemberResponse>> ListMembersAsync(
        Guid workspaceId,
        string requestingUserId)
    {
        var isMember = await db.WorkspaceMembers
            .AnyAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == requestingUserId);

        if (!isMember)
        {
            throw new UnauthorizedAccessException(
                "You do not have access to this workspace."
            );
        }

        return await (
            from membership in db.WorkspaceMembers.AsNoTracking()
            join user in db.Users.AsNoTracking()
                on membership.UserId equals user.Id
            where membership.WorkspaceId == workspaceId
            orderby membership.JoinedAt
            select new WorkspaceMemberResponse(
                user.Id,
                user.Email ?? string.Empty,
                user.DisplayName,
                membership.Role,
                membership.JoinedAt
            )
        ).ToListAsync();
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
