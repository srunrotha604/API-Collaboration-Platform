using ApiHub.Api.Data;
using ApiHub.Api.Modules.Workspaces.Models;
using Microsoft.EntityFrameworkCore;

namespace ApiHub.Api.Modules.Workspaces.Services;

public class WorkspaceInvitationService(
    AppDbContext db,
    WorkspaceInvitationTokenService tokenService)
{
    public async Task<InvitationResponse?> InviteAsync(
        Guid workspaceId,
        string invitedByUserId,
        InviteWorkspaceMemberRequest request)
    {
        var membership = await db.WorkspaceMembers
            .AsNoTracking()
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == invitedByUserId);

        if (membership is null ||
            (membership.Role != "Owner" &&
             membership.Role != "Admin"))
        {
            throw new UnauthorizedAccessException(
                "You cannot invite members to this workspace."
            );
        }

        var email = request.Email.Trim().ToLowerInvariant();

        var normalizedEmail = email.ToUpperInvariant();

        var existingUser = await db.Users
            .FirstOrDefaultAsync(x =>
                x.NormalizedEmail == normalizedEmail);

        if (existingUser is not null)
        {
            var alreadyMember = await db.WorkspaceMembers
                .AnyAsync(x =>
                    x.WorkspaceId == workspaceId &&
                    x.UserId == existingUser.Id);

            if (alreadyMember)
            {
                throw new InvalidOperationException(
                    "This user is already a workspace member."
                );
            }
        }

        var hasPendingInvitation = await db.WorkspaceInvitations
            .AnyAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.Email == email &&
                x.AcceptedAt == null &&
                x.RevokedAt == null &&
                x.ExpiresAt > DateTime.UtcNow);

        if (hasPendingInvitation)
        {
            throw new InvalidOperationException(
                "A pending invitation already exists for this email."
            );
        }

        var generated = tokenService.Create(
            workspaceId,
            email,
            request.Role,
            invitedByUserId
        );

        db.WorkspaceInvitations.Add(generated.Invitation);

        await db.SaveChangesAsync();

        return new InvitationResponse(
            generated.Invitation.Id,
            generated.Invitation.WorkspaceId,
            generated.Invitation.Email,
            generated.Invitation.Role,
            "Pending",
            generated.Invitation.CreatedAt,
            generated.Invitation.ExpiresAt,
            generated.RawToken
        );
    }

    public async Task<List<WorkspaceInvitationListResponse>> ListInvitationsAsync(
        Guid workspaceId,
        string requestingUserId)
    {
        var membership = await db.WorkspaceMembers
            .AsNoTracking()
            .FirstOrDefaultAsync(x =>
                x.WorkspaceId == workspaceId &&
                x.UserId == requestingUserId);

        if (membership is null ||
            (membership.Role != "Owner" &&
             membership.Role != "Admin"))
        {
            throw new UnauthorizedAccessException(
                "You cannot view invitations for this workspace."
            );
        }

        return await db.WorkspaceInvitations
            .AsNoTracking()
            .Where(x => x.WorkspaceId == workspaceId)
            .OrderByDescending(x => x.CreatedAt)
            .Select(x => new WorkspaceInvitationListResponse(
                x.Id,
                x.WorkspaceId,
                x.Email,
                x.Role,
                x.AcceptedAt != null ? "Accepted" :
                x.RevokedAt != null ? "Revoked" :
                x.ExpiresAt <= DateTime.UtcNow ? "Expired" :
                "Pending",
                x.InvitedByUserId,
                x.CreatedAt,
                x.ExpiresAt,
                x.AcceptedAt,
                x.RevokedAt
            ))
            .ToListAsync();
    }
}
