using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using ApiHub.Api.Models;
using ApiHub.Api.Modules.Collections.Models;
using ApiHub.Api.Modules.Environments.Configurations;
using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Models;
using ApiHub.Api.Modules.Workspaces.Models;
using EnvironmentEntity = ApiHub.Api.Modules.Environments.Models.Environment;

namespace ApiHub.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : IdentityDbContext<ApplicationUser>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<WorkspaceMember> WorkspaceMembers => Set<WorkspaceMember>();
    public DbSet<WorkspaceInvitation> WorkspaceInvitations => Set<WorkspaceInvitation>();
    public DbSet<Collection> Collections => Set<Collection>();
    public DbSet<CollectionFolder> CollectionFolders => Set<CollectionFolder>();
    public DbSet<ApiRequest> ApiRequests => Set<ApiRequest>();
    public DbSet<ApiEnvironment> Environments => Set<ApiEnvironment>();
    public DbSet<ApiHub.Api.Models.EnvironmentVariable> EnvironmentVariables
        => Set<ApiHub.Api.Models.EnvironmentVariable>();
    public DbSet<RequestHistory> RequestHistories => Set<RequestHistory>();

    public DbSet<ApiRequestTag> ApiRequestTags => Set<ApiRequestTag>();

    public DbSet<ApiRequestTagAssignment> ApiRequestTagAssignments
        => Set<ApiRequestTagAssignment>();

    public DbSet<ApiRequestExample> ApiRequestExamples
        => Set<ApiRequestExample>();

    public DbSet<ApiRequestFile> ApiRequestFiles => Set<ApiRequestFile>();

    public DbSet<WorkspaceNotification> WorkspaceNotifications
        => Set<WorkspaceNotification>();

    public DbSet<ApiHub.Api.Modules.Environments.Models.Environment> WorkspaceEnvironments
        => Set<ApiHub.Api.Modules.Environments.Models.Environment>();

    public DbSet<ApiHub.Api.Modules.Environments.Models.EnvironmentVariable> WorkspaceEnvironmentVariables
        => Set<ApiHub.Api.Modules.Environments.Models.EnvironmentVariable>();

    public DbSet<EnvironmentChangeLog> EnvironmentChangeLogs =>
        Set<EnvironmentChangeLog>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // ── User ────────────────────────────────────────────────────────────
        builder.Entity<ApplicationUser>(e =>
        {
            e.Property(u => u.DisplayName).HasMaxLength(100);
        });

        // ── Workspace ───────────────────────────────────────────────────────
        builder.Entity<Workspace>(e =>
        {
            e.HasKey(w => w.Id);
            e.Property(w => w.Name).HasMaxLength(100).IsRequired();
            e.Property(w => w.Slug).HasMaxLength(120).IsRequired();
            e.Property(w => w.Description).HasMaxLength(1000);
            e.Property(w => w.OwnerId).IsRequired();
            e.Property(w => w.CreatedAt).IsRequired();
            e.Property(w => w.UpdatedAt).IsRequired();

            e.HasIndex(w => w.Slug).IsUnique();
            e.HasIndex(w => w.OwnerId);

            e.HasOne(w => w.Owner)
             .WithMany()
             .HasForeignKey(w => w.OwnerId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ── WorkspaceMember ─────────────────────────────────────────────────
        builder.Entity<WorkspaceMember>(e =>
        {
            e.HasKey(wm => wm.Id);

            e.Property(wm => wm.UserId).IsRequired();
            e.Property(wm => wm.Role).HasMaxLength(20).IsRequired();
            e.Property(wm => wm.JoinedAt).IsRequired();

            e.HasIndex(wm => new { wm.WorkspaceId, wm.UserId }).IsUnique();
            e.HasIndex(wm => wm.UserId);

            e.HasOne(wm => wm.Workspace)
             .WithMany(w => w.Members)
             .HasForeignKey(wm => wm.WorkspaceId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(wm => wm.User)
             .WithMany()
             .HasForeignKey(wm => wm.UserId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne<EnvironmentEntity>()
             .WithMany()
             .HasForeignKey(x => new { x.ActiveEnvironmentId, x.WorkspaceId })
             .HasPrincipalKey(x => new { x.Id, x.WorkspaceId })
             .OnDelete(DeleteBehavior.Restrict)
             .IsRequired(false);
        });

        // ── WorkspaceInvitation ─────────────────────────────────────────────
        builder.Entity<WorkspaceInvitation>(e =>
        {
            e.HasKey(x => x.Id);

            e.Property(x => x.Email).HasMaxLength(256).IsRequired();
            e.Property(x => x.Role).HasMaxLength(20).IsRequired();
            e.Property(x => x.TokenHash).HasMaxLength(64).IsRequired();
            e.Property(x => x.InvitedByUserId).IsRequired();

            e.HasIndex(x => x.TokenHash).IsUnique();
            e.HasIndex(x => new { x.WorkspaceId, x.Email });
            e.HasIndex(x => x.ExpiresAt);

            e.HasOne<Workspace>()
             .WithMany()
             .HasForeignKey(x => x.WorkspaceId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne<ApplicationUser>()
             .WithMany()
             .HasForeignKey(x => x.InvitedByUserId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ── Collection ──────────────────────────────────────────────────────
        builder.Entity<Collection>(e =>
        {
            e.HasKey(c => c.Id);
            e.Property(c => c.Name).HasMaxLength(150).IsRequired();
            e.Property(c => c.Description).HasMaxLength(1000);
            e.Property(c => c.CreatedByUserId).IsRequired();
            e.Property(c => c.CreatedAt).IsRequired();
            e.Property(c => c.UpdatedAt).IsRequired();

            e.HasIndex(c => c.WorkspaceId);

            e.HasOne(c => c.Workspace)
             .WithMany(w => w.Collections)
             .HasForeignKey(c => c.WorkspaceId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(c => c.CreatedBy)
             .WithMany()
             .HasForeignKey(c => c.CreatedByUserId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ── CollectionFolder ────────────────────────────────────────────────
        builder.Entity<CollectionFolder>(e =>
        {
            e.HasKey(f => f.Id);
            e.Property(f => f.Name).HasMaxLength(150).IsRequired();
            e.Property(f => f.Description).HasMaxLength(1000);
            e.Property(f => f.CreatedByUserId).IsRequired();
            e.Property(f => f.CreatedAt).IsRequired();
            e.Property(f => f.UpdatedAt).IsRequired();

            e.HasIndex(f => f.CollectionId);
            e.HasIndex(f => f.ParentFolderId);

            e.HasOne(f => f.Collection)
             .WithMany(c => c.Folders)
             .HasForeignKey(f => f.CollectionId)
             .OnDelete(DeleteBehavior.Cascade);

            // Self-referencing: restrict to avoid cascade cycle
            e.HasOne<CollectionFolder>()
             .WithMany()
             .HasForeignKey(f => f.ParentFolderId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne<ApplicationUser>()
             .WithMany()
             .HasForeignKey(f => f.CreatedByUserId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ── ApiRequest ──────────────────────────────────────────────────────
        builder.Entity<ApiRequest>(e =>
        {
            e.HasKey(r => r.Id);

            e.Property(r => r.Name).HasMaxLength(150).IsRequired();
            e.Property(r => r.Description).HasMaxLength(1000);
            e.Property(r => r.Method).HasMaxLength(10).IsRequired();
            e.Property(r => r.Url).HasMaxLength(4000).IsRequired();
            e.Property(r => r.HeadersJson).HasColumnType("longtext").IsRequired();
            e.Property(r => r.QueryParamsJson).HasColumnType("longtext").IsRequired();
            e.Property(r => r.Body).HasColumnType("longtext");
            e.Property(r => r.BodyType).HasMaxLength(50);
            e.Property(r => r.FormDataJson).HasColumnType("longtext").IsRequired();
            e.Property(r => r.CreatedByUserId).IsRequired();
            e.Property(r => r.CreatedAt).IsRequired();
            e.Property(r => r.UpdatedAt).IsRequired();

            e.Property(r => r.SortOrder).IsRequired();

            e.Property(r => r.Summary).HasMaxLength(500);
            e.Property(r => r.Documentation).HasColumnType("longtext");
            e.Property(r => r.IsDeprecated).IsRequired();
            e.Property(r => r.DeprecationMessage).HasMaxLength(1000);

            e.HasIndex(r => r.CollectionId);
            e.HasIndex(r => r.FolderId);
            e.HasIndex(r => r.CreatedByUserId);
            e.HasIndex(r => new { r.CollectionId, r.FolderId, r.SortOrder });
            e.HasIndex(r => r.BinaryFileId);

            e.Property(r => r.Version)
             .IsRequired()
             .HasDefaultValue(1)
             .IsConcurrencyToken();

            e.ToTable("ApiRequests", table =>
                table.HasCheckConstraint(
                    "CK_ApiRequests_Version",
                    "`Version` >= 1"));

            e.HasOne(r => r.Collection)
             .WithMany(c => c.Requests)
             .HasForeignKey(r => r.CollectionId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(r => r.Folder)
             .WithMany(f => f.Requests)
             .HasForeignKey(r => r.FolderId)
             .OnDelete(DeleteBehavior.SetNull);

            e.HasOne<ApplicationUser>()
             .WithMany()
             .HasForeignKey(r => r.CreatedByUserId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne<ApiHub.Api.Modules.Collections.Models.ApiRequestFile>()
             .WithMany()
             .HasForeignKey(r => r.BinaryFileId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        // ── ApiEnvironment ──────────────────────────────────────────────────
        builder.Entity<ApiEnvironment>(e =>
        {
            e.HasKey(env => env.Id);
            e.Property(env => env.Name).HasMaxLength(200).IsRequired();

            e.HasOne(env => env.Workspace)
             .WithMany()
             .HasForeignKey(env => env.WorkspaceId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // ── EnvironmentVariable ─────────────────────────────────────────────
        builder.Entity<ApiHub.Api.Models.EnvironmentVariable>(e =>
        {
            e.HasKey(ev => new { ev.EnvironmentId, ev.Key });
            e.Property(ev => ev.Key).HasMaxLength(200);
            e.Property(ev => ev.Value).HasMaxLength(4000);

            e.HasOne(ev => ev.Environment)
             .WithMany(env => env.Variables)
             .HasForeignKey(ev => ev.EnvironmentId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // ── RequestHistory ──────────────────────────────────────────────────
        builder.Entity<RequestHistory>(e =>
        {
            e.HasKey(h => h.Id);

            e.Property(h => h.UserId).IsRequired();
            e.Property(h => h.Method).HasMaxLength(10).IsRequired();
            e.Property(h => h.Url).HasMaxLength(4000).IsRequired();
            e.Property(h => h.DurationMs).IsRequired();
            e.Property(h => h.IsSuccessful).IsRequired();
            e.Property(h => h.ErrorMessage).HasMaxLength(2000);
            e.Property(h => h.StartedAt).IsRequired();

            e.Property(h => h.ReasonPhrase).HasMaxLength(200);
            e.Property(h => h.ResponseHeadersJson).HasColumnType("longtext").IsRequired();
            e.Property(h => h.ContentType).HasMaxLength(255);
            e.Property(h => h.ResponseSizeBytes);
            e.Property(h => h.ResponseBodyTruncated).IsRequired();
            e.Property(h => h.EnvironmentAuditJson).HasColumnType("longtext").IsRequired(false);

            e.HasIndex(h => new { h.ApiRequestId, h.StartedAt });
            e.HasIndex(h => new { h.UserId, h.StartedAt });

            e.HasOne<ApiRequest>()
             .WithMany()
             .HasForeignKey(h => h.ApiRequestId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(h => h.User)
             .WithMany()
             .HasForeignKey(h => h.UserId)
             .OnDelete(DeleteBehavior.Restrict);
        });

        // ── ApiRequestTag ───────────────────────────────────────────────────
        builder.Entity<ApiRequestTag>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Name)
                .HasMaxLength(50)
                .IsRequired();

            entity.Property(x => x.Color)
                .HasMaxLength(20)
                .IsRequired();

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.HasIndex(x => new
            {
                x.CollectionId,
                x.Name
            }).IsUnique();

            entity.HasOne<Collection>()
                .WithMany()
                .HasForeignKey(x => x.CollectionId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ── ApiRequestTagAssignment ─────────────────────────────────────────
        builder.Entity<ApiRequestTagAssignment>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.HasIndex(x => new
            {
                x.ApiRequestId,
                x.TagId
            }).IsUnique();

            entity.HasIndex(x => x.TagId);

            entity.HasOne<ApiRequest>()
                .WithMany()
                .HasForeignKey(x => x.ApiRequestId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApiRequestTag>()
                .WithMany()
                .HasForeignKey(x => x.TagId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // ── ApiRequestExample ───────────────────────────────────────────────
        builder.Entity<ApiRequestExample>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Name)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.StatusCode)
                .IsRequired();

            entity.Property(x => x.HeadersJson)
                .HasColumnType("longtext")
                .IsRequired();

            entity.Property(x => x.Body)
                .HasColumnType("longtext");

            entity.Property(x => x.Description)
                .HasMaxLength(1000);

            entity.Property(x => x.CreatedByUserId)
                .IsRequired();

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.Property(x => x.UpdatedAt)
                .IsRequired();

            entity.HasIndex(x => x.ApiRequestId);

            entity.HasOne<ApiRequest>()
                .WithMany()
                .HasForeignKey(x => x.ApiRequestId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.CreatedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── ApiRequestFile ──────────────────────────────────────────────────
        builder.Entity<ApiRequestFile>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.OriginalFileName)
                .HasMaxLength(255)
                .IsRequired();

            entity.Property(x => x.StorageKey)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(x => x.ContentType)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.SizeBytes)
                .IsRequired();

            entity.Property(x => x.UploadedByUserId)
                .IsRequired();

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.HasIndex(x => x.ApiRequestId);
            entity.HasIndex(x => x.UploadedByUserId);

            entity.HasIndex(x => x.StorageKey)
                .IsUnique();

            entity.HasOne<ApiRequest>()
                .WithMany()
                .HasForeignKey(x => x.ApiRequestId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.UploadedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── RefreshToken ────────────────────────────────────────────────────
        builder.Entity<RefreshToken>(e =>
        {
            e.HasKey(x => x.Id);

            e.Property(x => x.TokenHash)
             .HasMaxLength(64)
             .IsRequired();

            e.Property(x => x.UserId)
             .IsRequired();

            e.HasIndex(x => x.TokenHash)
             .IsUnique();

            e.HasIndex(x => x.UserId);

            e.HasOne<ApplicationUser>()
             .WithMany()
             .HasForeignKey(x => x.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // ── WorkspaceNotification ────────────────────────────────────────────
        builder.Entity<WorkspaceNotification>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.UserId).IsRequired();
            entity.Property(x => x.ActorUserId).IsRequired();
            entity.Property(x => x.Type).HasMaxLength(100).IsRequired();
            entity.Property(x => x.Message).HasMaxLength(500).IsRequired();
            entity.Property(x => x.ResourceType).HasMaxLength(100);
            entity.Property(x => x.IsRead).IsRequired();
            entity.Property(x => x.CreatedAt).IsRequired();

            entity.HasIndex(x => new
            {
                x.UserId,
                x.WorkspaceId,
                x.IsRead,
                x.CreatedAt
            });

            entity.HasIndex(x => x.WorkspaceId);

            entity.HasOne<Workspace>()
                .WithMany()
                .HasForeignKey(x => x.WorkspaceId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.ActorUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── Environment ──────────────────────────────────────────────────────
        builder.Entity<ApiHub.Api.Modules.Environments.Models.Environment>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Name)
                .HasMaxLength(100)
                .IsRequired();

            entity.Property(x => x.Description)
                .HasMaxLength(1000);

            entity.Property(x => x.CreatedByUserId)
                .IsRequired();

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.Property(x => x.UpdatedAt)
                .IsRequired();

            entity.HasIndex(x => new { x.WorkspaceId, x.Name })
                .IsUnique();

            entity.HasAlternateKey(x => new { x.Id, x.WorkspaceId });

            entity.HasIndex(x => x.CreatedByUserId);

            entity.HasOne<Workspace>()
                .WithMany()
                .HasForeignKey(x => x.WorkspaceId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne<ApplicationUser>()
                .WithMany()
                .HasForeignKey(x => x.CreatedByUserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        // ── EnvironmentChangeLog ─────────────────────────────────────────────
        builder.ApplyConfiguration(new EnvironmentChangeLogConfiguration());

        // ── EnvironmentVariable (module) ─────────────────────────────────────
        builder.Entity<ApiHub.Api.Modules.Environments.Models.EnvironmentVariable>(entity =>
        {
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Key)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(x => x.Value)
                .HasColumnType("longtext")
                .IsRequired();

            entity.Property(x => x.IsSecret)
                .IsRequired();

            entity.Property(x => x.CreatedAt)
                .IsRequired();

            entity.Property(x => x.UpdatedAt)
                .IsRequired();

            entity.HasIndex(x => new { x.EnvironmentId, x.Key })
                .IsUnique();

            entity.HasIndex(x => x.UpdatedAt);

            entity.HasOne<ApiHub.Api.Modules.Environments.Models.Environment>()
                .WithMany(x => x.Variables)
                .HasForeignKey(x => x.EnvironmentId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
