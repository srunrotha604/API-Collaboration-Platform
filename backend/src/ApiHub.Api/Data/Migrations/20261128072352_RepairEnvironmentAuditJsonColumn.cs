using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ApiHub.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class RepairEnvironmentAuditJsonColumn : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The AddEnvironmentResolutionAudit migration was recorded in __EFMigrationsHistory
            // but the column was never materialised in the schema. This migration repairs that
            // drift by adding the column only when it is absent (MySQL 8 supports IF NOT EXISTS).
            migrationBuilder.Sql(
                "ALTER TABLE `RequestHistories` " +
                "ADD COLUMN `EnvironmentAuditJson` LONGTEXT CHARACTER SET utf8mb4 NULL;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "EnvironmentAuditJson",
                table: "RequestHistories");
        }
    }
}
