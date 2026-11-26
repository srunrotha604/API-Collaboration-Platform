using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Workspaces.Models;
using WorkspaceMemberEntity = ApiHub.Api.Models.WorkspaceMember;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Workspaces.Services;

public class WorkspaceService(
    AppDbContext db,
    WorkspaceAuthorizationService authorizationService)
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
            Role = WorkspaceRoles.Owner,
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
        var isOwner = await authorizationService.CanManageWorkspaceAsync(
            workspaceId,
            requestingUserId
        );

        if (!isOwner)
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

        if (target.Role == WorkspaceRoles.Owner)
        {
            throw new InvalidOperationException(
                "The workspace owner's role cannot be changed here."
            );
        }

        if (newRole != WorkspaceRoles.Admin &&
            newRole != WorkspaceRoles.Member)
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
        var membership = await authorizationService.GetMembershipAsync(
            workspaceId,
            userId
        );

        if (membership is null)
        {
            return false;
        }

        if (membership.Role == WorkspaceRoles.Owner)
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
        var canManageMembers = await authorizationService.CanManageMembersAsync(
            workspaceId,
            requestingUserId
        );

        if (!canManageMembers)
        {
            throw new UnauthorizedAccessException(
                "You do not have permission to remove workspace members."
            );
        }

        var requester = await authorizationService.GetMembershipAsync(
            workspaceId,
            requestingUserId
        );

        var target = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == targetUserId);

        if (target is null)
        {
            return false;
        }

        if (target.Role == WorkspaceRoles.Owner)
        {
            throw new InvalidOperationException(
                "The workspace owner cannot be removed."
            );
        }

        if (requester?.Role == WorkspaceRoles.Admin &&
            target.Role == WorkspaceRoles.Admin)
        {
            throw new UnauthorizedAccessException(
                "Admins cannot remove other admins."
            );
        }

        db.WorkspaceMembers.Remove(target);

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<List<WorkspaceMemberResponse>?> ListMembersAsync(
        Guid workspaceId,
        string requestingUserId)
    {
        if (!await authorizationService.CanViewAsync(
            workspaceId,
            requestingUserId))
        {
            return null;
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
        var isOwner = await authorizationService.CanManageWorkspaceAsync(
            workspaceId,
            userId
        );

        if (!isOwner)
        {
            return false;
        }

        var workspace = await db.Workspaces
            .FirstOrDefaultAsync(x => x.Id == workspaceId);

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
        var isOwner = await authorizationService.CanManageWorkspaceAsync(
            workspaceId,
            userId
        );

        if (!isOwner)
        {
            return null;
        }

        var workspace = await db.Workspaces
            .FirstOrDefaultAsync(x => x.Id == workspaceId);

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

    public async Task<bool> TransferOwnershipAsync(
        Guid workspaceId,
        string currentOwnerId,
        string targetUserId)
    {
        if (string.IsNullOrWhiteSpace(targetUserId))
        {
            throw new ArgumentException("Target user ID is required.");
        }

        if (currentOwnerId == targetUserId)
        {
            throw new InvalidOperationException(
                "You are already the workspace owner."
            );
        }

        await using var transaction =
            await db.Database.BeginTransactionAsync(
                System.Data.IsolationLevel.Serializable
            );

        var workspace = await db.Workspaces
            .FirstOrDefaultAsync(x =>
                x.Id == workspaceId &&
                x.OwnerId == currentOwnerId);

        if (workspace is null)
        {
            throw new UnauthorizedAccessException(
                "Only the current workspace owner can transfer ownership."
            );
        }

        var currentOwnerMembership = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == currentOwnerId);

        var targetMembership = await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == targetUserId);

        if (currentOwnerMembership is null ||
            targetMembership is null)
        {
            return false;
        }

        if (currentOwnerMembership.Role != WorkspaceRoles.Owner)
        {
            throw new InvalidOperationException(
                "Workspace ownership and membership roles are inconsistent."
            );
        }

        currentOwnerMembership.Role = WorkspaceRoles.Admin;
        targetMembership.Role = WorkspaceRoles.Owner;

        workspace.OwnerId = targetUserId;
        workspace.UpdatedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();
        await transaction.CommitAsync();

        return true;
    }

    public async Task<WorkspaceResponse?> GetByIdAsync(
        Guid workspaceId,
        string userId)
    {
        var workspace = await db.Workspaces
            .Where(x =>
                x.Id == workspaceId &&
                db.WorkspaceMembers.Any(member =>
                    member.WorkspaceId == x.Id &&
                    member.UserId == userId))
            .FirstOrDefaultAsync();

        if (workspace is null)
        {
            return null;
        }

        return new WorkspaceResponse(
            workspace.Id,
            workspace.Name,
            workspace.Slug,
            workspace.OwnerId,
            workspace.CreatedAt,
            workspace.UpdatedAt
        );
    }

    public async Task<List<WorkspaceListResponse>> ListMyWorkspacesAsync(
        string userId)
    {
        return await db.WorkspaceMembers
            .Where(x => x.UserId == userId)
            .Join(
                db.Workspaces,
                member => member.WorkspaceId,
                workspace => workspace.Id,
                (member, workspace) => new WorkspaceListResponse(
                    workspace.Id,
                    workspace.Name,
                    workspace.Slug,
                    workspace.OwnerId,
                    workspace.CreatedAt
                )
            )
            .OrderByDescending(x => x.CreatedAt)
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
