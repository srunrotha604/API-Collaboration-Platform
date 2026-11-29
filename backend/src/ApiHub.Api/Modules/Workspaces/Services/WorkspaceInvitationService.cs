using System.Data;
using ApiHub.Api.Data;
using ApiHub.Api.Infrastructure;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Identity.Models;
using ApiHub.Api.Modules.Workspaces.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using WorkspaceMemberEntity = ApiHub.Api.Models.WorkspaceMember;

namespace ApiHub.Api.Modules.Workspaces.Services;

public class WorkspaceInvitationService(
    AppDbContext db,
    WorkspaceInvitationTokenService tokenService,
    UserManager<ApplicationUser> userManager,
    WorkspaceAuthorizationService authorizationService,
    IEmailService emailService,
    ILogger<WorkspaceInvitationService> logger)
{
    public async Task<InvitationResponse?> InviteAsync(
        Guid workspaceId,
        string invitedByUserId,
        InviteWorkspaceMemberRequest request)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            invitedByUserId
        );

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "You do not have permission to invite workspace members."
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

        var workspace = await db.Workspaces
            .AsNoTracking()
            .FirstOrDefaultAsync(w => w.Id == workspaceId);

        db.WorkspaceInvitations.Add(generated.Invitation);

        await db.SaveChangesAsync();

        // Send invitation email — failure does not abort the invitation creation
        try
        {
            await emailService.SendWorkspaceInvitationAsync(
                email,
                workspace?.Name ?? "a workspace",
                request.Role,
                generated.RawToken);
        }
        catch (Exception ex)
        {
            logger.LogError(ex,
                "Failed to send invitation email to {Email} for workspace {WorkspaceId}",
                email,
                workspaceId);
        }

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

    public async Task<Guid> AcceptInvitationAsync(
        string rawToken,
        string userId)
    {
        if (string.IsNullOrWhiteSpace(rawToken))
        {
            throw new InvalidOperationException(
                "Invitation token is required."
            );
        }

        var tokenHash =
            WorkspaceInvitationTokenService.HashToken(rawToken);

        await using var transaction =
            await db.Database.BeginTransactionAsync(
                IsolationLevel.Serializable
            );

        var invitation = await db.WorkspaceInvitations
            .FirstOrDefaultAsync(x => x.TokenHash == tokenHash);

        if (invitation is null)
        {
            throw new KeyNotFoundException(
                "Invitation not found."
            );
        }

        if (invitation.AcceptedAt.HasValue)
        {
            throw new InvalidOperationException(
                "Invitation has already been accepted."
            );
        }

        if (invitation.RevokedAt.HasValue)
        {
            throw new InvalidOperationException(
                "Invitation has been revoked."
            );
        }

        if (invitation.ExpiresAt <= DateTime.UtcNow)
        {
            throw new InvalidOperationException(
                "Invitation has expired."
            );
        }

        var user = await userManager.FindByIdAsync(userId);

        if (user is null)
        {
            throw new UnauthorizedAccessException(
                "User not found."
            );
        }

        if (!user.EmailConfirmed)
        {
            throw new UnauthorizedAccessException(
                "Please confirm your email before accepting invitations."
            );
        }

        if (!string.Equals(
            user.Email,
            invitation.Email,
            StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException(
                "This invitation belongs to another email address."
            );
        }

        var alreadyMember = await db.WorkspaceMembers
            .AnyAsync(x =>
                x.WorkspaceId == invitation.WorkspaceId &&
                x.UserId == userId);

        if (alreadyMember)
        {
            throw new InvalidOperationException(
                "You are already a member of this workspace."
            );
        }

        db.WorkspaceMembers.Add(new WorkspaceMemberEntity
        {
            WorkspaceId = invitation.WorkspaceId,
            UserId = userId,
            Role = invitation.Role,
            JoinedAt = DateTime.UtcNow
        });

        invitation.AcceptedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        await transaction.CommitAsync();

        return invitation.WorkspaceId;
    }

    public async Task<bool> RevokeInvitationAsync(
        Guid workspaceId,
        Guid invitationId,
        string requestingUserId)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            requestingUserId
        );

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "You do not have permission to revoke workspace invitations."
            );
        }

        var invitation = await db.WorkspaceInvitations
            .FirstOrDefaultAsync(x =>
                x.Id == invitationId &&
                x.WorkspaceId == workspaceId);

        if (invitation is null)
        {
            return false;
        }

        if (invitation.AcceptedAt.HasValue)
        {
            throw new InvalidOperationException(
                "An accepted invitation cannot be revoked."
            );
        }

        if (invitation.RevokedAt.HasValue)
        {
            return true;
        }

        invitation.RevokedAt = DateTime.UtcNow;

        await db.SaveChangesAsync();

        return true;
    }

    public async Task<List<WorkspaceInvitationListResponse>> ListInvitationsAsync(
        Guid workspaceId,
        string requestingUserId)
    {
        var canManage = await authorizationService.CanManageMembersAsync(
            workspaceId,
            requestingUserId
        );

        if (!canManage)
        {
            throw new UnauthorizedAccessException(
                "You do not have permission to view workspace invitations."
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
