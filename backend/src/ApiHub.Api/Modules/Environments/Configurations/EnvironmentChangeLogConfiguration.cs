using ApiHub.Api.Modules.Environments.Models;
using ApiHub.Api.Modules.Identity.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

using EnvironmentEntity = ApiHub.Api.Modules.Environments.Models.Environment;

namespace ApiHub.Api.Modules.Environments.Configurations;

public sealed class EnvironmentChangeLogConfiguration
    : IEntityTypeConfiguration<EnvironmentChangeLog>
{
    public void Configure(EntityTypeBuilder<EnvironmentChangeLog> builder)
    {
        builder.HasKey(x => x.Id);

        builder.Property(x => x.UserId)
            .IsRequired()
            .HasMaxLength(450);

        builder.Property(x => x.Action)
            .IsRequired()
            .HasMaxLength(50);

        builder.Property(x => x.VariableKey)
            .HasMaxLength(150);

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.HasIndex(x => new
        {
            x.EnvironmentId,
            x.CreatedAt
        });

        builder.HasOne<EnvironmentEntity>()
            .WithMany()
            .HasForeignKey(x => x.EnvironmentId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne<ApplicationUser>()
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
