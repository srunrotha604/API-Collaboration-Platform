using ApiHub.Api.Data;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Workspaces.Models;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Workspaces.Services;

public sealed class WorkspaceAuthorizationService(AppDbContext db)
{
    public async Task<WorkspaceMember?> GetMembershipAsync(
        Guid workspaceId,
        string userId)
    {
        return await db.WorkspaceMembers
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId);
    }

    public async Task<bool> IsMemberAsync(
        Guid workspaceId,
        string userId)
    {
        return await db.WorkspaceMembers
            .AnyAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId);
    }

    public async Task<bool> HasRoleAsync(
        Guid workspaceId,
        string userId,
        params string[] roles)
    {
        var roleList = new List<string>(roles);
        return await db.WorkspaceMembers
            .AnyAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == userId &&
                roleList.Contains(x.Role));
    }

    public async Task<bool> CanViewAsync(
        Guid workspaceId,
        string userId)
    {
        return await IsMemberAsync(workspaceId, userId);
    }

    public async Task<bool> CanManageMembersAsync(
        Guid workspaceId,
        string userId)
    {
        return await HasRoleAsync(
            workspaceId,
            userId,
            WorkspaceRoles.Owner,
            WorkspaceRoles.Admin
        );
    }

    public async Task<bool> CanManageWorkspaceAsync(
        Guid workspaceId,
        string userId)
    {
        return await HasRoleAsync(
            workspaceId,
            userId,
            WorkspaceRoles.Owner
        );
    }
}
